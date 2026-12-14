/**
 * views_rapor.js — Leger, Pre-Flight Validation, Pratinjau Rapor A4/F4,
 * Penerbitan Satuan & Batch Chunked (anti-timeout 6 menit), Arsip Immutabel (v1/v2 + SHA-256),
 * serta 6 Laporan Akademik Aktual & Ekspor Excel/PDF.
 */
(function () {
  'use strict';

  let selKelas = '';
  let paperSize = 'A4';
  let activeReport = 'kelengkapan_rapor';

  // ============================================================
  // HALAMAN 7: PRE-FLIGHT, PRATINJAU A4/F4 & CETAK RAPOR PDF
  // ============================================================
  function renderCetakRapor(el) {
    const rombels = (App.state.boot && App.state.boot.rombelList) || [];
    if (!selKelas && rombels.length) selKelas = rombels[0].id_kelas;

    el.innerHTML =
      '<div class="toolbar">' +
        '<div class="toolbar-group">' +
          '<select id="rpKls" class="select" style="width:180px;">' + rombels.map(k => '<option value="' + App.esc(k.id_kelas) + '" ' + (k.id_kelas === selKelas ? 'selected' : '') + '>Kelas ' + App.esc(k.nama_rombel) + '</option>').join('') + '</select>' +
          '<div class="seg">' +
            '<button type="button" class="' + (paperSize === 'A4' ? 'active' : '') + '" id="btnA4">Kertas A4</button>' +
            '<button type="button" class="' + (paperSize === 'F4' ? 'active' : '') + '" id="btnF4">Kertas F4</button>' +
          '</div>' +
        '</div>' +
        '<div class="toolbar-group">' +
          '<button type="button" class="btn btn-primary" id="btnBatchPublish">Terbitkan Semua Siap (Batch)</button>' +
        '</div>' +
      '</div><div id="raporPane"><div class="skel" style="height:260px;"></div></div>';

    document.getElementById('rpKls').onchange = function () { selKelas = this.value; loadPreFlight(); };
    document.getElementById('btnA4').onclick = function () { paperSize = 'A4'; renderCetakRapor(el); };
    document.getElementById('btnF4').onclick = function () { paperSize = 'F4'; renderCetakRapor(el); };
    if (selKelas) loadPreFlight();
  }

  function loadPreFlight() {
    const pane = document.getElementById('raporPane');
    API.swr('rapor.preflight', { id_ta: App.state.activeTaId, id_kelas: selKelas }, function (pf) {
      pane.innerHTML =
        '<div class="card" style="margin-bottom:16px;"><div class="card-h card-h-maroon"><h3>Pre-Flight Validation — Kelas ' + App.esc(pf.nama_rombel) + '</h3>' +
          '<span class="badge badge-gold tnum">' + pf.siap_count + ' / ' + pf.total_siswa + ' Siap Terbit</span></div>' +
        '<div class="card-b" style="display:grid;gap:8px;">' +
          pf.checks.map(c =>
            '<div style="display:flex;justify-content:space-between;align-items:center;padding:8px 12px;border-radius:8px;background:var(--surface-2);">' +
              '<span class="fw-600 small">' + App.esc(c.label) + '</span>' +
              '<span class="badge ' + (c.ok ? 'badge-ok' : 'badge-warn') + '">' + (c.ok ? '✓ ' : '! ') + App.esc(c.detail) + '</span>' +
            '</div>'
          ).join('') +
        '</div></div>' +
        '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr>' +
          '<th>Peserta Didik</th><th>Kesiapan</th><th>Status Arsip Aktif</th><th>Aksi</th>' +
        '</tr></thead><tbody>' +
          (pf.siswa.map(s =>
            '<tr><td><div class="fw-600">' + App.esc(s.nama_lengkap) + '</div><div class="small muted tnum">NIS ' + App.esc(s.nis) + '</div></td>' +
              '<td>' + (s.siap_terbit ? '<span class="badge badge-ok">Siap Terbit</span>'
                : '<span class="badge badge-warn">Kurang: ' + App.esc((s.missing_mapels.length ? s.missing_mapels.length + ' nilai' : '') + (!s.kehadiran_ok ? ' kehadiran' : '') + (!s.keputusan_ok ? ' keputusan' : '')) + '</span>') + '</td>' +
              '<td>' + (s.arsip_aktif ? '<span class="badge badge-gold">' + App.esc(s.arsip_aktif.versi) + '</span> <a href="' + App.esc(s.arsip_aktif.pdf_url) + '" target="_blank" rel="noopener" class="small fw-600">Buka PDF ↗</a>' : '<span class="muted small">Belum diterbitkan</span>') + '</td>' +
              '<td class="toolbar-group">' +
                '<button type="button" class="btn btn-sm" data-prev="' + App.esc(s.id_siswa) + '">Pratinjau (' + paperSize + ')</button>' +
                '<button type="button" class="btn btn-sm btn-primary" data-pub="' + App.esc(s.id_siswa) + '" ' + (!s.siap_terbit ? 'disabled' : '') + '>' + (s.arsip_aktif ? 'Terbitkan Revisi' : 'Terbitkan PDF') + '</button>' +
              '</td></tr>'
          ).join('') || '<tr><td colspan="4"><div class="empty-state">Belum ada siswa di kelas ini.</div></td></tr>') +
        '</tbody></table></div></div>';

      pane.querySelectorAll('[data-prev]').forEach(b => b.onclick = () => openPreviewModal(pf.id_ta, pf.id_kelas, b.getAttribute('data-prev')));
      pane.querySelectorAll('[data-pub]').forEach(b => b.onclick = () => publishSingle(pf.id_ta, pf.id_kelas, b.getAttribute('data-pub')));

      const batchBtn = document.getElementById('btnBatchPublish');
      if (batchBtn) {
        batchBtn.onclick = () => runChunkedBatchPublish(pf);
      }
    }).catch(err => { pane.innerHTML = '<div class="alert alert-danger">' + App.esc(err.message) + '</div>'; });
  }

  async function openPreviewModal(idTa, idKelas, idSiswa) {
    App.openModal('Pratinjau Rapor (' + paperSize + ')', '<div class="skel" style="height:360px;"></div>', '', true);
    try {
      const snap = await API.call('rapor.preview', { id_ta: idTa, id_kelas: idKelas, id_siswa: idSiswa }, { force: true });
      App.openModal('Pratinjau Rapor — ' + snap.siswa.nama_lengkap + ' (' + paperSize + ')',
        '<div class="paper-wrap"><div class="paper-sheet ' + paperSize.toLowerCase() + '">' +
          renderPreviewHtml(snap) +
        '</div></div>',
        '<button type="button" class="btn" onclick="App.closeModal()">Tutup</button>' +
        '<button type="button" class="btn btn-outline" onclick="window.print()">Cetak Browser</button>' +
        '<button type="button" class="btn btn-primary" id="btnPubFromPrev">Terbitkan &amp; Simpan Arsip PDF</button>', true);
      document.getElementById('btnPubFromPrev').onclick = () => { App.closeModal(); publishSingle(idTa, idKelas, idSiswa); };
    } catch (err) { App.toast(err.message, 'danger'); App.closeModal(); }
  }

  function renderPreviewHtml(snap) {
    return '<div style="text-align:center;border-bottom:2.5px solid #641E32;padding-bottom:10px;margin-bottom:14px;">' +
      '<h2 style="color:#641E32;font-size:16px;margin:0;">' + App.esc(snap.format_rapor.judul_rapor) + '</h2>' +
      '<div style="font-size:12px;"><b>' + App.esc(snap.sekolah.nama_sekolah) + '</b> (NPSN: ' + App.esc(snap.sekolah.npsn) + ') — ' + App.esc(snap.sekolah.alamat) + '</div>' +
    '</div>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:4px 16px;margin-bottom:14px;font-size:12px;">' +
      '<div>Nama: <b>' + App.esc(snap.siswa.nama_lengkap) + '</b></div><div>Kelas / Fase: <b>' + App.esc(snap.kelas.nama_rombel) + ' / Fase ' + App.esc(snap.kelas.fase) + '</b></div>' +
      '<div>NIS / NISN: ' + App.esc(snap.siswa.nis) + ' / ' + App.esc(snap.siswa.nisn || '-') + '</div><div>Tahun Ajaran: ' + App.esc(snap.periode.tahun_ajaran) + ' (' + App.esc(snap.periode.semester) + ')</div>' +
    '</div>' +
    '<h4 style="color:#641E32;margin:10px 0 6px;">A. Intrakurikuler</h4>' +
    '<table style="width:100%;border-collapse:collapse;font-size:11.5px;margin-bottom:12px;">' +
      '<thead><tr style="background:#641E32;color:#FFF;"><th style="border:1px solid #999;padding:5px;">No</th><th style="border:1px solid #999;padding:5px;text-align:left;">Mata Pelajaran</th><th style="border:1px solid #999;padding:5px;">Nilai</th><th style="border:1px solid #999;padding:5px;text-align:left;">Capaian Kompetensi</th></tr></thead>' +
      '<tbody>' + snap.intrakurikuler.map(r => '<tr><td style="border:1px solid #bbb;padding:5px;text-align:center;">' + r.no + '</td><td style="border:1px solid #bbb;padding:5px;"><b>' + App.esc(r.nama_mapel) + '</b></td><td style="border:1px solid #bbb;padding:5px;text-align:center;font-weight:700;">' + App.esc(r.nilai_akhir) + '</td><td style="border:1px solid #bbb;padding:5px;">' + App.esc(r.deskripsi) + '</td></tr>').join('') + '</tbody></table>' +
    '<h4 style="color:#641E32;margin:10px 0 6px;">B. Kokurikuler (Penguatan 8 Dimensi Profil Lulusan)</h4>' +
    '<table style="width:100%;border-collapse:collapse;font-size:11.5px;margin-bottom:12px;">' +
      '<thead><tr style="background:#641E32;color:#FFF;"><th style="border:1px solid #999;padding:5px;">No</th><th style="border:1px solid #999;padding:5px;text-align:left;">Kegiatan &amp; Dimensi Profil</th><th style="border:1px solid #999;padding:5px;">Tahap</th><th style="border:1px solid #999;padding:5px;text-align:left;">Deskripsi Perkembangan</th></tr></thead>' +
      '<tbody>' + (snap.kokurikuler && snap.kokurikuler.length
        ? snap.kokurikuler.map((k, i) => '<tr><td style="border:1px solid #bbb;padding:5px;text-align:center;">' + (i + 1) + '</td><td style="border:1px solid #bbb;padding:5px;"><b>' + App.esc(k.nama_kegiatan) + '</b>' + (k.jalur_kokurikuler ? '<br><small>' + App.esc(k.jalur_kokurikuler) + '</small>' : '') + (k.dimensi_profil && k.dimensi_profil.length ? '<br><small style="color:#641E32;">Dimensi: ' + App.esc(k.dimensi_profil.join(', ')) + '</small>' : '') + '</td><td style="border:1px solid #bbb;padding:5px;text-align:center;font-weight:700;">' + App.esc(k.tahap_perkembangan || k.predikat) + '</td><td style="border:1px solid #bbb;padding:5px;">' + App.esc(k.deskripsi) + '</td></tr>').join('')
        : '<tr><td colspan="4" style="border:1px solid #bbb;padding:6px;text-align:center;color:#666;">Belum ada catatan kokurikuler.</td></tr>') + '</tbody></table>' +
    '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-bottom:10px;font-size:11.5px;">' +
      '<div style="border:1px solid #ccc;padding:8px;"><b>Ketidakhadiran:</b><br>Sakit: ' + snap.kehadiran.sakit + ' hari • Izin: ' + snap.kehadiran.izin + ' hari • Alpa: ' + snap.kehadiran.tanpa_keterangan + ' hari</div>' +
      '<div style="border:1px solid #ccc;padding:8px;"><b>Catatan Wali Kelas:</b><br>' + App.esc(snap.catatan_wali_kelas) + '</div>' +
    '</div>' +
    '<div style="border:1px solid #ccc;padding:8px;min-height:46px;margin-bottom:10px;font-size:11.5px;"><b>Tanggapan Orang Tua / Wali:</b></div>' +
    (snap.keputusan_akhir ? '<div style="border:1px solid #641E32;background:#FAF8F7;padding:8px;margin-bottom:14px;font-size:12px;"><b>Keputusan:</b> ' + App.esc(snap.keputusan_akhir) + '</div>' : '') +
    '<div style="display:grid;grid-template-columns:1fr 1fr 1fr;text-align:center;margin-top:20px;font-size:11.5px;">' +
      '<div>Orang Tua / Wali<br><br><br><u>' + App.esc(snap.siswa.nama_ortu || '................') + '</u></div>' +
      '<div>Kepala Sekolah<br><br><br><b><u>' + App.esc(snap.sekolah.nama_kepsek) + '</u></b><br>NIP. ' + App.esc(snap.sekolah.nip_kepsek || '-') + '</div>' +
      '<div>' + App.esc(snap.periode.tanggal_rapor) + '<br>Guru Kelas ' + App.esc(snap.kelas.nama_rombel) + '<br><br><b><u>' + App.esc(snap.kelas.wali_kelas) + '</u></b></div>' +
    '</div>';
  }

  async function publishSingle(idTa, idKelas, idSiswa) {
    App.toast('Menerbitkan PDF & membekukan snapshot arsip...', 'info');
    try {
      const res = await API.call('rapor.publish', { id_ta: idTa, id_kelas: idKelas, id_siswa: idSiswa, ukuran_kertas: paperSize });
      App.toast('Rapor ' + res.nomor_dokumen + ' (' + res.versi + ') berhasil diterbitkan!', 'ok');
      loadPreFlight();
    } catch (err) { App.toast(err.message, 'danger'); }
  }

  /**
   * Penerbitan Massal Bertahap (Chunked 1-by-1 dari Klien agar 100% bebas timeout 6 menit GAS)
   */
  async function runChunkedBatchPublish(pf) {
    const queue = pf.siswa.filter(s => s.siap_terbit);
    if (!queue.length) {
      App.toast('Belum ada siswa yang lulus Pre-Flight Validation di kelas ini.', 'warn');
      return;
    }
    App.openModal('Penerbitan Massal Rapor — Kelas ' + pf.nama_rombel + ' (' + paperSize + ')',
      '<div class="prog-track" style="margin-bottom:12px;"><div class="prog-fill" id="bProg" style="width:0%;"></div></div>' +
      '<div id="bSummary" class="small fw-600" style="margin-bottom:10px;">Memulai 0 / ' + queue.length + '...</div>' +
      '<div id="bList" style="max-height:300px;overflow:auto;display:grid;gap:6px;">' +
        queue.map(s => '<div id="bs-' + s.id_siswa + '" style="display:flex;justify-content:space-between;padding:8px 10px;border:1px solid var(--border);border-radius:8px;font-size:12.5px;"><span>' + App.esc(s.nama_lengkap) + '</span><span class="badge badge-muted">Antre</span></div>').join('') +
      '</div>',
      '<button type="button" class="btn" id="bCloseBtn" disabled onclick="App.closeModal()">Selesai</button>');

    let done = 0;
    for (let i = 0; i < queue.length; i++) {
      const s = queue[i];
      const row = document.getElementById('bs-' + s.id_siswa);
      if (row) row.lastElementChild.outerHTML = '<span class="badge badge-info">Memproses...</span>';
      try {
        const res = await API.call('rapor.publish', { id_ta: pf.id_ta, id_kelas: pf.id_kelas, id_siswa: s.id_siswa, ukuran_kertas: paperSize });
        if (row) row.lastElementChild.outerHTML = '<a class="badge badge-ok" href="' + App.esc(res.pdf_url) + '" target="_blank" rel="noopener">✓ ' + App.esc(res.versi) + ' PDF ↗</a>';
      } catch (err) {
        if (row) row.lastElementChild.outerHTML = '<span class="badge badge-danger" title="' + App.esc(err.message) + '">Gagal</span>';
      }
      done++;
      const pct = Math.round((done / queue.length) * 100);
      const bar = document.getElementById('bProg');
      const sum = document.getElementById('bSummary');
      if (bar) bar.style.width = pct + '%';
      if (sum) sum.textContent = 'Diproses ' + done + ' / ' + queue.length + ' siswa (' + pct + '%)';
    }
    const cb = document.getElementById('bCloseBtn');
    if (cb) cb.disabled = false;
    loadPreFlight();
  }

  // ============================================================
  // HALAMAN 8A: ARSIP RAPOR HISTORIS IMMUTABEL (v1/v2 + SHA-256)
  // ============================================================
  function renderArsip(el) {
    el.innerHTML = '<div class="skel" style="height:260px;"></div>';
    API.swr('rapor.arsipList', {}, function (rows) {
      el.innerHTML =
        '<div class="toolbar">' +
          '<input id="qArsip" class="input" placeholder="Cari nama siswa / nomor dokumen / tahun ajaran..." style="width:320px;">' +
          '<span class="badge badge-maroon tnum">' + rows.length + ' Dokumen Arsip Immutabel</span>' +
        '</div>' +
        '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr>' +
          '<th>No. Dokumen</th><th>Siswa &amp; Kelas</th><th>Tahun Ajaran</th><th>Versi &amp; Status</th><th>Integritas</th><th>Aksi</th>' +
        '</tr></thead><tbody id="tbArsip"></tbody></table></div></div>';

      function paint() {
        const q = (document.getElementById('qArsip').value || '').toLowerCase();
        const list = rows.filter(r => !q || r.nama_siswa.toLowerCase().indexOf(q) > -1 || r.nomor_dokumen.toLowerCase().indexOf(q) > -1 || r.tahun_ajaran.toLowerCase().indexOf(q) > -1);
        document.getElementById('tbArsip').innerHTML = list.map(a =>
          '<tr><td class="tnum fw-600">' + App.esc(a.nomor_dokumen) + '<div class="small muted">' + App.esc(App.fmtDateTime(a.diterbitkan_pada)) + '</div></td>' +
            '<td><div class="fw-600">' + App.esc(a.nama_siswa) + '</div><div class="small muted">Kelas ' + App.esc(a.nama_rombel) + ' • ' + App.esc(a.ukuran_kertas) + '</div></td>' +
            '<td>' + App.esc(a.tahun_ajaran) + '</td>' +
            '<td><span class="badge ' + (a.status_arsip === 'Aktif' ? 'badge-ok' : 'badge-muted') + '">' + App.esc(a.versi) + ' • ' + App.esc(a.status_arsip) + '</span></td>' +
            '<td><span class="badge badge-gold" title="SHA-256: ' + App.esc(a.snapshot_sha256) + '">SHA-256 ' + App.esc(String(a.snapshot_sha256 || '').slice(0, 8)) + '…</span></td>' +
            '<td class="toolbar-group">' +
              '<a class="btn btn-sm btn-primary" href="' + App.esc(a.pdf_url) + '" target="_blank" rel="noopener">PDF ↗</a>' +
              '<button type="button" class="btn btn-sm" data-snap="' + App.esc(a.id_arsip) + '">Snapshot</button>' +
              '<button type="button" class="btn btn-sm btn-outline" data-qr="' + App.esc(a.nomor_dokumen + '|' + a.qr_token_hmac) + '">Link QR</button>' +
            '</td></tr>'
        ).join('') || '<tr><td colspan="6"><div class="empty-state">Belum ada arsip rapor yang diterbitkan.</div></td></tr>';

        el.querySelectorAll('[data-snap]').forEach(b => b.onclick = async () => {
          try {
            const s = await API.call('rapor.arsipSnapshot', { id_arsip: b.getAttribute('data-snap') });
            App.openModal('Snapshot Immutabel — ' + s.arsip.nomor_dokumen,
              '<div class="alert ' + (s.integrity_valid ? 'alert-ok' : 'alert-danger') + '">' +
                (s.integrity_valid ? '✓ Integritas SHA-256 Terverifikasi Utuh (tidak berubah sejak penerbitan)' : '! Peringatan: Hash snapshot tidak cocok!') +
              '</div><div class="paper-wrap"><div class="paper-sheet a4">' + renderPreviewHtml(s.snapshot) + '</div></div>',
              '<button type="button" class="btn" onclick="App.closeModal()">Tutup</button>', true);
          } catch (err) { App.toast(err.message, 'danger'); }
        });

        el.querySelectorAll('[data-qr]').forEach(b => b.onclick = () => {
          const p = b.getAttribute('data-qr').split('|');
          const url = window.location.origin + window.location.pathname + '?verify=' + encodeURIComponent(p[0]) + '&sig=' + encodeURIComponent(p[1]);
          if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(url).then(() => App.toast('Tautan verifikasi QR tersalin!', 'ok'), () => prompt('Salin tautan verifikasi QR:', url));
          } else {
            prompt('Salin tautan verifikasi QR:', url);
          }
        });
      }
      document.getElementById('qArsip').oninput = paint;
      paint();
    }).catch(err => App.toast(err.message, 'danger'));
  }

  // ============================================================
  // HALAMAN 8B: 6 LAPORAN AKADEMIK AKTUAL + EKSPOR EXCEL/PDF
  // ============================================================
  function renderLaporan(el) {
    const reports = [
      { id: 'kelengkapan_rapor', label: 'Kelengkapan Rapor' },
      { id: 'leger', label: 'Leger Nilai Kelas' },
      { id: 'rekap_mapel', label: 'Rekap per Mapel' },
      { id: 'rekap_profil_lulusan', label: '8 Dimensi Profil Lulusan' },
      { id: 'perkembangan_siswa', label: 'Perkembangan Siswa' },
      { id: 'rekap_kehadiran', label: 'Rekap Kehadiran' },
      { id: 'kenaikan_kelulusan', label: 'Kenaikan & Kelulusan' }
    ];
    const rombels = (App.state.boot && App.state.boot.rombelList) || [];
    const mapels = (App.state.boot && App.state.boot.mapelList) || [];
    if (!selKelas && rombels.length) selKelas = rombels[0].id_kelas;

    el.innerHTML =
      '<div class="tabs">' + reports.map(r => '<button type="button" class="tab-btn ' + (activeReport === r.id ? 'active' : '') + '" data-rp="' + r.id + '">' + r.label + '</button>').join('') + '</div>' +
      '<div class="toolbar">' +
        '<div class="toolbar-group" id="lapFilters">' +
          '<select id="lKls" class="select" style="width:170px;">' + rombels.map(k => '<option value="' + App.esc(k.id_kelas) + '" ' + (k.id_kelas === selKelas ? 'selected' : '') + '>Kelas ' + App.esc(k.nama_rombel) + '</option>').join('') + '</select>' +
          (activeReport === 'rekap_mapel' ? '<select id="lMpl" class="select" style="width:220px;">' + mapels.map(m => '<option value="' + App.esc(m.id_mapel) + '">' + App.esc(m.nama_mapel) + '</option>').join('') + '</select>' : '') +
          (activeReport === 'perkembangan_siswa' ? '<select id="lSis" class="select" style="width:240px;"><option value="">Memuat siswa...</option></select>' : '') +
          '<button type="button" class="btn btn-primary btn-sm" id="btnLoadLap">Muat Laporan Aktual</button>' +
        '</div>' +
        '<div class="toolbar-group">' +
          '<button type="button" class="btn btn-outline btn-sm" id="btnLapXls">Ekspor Excel</button>' +
          '<button type="button" class="btn btn-sm" onclick="window.print()">Cetak / PDF</button>' +
        '</div>' +
      '</div><div id="lapBody"><div class="skel" style="height:240px;"></div></div>';

    el.querySelectorAll('[data-rp]').forEach(b => b.onclick = () => { activeReport = b.getAttribute('data-rp'); renderLaporan(el); });
    let lastExport = null;

    async function runLap() {
      const body = document.getElementById('lapBody');
      const kId = document.getElementById('lKls') ? document.getElementById('lKls').value : '';
      const mId = document.getElementById('lMpl') ? document.getElementById('lMpl').value : '';
      const sId = document.getElementById('lSis') ? document.getElementById('lSis').value : '';
      if (activeReport === 'perkembangan_siswa' && !sId) {
        body.innerHTML = '<div class="card"><div class="empty-state">Pilih peserta didik terlebih dahulu untuk melihat grafik perkembangan nilai lintas semester.</div></div>';
        return;
      }
      try {
        const res = await API.call('laporan.get', { jenis: activeReport, id_ta: App.state.activeTaId, id_kelas: kId, id_mapel: mId, id_siswa: sId });
        if (activeReport === 'leger') {
          const d = res.data;
          lastExport = {
            name: 'Leger_' + d.kelas.nama_rombel + '.xls',
            title: 'Leger Nilai Kelas ' + d.kelas.nama_rombel + ' (' + d.tahun_ajaran + ')',
            headers: ['NIS', 'Nama'].concat(d.mapels.map(m => m.kode_mapel)).concat(['Jumlah', 'Rata-rata', 'S', 'I', 'A']),
            rows: d.rows.map(r => [r.nis, r.nama_lengkap].concat(d.mapels.map(m => r.scores[m.id_mapel])).concat([r.jumlah, r.rata_rata, r.sakit, r.izin, r.alpa]))
          };
          body.innerHTML = '<div class="card"><div class="card-h card-h-maroon"><h3>Leger Kelas ' + App.esc(d.kelas.nama_rombel) + ' — ' + App.esc(d.tahun_ajaran) + '</h3></div><div class="table-wrap"><table class="tbl"><thead><tr><th class="sticky-col">Siswa</th>' +
            d.mapels.map(m => '<th class="tnum">' + App.esc(m.kode_mapel) + '</th>').join('') + '<th class="tnum">Jml</th><th class="tnum">Rata2</th><th>S/I/A</th></tr></thead><tbody>' +
            d.rows.map(r => '<tr><td class="sticky-col fw-600">' + App.esc(r.nama_lengkap) + '</td>' + d.mapels.map(m => '<td class="tnum">' + App.esc(r.scores[m.id_mapel]) + '</td>').join('') + '<td class="tnum fw-700">' + r.jumlah + '</td><td class="tnum fw-700" style="color:var(--maroon-ink);">' + r.rata_rata + '</td><td class="tnum small">' + r.sakit + '/' + r.izin + '/' + r.alpa + '</td></tr>').join('') +
          '</tbody></table></div></div>';
        } else if (activeReport === 'perkembangan_siswa') {
          lastExport = {
            name: 'Perkembangan_' + res.siswa.nis + '.xls',
            title: 'Perkembangan Hasil Belajar — ' + res.siswa.nama_lengkap,
            headers: ['Periode', 'Rombel', 'Jumlah Mapel', 'Rata-rata Nilai'],
            rows: res.timeline.map(t => [t.label, t.nama_rombel, t.jumlah_mapel, t.rata_rata])
          };
          body.innerHTML = '<div class="card"><div class="card-h card-h-maroon"><h3>Grafik Perkembangan — ' + App.esc(res.siswa.nama_lengkap) + '</h3></div><div class="card-b">' + Charts.lineChart(res.timeline) + '</div></div>';
        } else if (activeReport === 'rekap_mapel') {
          const rows = res.rows || [];
          lastExport = {
            name: 'Rekap_Mapel.xls', title: 'Rekap Nilai per Mata Pelajaran',
            headers: ['Rombel', 'Dinilai', 'Rata-rata', 'Tertinggi', 'Terendah'],
            rows: rows.map(r => [r.nama_rombel, r.jumlah_dinilai, r.rata_rata, r.tertinggi, r.terendah])
          };
          body.innerHTML =
            '<div class="card" style="margin-bottom:14px;"><div class="card-h card-h-maroon"><h3>Rata-rata Nilai per Kelas</h3></div><div class="card-b">' + Charts.barChart(rows.map(r => ({ label: r.nama_rombel, jumlah: r.rata_rata })), { max: 100 }) + '</div></div>' +
            '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Rombel</th><th>Dinilai</th><th>Rata-rata</th><th>Tertinggi</th><th>Terendah</th></tr></thead><tbody>' +
            rows.map(r => '<tr><td class="fw-700">' + App.esc(r.nama_rombel) + '</td><td class="tnum">' + r.jumlah_dinilai + '</td><td class="tnum fw-700">' + r.rata_rata + '</td><td class="tnum">' + r.tertinggi + '</td><td class="tnum">' + r.terendah + '</td></tr>').join('') + '</tbody></table></div></div>';
        } else if (activeReport === 'rekap_profil_lulusan') {
          const rows = res.rows || [];
          lastExport = {
            name: 'Rekap_8_Dimensi_Profil_Lulusan.xls',
            title: 'Rekap Capaian 8 Dimensi Profil Lulusan (Pembelajaran Mendalam)',
            headers: ['Dimensi Profil Lulusan', 'Total Kegiatan', 'Mahir', 'Cakap', 'Berkembang', 'Mulai Berkembang', '% Cakap/Mahir'],
            rows: rows.map(r => [r.dimensi, r.total, r.mahir, r.cakap, r.berkembang, r.mulai_berkembang, r.persen_cakap_mahir + '%'])
          };
          body.innerHTML =
            '<div class="card" style="margin-bottom:14px;"><div class="card-h card-h-maroon"><h3>Capaian 8 Dimensi Profil Lulusan (% Cakap &amp; Mahir)</h3><span class="badge badge-gold tnum">' + (res.totalKegiatan || 0) + ' catatan kokurikuler</span></div>' +
            '<div class="card-b">' + Charts.barChart(rows.map(r => ({ label: r.label, jumlah: r.persen_cakap_mahir })), { max: 100, suffix: '%' }) + '</div></div>' +
            '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Dimensi Profil Lulusan</th><th>Total</th><th>Mahir</th><th>Cakap</th><th>Berkembang</th><th>Mulai Berkembang</th><th>% Cakap/Mahir</th></tr></thead><tbody>' +
            rows.map(r => '<tr><td class="fw-600">' + App.esc(r.dimensi) + '</td><td class="tnum">' + r.total + '</td><td class="tnum">' + r.mahir + '</td><td class="tnum">' + r.cakap + '</td><td class="tnum">' + r.berkembang + '</td><td class="tnum">' + r.mulai_berkembang + '</td><td><span class="badge ' + (r.persen_cakap_mahir >= 75 ? 'badge-ok' : 'badge-warn') + '">' + r.persen_cakap_mahir + '%</span></td></tr>').join('') +
            '</tbody></table></div></div>';
        } else if (activeReport === 'rekap_kehadiran') {
          const rows = res.rows || [];
          lastExport = { name: 'Rekap_Kehadiran.xls', title: 'Rekap Kehadiran Siswa', headers: ['Rombel', 'NIS', 'Nama', 'Sakit', 'Izin', 'Alpa', 'Total'], rows: rows.map(r => [r.nama_rombel, r.nis, r.nama_siswa, r.sakit, r.izin, r.tanpa_keterangan, r.total]) };
          body.innerHTML = '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Rombel</th><th>Nama Siswa</th><th>Sakit</th><th>Izin</th><th>Alpa</th><th>Total</th></tr></thead><tbody>' +
            (rows.map(r => '<tr><td>' + App.esc(r.nama_rombel) + '</td><td class="fw-600">' + App.esc(r.nama_siswa) + '</td><td class="tnum">' + r.sakit + '</td><td class="tnum">' + r.izin + '</td><td class="tnum">' + r.tanpa_keterangan + '</td><td class="tnum fw-700">' + r.total + '</td></tr>').join('') || '<tr><td colspan="6"><div class="empty-state">Belum ada data kehadiran.</div></td></tr>') + '</tbody></table></div></div>';
        } else if (activeReport === 'kenaikan_kelulusan') {
          const rows = res.rows || [];
          lastExport = { name: 'Laporan_Kenaikan_Kelulusan.xls', title: 'Laporan Kenaikan Kelas & Kelulusan', headers: ['Rombel', 'NIS', 'Nama', 'Keputusan'], rows: rows.map(r => [r.nama_rombel, r.nis, r.nama_siswa, r.keputusan_akhir]) };
          body.innerHTML = '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Rombel</th><th>Nama Siswa</th><th>Keputusan Akhir</th></tr></thead><tbody>' +
            (rows.map(r => '<tr><td>' + App.esc(r.nama_rombel) + '</td><td class="fw-600">' + App.esc(r.nama_siswa) + '</td><td><span class="badge badge-gold">' + App.esc(r.keputusan_akhir) + '</span></td></tr>').join('') || '<tr><td colspan="3"><div class="empty-state">Belum ada keputusan ditetapkan.</div></td></tr>') + '</tbody></table></div></div>';
        } else {
          const rows = res.rows || [];
          lastExport = { name: 'Kelengkapan_Rapor.xls', title: 'Rekap Kelengkapan Pengisian Rapor', headers: ['Rombel', 'Wali Kelas', 'Siswa', 'Siap Terbit', 'Sudah Terbit', 'Belum Terbit', '% Siap'], rows: rows.map(r => [r.nama_rombel, r.wali_kelas, r.total_siswa, r.siap_terbit, r.sudah_terbit, r.belum_terbit, r.persen_siap + '%']) };
          body.innerHTML =
            '<div class="card" style="margin-bottom:14px;"><div class="card-h card-h-maroon"><h3>Grafik Kesiapan Rapor per Rombel (%)</h3></div><div class="card-b">' + Charts.barChart(rows.map(r => ({ label: r.nama_rombel, jumlah: r.persen_siap })), { max: 100, suffix: '%' }) + '</div></div>' +
            '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Rombel</th><th>Wali Kelas</th><th>Total Siswa</th><th>Siap Terbit</th><th>Sudah Terbit</th><th>% Siap</th></tr></thead><tbody>' +
            rows.map(r => '<tr><td class="fw-700">' + App.esc(r.nama_rombel) + '</td><td>' + App.esc(r.wali_kelas) + '</td><td class="tnum">' + r.total_siswa + '</td><td class="tnum">' + r.siap_terbit + '</td><td class="tnum">' + r.sudah_terbit + '</td><td><span class="badge ' + (r.persen_siap === 100 ? 'badge-ok' : 'badge-warn') + '">' + r.persen_siap + '%</span></td></tr>').join('') + '</tbody></table></div></div>';
        }
      } catch (err) { body.innerHTML = '<div class="alert alert-danger">' + App.esc(err.message) + '</div>'; }
    }

    document.getElementById('btnLoadLap').onclick = runLap;
    document.getElementById('btnLapXls').onclick = () => {
      if (!lastExport) { App.toast('Muat laporan terlebih dahulu.', 'warn'); return; }
      API.exportExcelHtml(lastExport.name, lastExport.title, lastExport.headers, lastExport.rows);
    };

    if (activeReport === 'perkembangan_siswa') {
      API.call('siswa.list', { id_ta: App.state.activeTaId }).then(sis => {
        const sEl = document.getElementById('lSis');
        if (sEl) {
          sEl.innerHTML = '<option value="">-- Pilih Siswa --</option>' + sis.map(s => '<option value="' + App.esc(s.id_siswa) + '">' + App.esc(s.nama_lengkap) + ' (' + App.esc(s.nama_rombel) + ')</option>').join('');
        }
      });
    }
    runLap();
  }

  window.ViewsRapor = { renderCetakRapor, renderArsip, renderLaporan };
})();
