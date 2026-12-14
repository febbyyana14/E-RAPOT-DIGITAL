/**
 * charts.js — Grafik SVG tajam & super ringan (0 ms render) untuk tema Premium Academic Maroon,
 * otomatis beradaptasi Light Mode & Dark Mode tanpa ketergantungan library berat.
 */
(function () {
  'use strict';

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function palette() {
    const dark = document.documentElement.getAttribute('data-theme') === 'dark';
    return {
      bar1: dark ? '#A84460' : '#641E32',
      bar2: dark ? '#C86D86' : '#A45368',
      gold: '#D6B77A',
      grid: dark ? '#3E3647' : '#ECE6E3',
      text: dark ? '#F6F2F0' : '#252329',
      muted: dark ? '#BEB6C4' : '#5E5A63',
      track: dark ? '#3A3242' : '#EFE7E4'
    };
  }

  /**
   * Cincin Progres Mini untuk KPI Card (persis seperti "Kelengkapan Nilai 92%" di referensi)
   */
  function miniRing(pct, size) {
    const s = size || 54;
    const r = (s - 10) / 2;
    const c = 2 * Math.PI * r;
    const p = Math.max(0, Math.min(100, Number(pct) || 0));
    const dash = (p / 100) * c;
    const pal = palette();
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 ' + s + ' ' + s + '" aria-label="' + p + '%">' +
      '<circle cx="' + (s / 2) + '" cy="' + (s / 2) + '" r="' + r + '" fill="none" stroke="' + pal.track + '" stroke-width="6"></circle>' +
      '<circle cx="' + (s / 2) + '" cy="' + (s / 2) + '" r="' + r + '" fill="none" stroke="' + pal.bar1 + '" stroke-width="6" stroke-linecap="round" ' +
      'stroke-dasharray="' + dash.toFixed(1) + ' ' + c.toFixed(1) + '" transform="rotate(-90 ' + (s / 2) + ' ' + (s / 2) + ')"></circle>' +
      '<text x="50%" y="53%" text-anchor="middle" dominant-baseline="middle" fill="' + pal.text + '" font-size="13" font-weight="800">' + p + '%</text>' +
      '</svg>';
  }

  /**
   * Grafik Batang Vertikal Dua-Nada Marun (Statistik Siswa per Tingkat / Progres Mapel)
   */
  function barChart(items, opts) {
    const o = opts || {};
    if (!items || !items.length) {
      return '<div class="empty-state" style="padding:26px 12px;"><div class="muted">Belum ada data statistik untuk ditampilkan.</div></div>';
    }
    const pal = palette();
    const w = 540, h = 210, padL = 34, padR = 14, padT = 24, padB = 34;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const maxVal = Math.max(o.max || 0, Math.max.apply(null, items.map(x => Number(x.jumlah) || 0)), 10);
    const step = Math.ceil(maxVal / 3 / 5) * 5 || 10;
    const yMax = Math.max(step * 3, maxVal);

    let grids = '';
    for (let i = 0; i <= 3; i++) {
      const v = step * i;
      const y = padT + plotH - (v / yMax) * plotH;
      grids += '<line x1="' + padL + '" y1="' + y + '" x2="' + (w - padR) + '" y2="' + y + '" stroke="' + pal.grid + '" stroke-dasharray="3 3"></line>' +
        '<text x="' + (padL - 8) + '" y="' + (y + 4) + '" text-anchor="end" fill="' + pal.muted + '" font-size="11">' + v + (o.suffix || '') + '</text>';
    }

    const slot = plotW / items.length;
    const bw = Math.min(38, slot * 0.56);
    let bars = '';
    items.forEach((it, i) => {
      const val = Number(it.jumlah) || 0;
      const bh = Math.max(2, (val / yMax) * plotH);
      const x = padL + i * slot + (slot - bw) / 2;
      const y = padT + plotH - bh;
      const half = bw / 2;
      bars += '<g>' +
        '<title>' + esc(it.label) + ': ' + val + (o.suffix || '') + '</title>' +
        '<rect x="' + x + '" y="' + y + '" width="' + half + '" height="' + bh + '" rx="3" fill="' + pal.bar1 + '"></rect>' +
        '<rect x="' + (x + half) + '" y="' + y + '" width="' + half + '" height="' + bh + '" rx="3" fill="' + pal.bar2 + '"></rect>' +
        '<text x="' + (x + half) + '" y="' + (y - 6) + '" text-anchor="middle" fill="' + pal.text + '" font-size="11.5" font-weight="700">' + val + (o.suffix || '') + '</text>' +
        '<text x="' + (x + half) + '" y="' + (h - 10) + '" text-anchor="middle" fill="' + pal.muted + '" font-size="11.5" font-weight="600">' + esc(it.label) + '</text>' +
        '</g>';
    });

    return '<svg viewBox="0 0 ' + w + ' ' + h + '" style="width:100%;height:auto;display:block;">' + grids + bars + '</svg>';
  }

  /**
   * Grafik Donat Marun vs Soft Gold (Progres Pengisian Nilai & Status Rapor)
   */
  function donutChart(pct, centerSub, legendItems, footerText) {
    const pal = palette();
    const p = Math.max(0, Math.min(100, Number(pct) || 0));
    const s = 148, r = 54, c = 2 * Math.PI * r;
    const dash1 = (p / 100) * c;
    const dash2 = c - dash1;

    const legHtml = (legendItems || []).map((lg, idx) =>
      '<div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:8px;">' +
        '<span style="display:inline-flex;align-items:center;gap:7px;font-size:12.5px;color:var(--muted);">' +
          '<i style="width:10px;height:10px;border-radius:50%;display:inline-block;background:' + (idx === 0 ? pal.bar1 : pal.gold) + ';"></i>' +
          esc(lg.label) +
        '</span>' +
        '<b class="tnum" style="font-size:13.5px;">' + esc(lg.value) + '</b>' +
      '</div>'
    ).join('');

    return '<div style="display:flex;align-items:center;justify-content:space-between;gap:16px;flex-wrap:wrap;">' +
      '<svg width="' + s + '" height="' + s + '" viewBox="0 0 ' + s + ' ' + s + '" style="flex-shrink:0;">' +
        '<circle cx="74" cy="74" r="' + r + '" fill="none" stroke="' + pal.gold + '" stroke-width="18"></circle>' +
        '<circle cx="74" cy="74" r="' + r + '" fill="none" stroke="' + pal.bar1 + '" stroke-width="18" ' +
          'stroke-dasharray="' + dash1.toFixed(1) + ' ' + dash2.toFixed(1) + '" transform="rotate(-90 74 74)"></circle>' +
        '<text x="74" y="70" text-anchor="middle" fill="' + pal.text + '" font-size="22" font-weight="800">' + p + '%</text>' +
        '<text x="74" y="88" text-anchor="middle" fill="' + pal.muted + '" font-size="11.5" font-weight="600">' + esc(centerSub || '') + '</text>' +
      '</svg>' +
      '<div style="flex:1;min-width:130px;">' + legHtml +
        (footerText ? '<div style="border-top:1px solid var(--border);padding-top:8px;margin-top:8px;font-size:12.5px;display:flex;justify-content:space-between;"><span class="muted">Total</span><b class="tnum">' + esc(footerText) + '</b></div>' : '') +
      '</div>' +
    '</div>';
  }

  /**
   * Grafik Garis Perkembangan Hasil Belajar Siswa Lintas Semester
   */
  function lineChart(points) {
    if (!points || !points.length) {
      return '<div class="empty-state" style="padding:24px;"><div class="muted">Belum ada data riwayat nilai lintas semester.</div></div>';
    }
    const pal = palette();
    const w = 560, h = 210, padL = 36, padR = 24, padT = 22, padB = 34;
    const plotW = w - padL - padR, plotH = h - padT - padB;
    const coords = points.map((pt, i) => {
      const x = points.length === 1 ? padL + plotW / 2 : padL + (i / (points.length - 1)) * plotW;
      const y = padT + plotH - (Math.min(100, Math.max(0, Number(pt.rata_rata) || 0)) / 100) * plotH;
      return { x, y, pt };
    });

    let grid = '';
    [0, 50, 75, 100].forEach(v => {
      const y = padT + plotH - (v / 100) * plotH;
      grid += '<line x1="' + padL + '" y1="' + y + '" x2="' + (w - padR) + '" y2="' + y + '" stroke="' + pal.grid + '" stroke-dasharray="3 3"></line>' +
        '<text x="' + (padL - 8) + '" y="' + (y + 4) + '" text-anchor="end" fill="' + pal.muted + '" font-size="11">' + v + '</text>';
    });
    const pathD = coords.map((c, i) => (i === 0 ? 'M' : 'L') + c.x.toFixed(1) + ',' + c.y.toFixed(1)).join(' ');
    const dots = coords.map(c =>
      '<circle cx="' + c.x + '" cy="' + c.y + '" r="5" fill="' + pal.bar1 + '" stroke="' + pal.gold + '" stroke-width="2"></circle>' +
      '<text x="' + c.x + '" y="' + (c.y - 10) + '" text-anchor="middle" fill="' + pal.text + '" font-size="11.5" font-weight="700">' + c.pt.rata_rata + '</text>' +
      '<text x="' + c.x + '" y="' + (h - 10) + '" text-anchor="middle" fill="' + pal.muted + '" font-size="11">' + esc(c.pt.label) + '</text>'
    ).join('');

    return '<svg viewBox="0 0 ' + w + ' ' + h + '" style="width:100%;height:auto;display:block;">' +
      grid +
      '<path d="' + pathD + '" fill="none" stroke="' + pal.bar1 + '" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"></path>' +
      dots +
    '</svg>';
  }

  window.Charts = { miniRing, barChart, donutChart, lineChart };
})();
