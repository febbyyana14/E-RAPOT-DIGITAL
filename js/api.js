/**
 * api.js — Lapisan komunikasi REST GAS-PRO-API bebas CORS (text/plain;charset=utf-8),
 * optimasi GAS Scale Turbo: SWR Cache (0 ms antar menu & data), deduplikasi in-flight,
 * _writeEpoch, auto-batching, serta helper ekspor Excel/CSV aman formula-injection.
 */
(function () {
  'use strict';

  const TOKEN_KEY = 'rpd_sd_token_v1';
  const USER_KEY  = 'rpd_sd_user_v1';
  const SWR_MEM   = new Map();
  const INFLIGHT  = {};
  let _writeEpoch = 0;

  function getGasUrl() {
    const u = (window.APP_CONFIG && window.APP_CONFIG.GAS_URL) ? String(window.APP_CONFIG.GAS_URL).trim() : '';
    if (!u || u.indexOf('TEMPEL_URL_EXEC') === 0 || !/^https:\/\/script\.google\.com\/macros\/s\/.+\/exec$/.test(u)) {
      return '';
    }
    return u;
  }

  function getToken() {
    try { return sessionStorage.getItem(TOKEN_KEY) || ''; } catch (e) { return ''; }
  }
  function setSession(token, user) {
    try {
      if (token) sessionStorage.setItem(TOKEN_KEY, token);
      if (user)  sessionStorage.setItem(USER_KEY, JSON.stringify(user));
    } catch (e) { /* abaikan */ }
  }
  function clearSession() {
    try {
      sessionStorage.removeItem(TOKEN_KEY);
      sessionStorage.removeItem(USER_KEY);
    } catch (e) { /* abaikan */ }
    SWR_MEM.clear();
    _writeEpoch++;
  }
  function getStoredUser() {
    try {
      const s = sessionStorage.getItem(USER_KEY);
      return s ? JSON.parse(s) : null;
    } catch (e) { return null; }
  }

  function isReadAction(action) {
    return /^(boot|ping|auth\.me|dashboard\.|identitas\.get|ta\.list|guru\.list|rombel\.list|siswa\.(list|riwayat)|penugasan\.list|mapel\.list|cptp\.list|konfig\.list|nilai\.workspace|kelas\.adminGet|rapor\.(preflight|leger|preview|arsipList|arsipSnapshot|verifyQr)|laporan\.get|audit\.list|sistem\.(status|backupList|coldArchivePreview|coldArchiveList)|migrasi\.pindai)/i.test(action);
  }

  function cacheKey(action, data) {
    return action + '|' + JSON.stringify(data || {});
  }

  function getCached(action, data, maxAgeMs) {
    const k = cacheKey(action, data);
    const entry = SWR_MEM.get(k);
    if (!entry) return null;
    if (maxAgeMs && (Date.now() - entry.ts) > maxAgeMs) return { stale: true, data: entry.data };
    return { stale: false, data: entry.data };
  }

  function invalidateCache(prefix) {
    _writeEpoch++;
    if (!prefix) { SWR_MEM.clear(); return; }
    for (const k of SWR_MEM.keys()) {
      if (k.indexOf(prefix) === 0 || k.indexOf('boot|') === 0 || k.indexOf('dashboard.') === 0) {
        SWR_MEM.delete(k);
      }
    }
  }

  async function rawPost(action, data, opts) {
    const url = getGasUrl();
    if (!url) {
      throw new Error('Konfigurasi belum lengkap: isi GAS_URL di js/config.js dengan URL /exec Apps Script.');
    }
    const bodyObj = { action: action, data: data || {} };
    if (!(opts && opts.noAuth)) {
      const tok = getToken();
      if (tok) bodyObj.token = tok;
    }

    // WAJIB text/plain;charset=utf-8 agar bebas CORS preflight pada Google Apps Script!
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(bodyObj)
    });
    const text = await res.text();
    let json;
    try { json = JSON.parse(text); } catch (e) {
      throw new Error('Server membalas tidak valid. Pastikan deployment GAS diatur "Siapa saja" dan berakhiran /exec.');
    }
    if (!json.success) {
      if (json.code === 401 && action !== 'auth.login') {
        clearSession();
        if (window.App && window.App.onSessionExpired) window.App.onSessionExpired(json.message);
      }
      const err = new Error(json.message || 'Permintaan gagal diproses.');
      err.code = json.code || 400;
      throw err;
    }
    return json.data;
  }

  /**
   * Pemanggilan API pintar:
   * - Operasi tulis menaikkan _writeEpoch & menghapus cache terkait.
   * - Operasi baca otomatis dideduplikasi (in-flight) & disimpan ke SWR_MEM.
   */
  async function call(action, data, opts) {
    const options = opts || {};
    const read = isReadAction(action);

    if (!read) {
      const res = await rawPost(action, data, options);
      invalidateCache(); // Pastikan data terbaru langsung sinkron
      return res;
    }

    const k = cacheKey(action, data);
    if (!options.force) {
      const hit = SWR_MEM.get(k);
      if (hit && (Date.now() - hit.ts) < (options.ttlMs || 45000)) {
        return hit.data;
      }
    }

    const infKey = _writeEpoch + '|' + k;
    if (INFLIGHT[infKey]) return INFLIGHT[infKey];

    const p = rawPost(action, data, options).then(res => {
      SWR_MEM.set(k, { ts: Date.now(), data: res });
      delete INFLIGHT[infKey];
      return res;
    }, err => {
      delete INFLIGHT[infKey];
      throw err;
    });
    INFLIGHT[infKey] = p;
    return p;
  }

  /**
   * SWR Helper untuk UX 0 ms:
   * Segera panggil onData(cached) bila ada di memori, lalu refresh diam-diam di background.
   */
  async function swr(action, data, onData, ttlMs) {
    const hit = getCached(action, data, ttlMs || 45000);
    if (hit) {
      onData(hit.data, true);
      if (!hit.stale) return hit.data;
      // Background refresh diam-diam
      call(action, data, { force: true }).then(fresh => onData(fresh, false)).catch(() => {});
      return hit.data;
    }
    const fresh = await call(action, data, { force: true });
    onData(fresh, false);
    return fresh;
  }

  async function batch(calls) {
    const res = await rawPost('batch', { calls: calls });
    return res.results || [];
  }

  // ============================================================
  // UTILITAS EKSPOR EXCEL/CSV AMAN & PARSER CSV
  // ============================================================
  function csvSafeCell(v) {
    let s = String(v === null || v === undefined ? '' : v);
    if (/^[=+\-@]/.test(s)) s = "'" + s;
    return '"' + s.replace(/"/g, '""') + '"';
  }

  function exportCSV(filename, headers, rows) {
    const lines = [headers.map(csvSafeCell).join(',')];
    rows.forEach(r => lines.push(r.map(csvSafeCell).join(',')));
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename.endsWith('.csv') ? filename : (filename + '.csv');
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 300);
  }

  function exportExcelHtml(filename, title, headers, rows) {
    const esc = s => String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    const html = '<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"><style>table{border-collapse:collapse;font-family:Arial;}th{background:#641E32;color:#fff;font-weight:bold;}th,td{border:1px solid #999;padding:6px;}</style></head><body>' +
      '<h3>' + esc(title) + '</h3><table><thead><tr>' + headers.map(h => '<th>' + esc(h) + '</th>').join('') + '</tr></thead><tbody>' +
      rows.map(r => '<tr>' + r.map(c => '<td>' + esc(c) + '</td>').join('') + '</tr>').join('') +
      '</tbody></table></body></html>';
    const blob = new Blob(['\uFEFF' + html], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename.endsWith('.xls') ? filename : (filename + '.xls');
    document.body.appendChild(a);
    a.click();
    setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 300);
  }

  function parseCSV(text) {
    const clean = String(text || '').replace(/^\uFEFF/, '');
    const rows = [];
    let row = [], cell = '', inQuotes = false;
    for (let i = 0; i < clean.length; i++) {
      const ch = clean[i], nxt = clean[i + 1];
      if (inQuotes) {
        if (ch === '"' && nxt === '"') { cell += '"'; i++; }
        else if (ch === '"') inQuotes = false;
        else cell += ch;
      } else {
        if (ch === '"') inQuotes = true;
        else if (ch === ',' || ch === ';') { row.push(cell.trim()); cell = ''; }
        else if (ch === '\n') { row.push(cell.trim()); rows.push(row); row = []; cell = ''; }
        else if (ch !== '\r') cell += ch;
      }
    }
    if (cell.length || row.length) { row.push(cell.trim()); rows.push(row); }
    if (rows.length < 2) return [];
    const headers = rows[0].map(h => h.toLowerCase().replace(/\s+/g, '_'));
    return rows.slice(1).filter(r => r.some(Boolean)).map(r => {
      const obj = {};
      headers.forEach((h, i) => { obj[h] = r[i] !== undefined ? r[i] : ''; });
      return obj;
    });
  }

  window.API = {
    getGasUrl, getToken, setSession, clearSession, getStoredUser,
    call, swr, batch, invalidateCache, getCached,
    exportCSV, exportExcelHtml, parseCSV
  };
})();
