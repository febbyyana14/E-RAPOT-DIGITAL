/**
 * views_sistem.js — Pengaturan Identitas Sekolah & Upload Aset, Tahun Ajaran & Kunci Periode Beralasan,
 * Backup & Pemulihan, Cold Archive 5-Tahap Tervalidasi, Migrasi Antar-Spreadsheet (Dry-Run & Delta-Sync),
 * dan Audit Log Viewer.
 */
(function () {
  'use strict';

  let sysTab = 'identitas';

  function renderPengaturan(el) {
    el.innerHTML =
      '<div class="tabs">' +
        ['identitas:Identitas Sekolah & Aset', 'ta:Tahun Ajaran & Kunci Periode', 'backup:Backup & Pemulihan', 'cold:Cold Archive (5-Tahap)', 'migrasi:Migrasi Spreadsheet'].map(t => {
          const p = t.split(':');
          return '<button type="button" class="tab-btn ' + (sysTab === p[0] ? 'active' : '') + '" data-st="' + p[0] + '">' + p[1] + '</button>';
        }).join('') +
      '</div><div id="sysPane"><div class="skel" style="height:260px;"></div></div>';

    el.querySelectorAll('[data-st]').forEach(b => b.onclick = () => { sysTab = b.getAttribute('data-st'); renderPengaturan(el); });
    const pane = document.getElementById('sysPane');
    if (sysTab === 'identitas') loadIdentitasTab(pane);
    else if (sysTab === 'ta') loadTaTab(pane);
    else if (sysTab === 'backup') loadBackupTab(pane);
    else if (sysTab === 'cold') loadColdArchiveTab(pane);
    else loadMigrasiTab(pane);
  }

  // -------------------- TAB IDENTITAS SEKOLAH & ASET --------------------
  function loadIdentitasTab(pane) {
    Promise.all([API.call('identitas.get', {}), API.call('sistem.status', {})]).then(([idt, st]) => {
      pane.innerHTML =
        '<div class="card" style="margin-bottom:16px;"><div class="card-h card-h-maroon"><h3>Identitas Sekolah &amp; Data Kepala Sekolah (untuk Rapor)</h3></div>' +
        '<form id="fIdt" class="card-b form-grid">' +
          '<div class="field"><label>NPSN *</label><input id="iNpsn" class="input" value="' + App.esc(idt.npsn || '') + '" required></div>' +
          '<div class="field"><label>Nama Sekolah *</label><input id="iNama" class="input" value="' + App.esc(idt.nama_sekolah || '') + '" required></div>' +
          '<div class="field"><label>Nama Kepala Sekolah *</label><input id="iKepsek" class="input" value="' + App.esc(idt.nama_kepsek || '') + '" required></div>' +
          '<div class="field"><label>NIP Kepala Sekolah</label><input id="iNip" class="input" value="' + App.esc(idt.nip_kepsek || '') + '"></div>' +
          '<div class="field full"><label>Alamat Lengkap</label><input id="iAlamat" class="input" value="' + App.esc(idt.alamat || '') + '"></div>' +
          '<div class="field"><label>Kabupaten / Kota</label><input id="iKab" class="input" value="' + App.esc(idt.kab_kota || '') + '"></div>' +
          '<div class="field"><label>Tagline Sidebar</label><input id="iTag" class="input" value="' + App.esc(idt.tagline || '') + '"></div>' +
          '<div class="field full"><label>URL Publik Aplikasi (untuk QR Verifikasi Rapor — mis. https://username.github.io/rapor-digital-sd)</label><input id="iQrUrl" class="input" value="' + App.esc(st.qrPublicBaseUrl || '') + '" placeholder="https://username.github.io/rapor-digital-sd"></div>' +
          '<div class="field full" style="align-items:flex-end;"><button type="submit" class="btn btn-primary">Simpan Identitas Sekolah</button></div>' +
        '</form></div>' +
        '<div class="card"><div class="card-h"><h3>Unggah Logo Sekolah, Kop Rapor &amp; Tanda Tangan Kepala Sekolah</h3></div>' +
        '<div class="card-b form-grid-3">' +
          ['logo:Logo Sekolah', 'kop:Kop Rapor', 'ttd_kepsek:TTD Kepala Sekolah'].map(x => {
            const p = x.split(':');
            const curUrl = idt[p[0] + '_url'];
            return '<div style="border:1.5px dashed var(--border);border-radius:12px;padding:14px;text-align:center;">' +
              '<div class="fw-600 small" style="margin-bottom:8px;">' + p[1] + '</div>' +
              (curUrl ? '<img src="' + App.esc(curUrl) + '" style="max-height:70px;margin-bottom:8px;border-radius:6px;" alt="' + p[1] + '">' : '<div class="muted small" style="margin-bottom:8px;">Belum diunggah</div>') +
              '<input type="file" accept="image/png,image/jpeg,image/webp" class="input up-aset" data-jenis="' + p[0] + '" style="padding:6px;font-size:12px;">' +
            '</div>';
          }).join('') +
        '</div></div>';

      document.getElementById('fIdt').onsubmit = async function (e) {
        e.preventDefault();
        try {
          await API.call('identitas.save', {
            npsn: document.getElementById('iNpsn').value.trim(),
            nama_sekolah: document.getElementById('iNama').value.trim(),
            nama_kepsek: document.getElementById('iKepsek').value.trim(),
            nip_kepsek: document.getElementById('iNip').value.trim(),
            alamat: document.getElementById('iAlamat').value.trim(),
            kab_kota: document.getElementById('iKab').value.trim(),
            tagline: document.getElementById('iTag').value.trim()
          });
          const qrUrl = document.getElementById('iQrUrl').value.trim();
          if (qrUrl) await API.call('sistem.simpanRahasia', { QR_PUBLIC_BASE_URL: qrUrl });
          App.toast('Identitas sekolah berhasil diperbarui!', 'ok');
          await App.loadBoot(true);
        } catch (err) { App.toast(err.message, 'danger'); }
      };

      pane.querySelectorAll('.up-aset').forEach(inp => {
        inp.onchange = function () {
          const f = this.files && this.files[0];
          if (!f) return;
          const jenis = this.getAttribute('data-jenis');
          const reader = new FileReader();
          reader.onload = async () => {
            try {
              App.toast('Mengunggah ' + jenis + ' ke Google Drive...', 'info');
              await API.call('identitas.uploadAsset', { jenis: jenis, base64: reader.result, mimeType: f.type, fileName: f.name });
              App.toast('Aset berhasil diunggah!', 'ok');
              loadIdentitasTab(pane);
            } catch (err) { App.toast(err.message, 'danger'); }
          };
          reader.readAsDataURL(f);
        };
      });
    }).catch(err => App.toast(err.message, 'danger'));
  }

  // -------------------- TAB TAHUN AJARAN & KUNCI PERIODE --------------------
  function loadTaTab(pane) {
    API.call('ta.list', {}, { force: true }).then(rows => {
      pane.innerHTML =
        '<div class="toolbar"><div class="muted small">Kelola siklus semester, aktivasi tahun ajaran, dan penguncian periode penilaian.</div>' +
          '<button type="button" class="btn btn-primary btn-sm" id="btnAddTa">+ Tambah Tahun Ajaran</button></div>' +
        '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Tahun Ajaran</th><th>Semester</th><th>Tgl Rapor</th><th>Status</th><th>Kunci Nilai</th><th>Aksi</th></tr></thead><tbody>' +
          rows.map(t =>
            '<tr><td class="fw-700 tnum">' + App.esc(t.tahun_ajaran) + '</td><td>' + App.esc(t.semester) + '</td><td class="tnum">' + App.esc(String(t.tanggal_rapor || '-').slice(0, 10)) + '</td>' +
              '<td><span class="badge ' + (t.status_aktif === 'Aktif' ? 'badge-ok' : 'badge-muted') + '">' + App.esc(t.status_aktif) + '</span></td>' +
              '<td><span class="badge ' + (t.status_kunci_nilai === 'Terkunci' ? 'badge-danger' : 'badge-ok') + '">' + App.esc(t.status_kunci_nilai) + '</span></td>' +
              '<td class="toolbar-group">' +
                (t.status_aktif !== 'Aktif' ? '<button type="button" class="btn btn-sm btn-outline" data-act="' + App.esc(t.id_ta) + '">Aktifkan</button>' : '') +
                '<button type="button" class="btn btn-sm ' + (t.status_kunci_nilai === 'Terkunci' ? 'btn-danger-outline' : 'btn-danger') + '" data-lk="' + App.esc(t.id_ta) + '" data-st="' + App.esc(t.status_kunci_nilai) + '">' + (t.status_kunci_nilai === 'Terkunci' ? 'Buka Kunci' : 'Kunci Periode') + '</button>' +
              '</td></tr>'
          ).join('') +
        '</tbody></table></div></div>';

      document.getElementById('btnAddTa').onclick = () => {
        App.openModal('Tambah Tahun Ajaran & Semester',
          '<form id="fTa" class="form-grid">' +
            '<div class="field"><label>Tahun Ajaran *</label><input id="taTh" class="input" placeholder="2026/2027" required></div>' +
            '<div class="field"><label>Semester *</label><select id="taSm" class="select"><option>Ganjil</option><option>Genap</option></select></div>' +
            '<div class="field full"><label>Tanggal Rapor</label><input id="taTgl" type="date" class="input"></div>' +
          '</form>',
          '<button type="button" class="btn" onclick="App.closeModal()">Batal</button><button type="submit" form="fTa" class="btn btn-primary">Simpan</button>');
        document.getElementById('fTa').onsubmit = async function (e) {
          e.preventDefault();
          try {
            await API.call('ta.save', { tahun_ajaran: document.getElementById('taTh').value.trim(), semester: document.getElementById('taSm').value, tanggal_rapor: document.getElementById('taTgl').value });
            App.toast('Tahun ajaran ditambahkan.', 'ok');
            App.closeModal();
            await App.loadBoot(true);
            loadTaTab(pane);
          } catch (err) { App.toast(err.message, 'danger'); }
        };
      };

      pane.querySelectorAll('[data-act]').forEach(b => b.onclick = async () => {
        await API.call('ta.setActive', { id_ta: b.getAttribute('data-act') });
        App.toast('Tahun ajaran aktif diubah.', 'ok');
        await App.loadBoot(true);
        loadTaTab(pane);
      });

      pane.querySelectorAll('[data-lk]').forEach(b => b.onclick = async () => {
        const idTa = b.getAttribute('data-lk');
        const isLocked = b.getAttribute('data-st') === 'Terkunci';
        if (!isLocked) {
          if (!confirm('Kunci seluruh penilaian pada periode ini? Guru tidak akan dapat mengubah nilai sampai dibuka oleh Admin.')) return;
          await API.call('ta.setLock', { id_ta: idTa, status: 'Terkunci', alasan: 'Penguncian periode penilaian oleh Admin' });
          App.toast('Periode berhasil dikunci.', 'ok');
          loadTaTab(pane);
          return;
        }
        const alasan = prompt('Masukkan ALASAN WAJIB pembukaan kunci (minimal 15 karakter, dicatat di Audit Log):');
        if (!alasan || alasan.trim().length < 15) { App.toast('Alasan minimal 15 karakter wajib diisi.', 'warn'); return; }
        try {
          await API.call('ta.setLock', { id_ta: idTa, status: 'Terbuka', alasan: alasan.trim() });
          App.toast('Periode dibuka dan tercatat di Audit Log.', 'ok');
          loadTaTab(pane);
        } catch (err) { App.toast(err.message, 'danger'); }
      });
    }).catch(err => App.toast(err.message, 'danger'));
  }

  // -------------------- TAB BACKUP & PEMULIHAN --------------------
  function loadBackupTab(pane) {
    Promise.all([API.call('sistem.status', {}), API.call('sistem.backupList', {})]).then(([st, list]) => {
      pane.innerHTML =
        '<div class="alert alert-info"><div><b>Backup Terakhir:</b> ' + App.esc(st.lastBackupAt ? App.fmtDateTime(st.lastBackupAt) : 'Belum pernah') + ' • Retensi otomatis maksimal 30 salinan di folder Drive <code>Backup_Database</code>.</div>' +
          '<button type="button" class="btn btn-primary btn-sm" id="btnBakNow">Buat Backup Sekarang</button></div>' +
        '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Nama Berkas Backup</th><th>Dibuat Pada</th><th>Aksi</th></tr></thead><tbody>' +
          (list.map(b =>
            '<tr><td class="fw-600">' + App.esc(b.fileName) + '</td><td class="tnum small">' + App.esc(App.fmtDateTime(b.createdAt)) + '</td>' +
              '<td class="toolbar-group">' +
                '<a class="btn btn-sm" href="' + App.esc(b.url) + '" target="_blank" rel="noopener">Buka Drive ↗</a>' +
                '<button type="button" class="btn btn-sm btn-danger-outline" data-rst="' + App.esc(b.fileId) + '">Pulihkan (Restore)</button>' +
              '</td></tr>'
          ).join('') || '<tr><td colspan="3"><div class="empty-state">Belum ada berkas backup. Klik "Buat Backup Sekarang".</div></td></tr>') +
        '</tbody></table></div></div>';

      document.getElementById('btnBakNow').onclick = async () => {
        try {
          App.toast('Membuat salinan backup di Google Drive...', 'info');
          await API.call('sistem.backupNow', { label: 'Manual' });
          App.toast('Backup database berhasil dibuat!', 'ok');
          loadBackupTab(pane);
        } catch (err) { App.toast(err.message, 'danger'); }
      };
      pane.querySelectorAll('[data-rst]').forEach(b => b.onclick = async () => {
        const alasan = prompt('PERINGATAN: Pemulihan akan membuat Pra-Backup otomatis terlebih dahulu lalu mengembalikan data dari backup ini. Isi alasan pemulihan (min. 15 karakter):');
        if (!alasan || alasan.trim().length < 15) { App.toast('Alasan minimal 15 karakter wajib diisi.', 'warn'); return; }
        try {
          await API.call('sistem.restoreBackup', { backup_file_id: b.getAttribute('data-rst'), alasan: alasan.trim() });
          App.toast('Database berhasil dipulihkan!', 'ok');
          await App.loadBoot(true);
          loadBackupTab(pane);
        } catch (err) { App.toast(err.message, 'danger'); }
      });
    }).catch(err => App.toast(err.message, 'danger'));
  }

  // -------------------- TAB COLD ARCHIVE 5-TAHAP TERVALIDASI --------------------
  function loadColdArchiveTab(pane) {
    const taList = ((App.state.boot && App.state.boot.tahunAjaranList) || []).filter(t => t.status_aktif !== 'Aktif');
    API.call('sistem.coldArchiveList', {}, { force: true }).then(archives => {
      pane.innerHTML =
        '<div class="stepper">' +
          '<div class="step-pill active">1. Pra-Backup Wajib</div>' +
          '<div class="step-pill">2. Ekstraksi Arsip</div>' +
          '<div class="step-pill">3. Validasi Row &amp; Checksum</div>' +
          '<div class="step-pill">4. Registrasi &amp; Bersihkan</div>' +
          '<div class="step-pill">5. Siap Dipulihkan</div>' +
        '</div>' +
        '<div class="card" style="margin-bottom:16px;"><div class="card-h card-h-maroon"><h3>Wizard Cold Archive Tahun Ajaran Lama</h3></div>' +
        '<div class="card-b">' +
          (taList.length
            ? '<div class="toolbar-group" style="margin-bottom:12px;">' +
                '<select id="caTa" class="select" style="width:240px;">' + taList.map(t => '<option value="' + App.esc(t.id_ta) + '">' + App.esc(t.tahun_ajaran + ' • ' + t.semester) + '</option>').join('') + '</select>' +
                '<button type="button" class="btn btn-outline" id="btnCaPrev">Pindai Jumlah Baris</button>' +
                '<button type="button" class="btn btn-primary" id="btnCaRun">Jalankan Cold Archive Tervalidasi</button>' +
              '</div><div id="caPrevBox" class="small muted">Pilih tahun ajaran berstatus Arsip lalu pindai jumlah baris sebelum eksekusi.</div>'
            : '<div class="alert alert-info">Belum ada tahun ajaran berstatus <b>Arsip</b>. Aktifkan tahun ajaran baru terlebih dahulu sebelum memindahkan tahun lama ke Cold Archive.</div>') +
        '</div></div>' +
        '<div class="card"><div class="card-h"><h3>Registri Cold Archive Tersimpan</h3></div><div class="table-wrap"><table class="tbl"><thead><tr><th>Tahun Ajaran</th><th>Checksum SHA-256</th><th>Status</th><th>Waktu</th><th>Aksi</th></tr></thead><tbody>' +
          (archives.map(a =>
            '<tr><td class="fw-600">' + App.esc(a.tahun_ajaran) + '</td><td><code>' + App.esc(String(a.integrity_checksum).slice(0, 16)) + '…</code></td>' +
              '<td><span class="badge badge-ok">' + App.esc(a.status) + '</span></td><td class="tnum small">' + App.esc(App.fmtDateTime(a.dieksekusi_pada)) + '</td>' +
              '<td><button type="button" class="btn btn-sm btn-outline" data-rca="' + App.esc(a.id_reg) + '">Pulihkan ke Aktif</button></td></tr>'
          ).join('') || '<tr><td colspan="5"><div class="empty-state">Belum ada registri Cold Archive.</div></td></tr>') +
        '</tbody></table></div></div>';

      const prevBtn = document.getElementById('btnCaPrev');
      if (prevBtn) {
        prevBtn.onclick = async () => {
          try {
            const p = await API.call('sistem.coldArchivePreview', { id_ta: document.getElementById('caTa').value });
            document.getElementById('caPrevBox').innerHTML =
              '<div class="alert alert-info"><div>Total <b>' + p.totalRows + ' baris</b> akan dipindahkan ke Spreadsheet Arsip: ' +
                Object.keys(p.rowCounts).map(k => k + ' (' + p.rowCounts[k] + ')').join(', ') + '</div></div>';
          } catch (err) { App.toast(err.message, 'danger'); }
        };
      }
      const runBtn = document.getElementById('btnCaRun');
      if (runBtn) {
        runBtn.onclick = async () => {
          const alasan = prompt('Isi alasan Cold Archive (min. 15 karakter). Sistem otomatis melakukan Pra-Backup + Validasi Row Count & Checksum sebelum membersihkan data:');
          if (!alasan || alasan.trim().length < 15) { App.toast('Alasan minimal 15 karakter wajib diisi.', 'warn'); return; }
          try {
            App.toast('Menjalankan Pra-Backup, Ekstraksi & Validasi Checksum...', 'info');
            await API.call('sistem.coldArchiveRun', { id_ta: document.getElementById('caTa').value, alasan: alasan.trim() });
            App.toast('Cold Archive lulus validasi 100% dan berhasil diregistrasi!', 'ok');
            loadColdArchiveTab(pane);
          } catch (err) { App.toast(err.message, 'danger'); }
        };
      }
      pane.querySelectorAll('[data-rca]').forEach(b => b.onclick = async () => {
        const alasan = prompt('Isi alasan pemulihan dari Cold Archive (min. 15 karakter):');
        if (!alasan || alasan.trim().length < 15) return;
        try {
          await API.call('sistem.coldArchiveRestore', { id_reg: b.getAttribute('data-rca'), alasan: alasan.trim() });
          App.toast('Data berhasil dipulihkan dari Cold Archive!', 'ok');
          loadColdArchiveTab(pane);
        } catch (err) { App.toast(err.message, 'danger'); }
      });
    }).catch(err => App.toast(err.message, 'danger'));
  }

  // -------------------- TAB MIGRASI ANTAR-SPREADSHEET (gas-migrasi-database) --------------------
  function loadMigrasiTab(pane) {
    pane.innerHTML =
      '<div class="card"><div class="card-h card-h-maroon"><h3>Migrasi &amp; Delta-Sync Antar-Spreadsheet (Read-Only Sumber)</h3></div>' +
      '<div class="card-b">' +
        '<p class="muted small" style="margin-top:0;">Spreadsheet lama <b>tidak pernah ditulis atau dimodifikasi</b>. Menggunakan pencocokan nama header, upsert idempoten, dry-run pindai, dan pra-backup otomatis.</p>' +
        '<div class="toolbar-group" style="margin-bottom:14px;">' +
          '<input id="migSrc" class="input" placeholder="Tempel ID atau URL Spreadsheet lama (di akun Google yang sama)..." style="flex:1;min-width:260px;">' +
          '<button type="button" class="btn btn-outline" id="btnMigScan">1. Pindai (Dry-Run)</button>' +
          '<button type="button" class="btn btn-primary" id="btnMigRun" disabled>2. Eksekusi Delta-Sync</button>' +
        '</div>' +
        '<div id="migResult"></div>' +
      '</div></div>';

    document.getElementById('btnMigScan').onclick = async () => {
      try {
        App.toast('Memindai spreadsheet sumber...', 'info');
        const res = await API.call('migrasi.pindai', { source_id_or_url: document.getElementById('migSrc').value.trim() }, { force: true });
        document.getElementById('btnMigRun').disabled = false;
        document.getElementById('migResult').innerHTML =
          '<div class="alert alert-ok">Sumber terbaca (Read-Only): <b>' + App.esc(res.sourceName) + '</b></div>' +
          '<div class="table-wrap"><table class="tbl"><thead><tr><th>Sheet</th><th>Sumber</th><th>Tambah</th><th>Perbarui</th><th>Lewati</th><th>Status</th></tr></thead><tbody>' +
            res.summary.map(r => '<tr><td class="fw-600">' + App.esc(r.sheet) + '</td><td class="tnum">' + r.sourceRows + '</td><td class="tnum fw-700" style="color:var(--ok);">+' + r.inserted + '</td><td class="tnum">' + r.updated + '</td><td class="tnum muted">' + r.skipped + '</td><td><span class="badge ' + (r.status === 'SIAP' ? 'badge-ok' : 'badge-muted') + '">' + App.esc(r.status) + '</span></td></tr>').join('') +
          '</tbody></table></div>';
      } catch (err) { App.toast(err.message, 'danger'); }
    };

    document.getElementById('btnMigRun').onclick = async () => {
      if (!confirm('Jalankan migrasi / delta-sync sekarang? Backup otomatis akan dibuat terlebih dahulu.')) return;
      try {
        App.toast('Menjalankan backup & sinkronisasi idempoten...', 'info');
        const res = await API.call('migrasi.eksekusi', { source_id_or_url: document.getElementById('migSrc').value.trim() });
        App.toast('Migrasi selesai! Backup ID: ' + res.backupId, 'ok');
        await App.loadBoot(true);
      } catch (err) { App.toast(err.message, 'danger'); }
    };
  }

  // ============================================================
  // HALAMAN 10: AUDIT LOG VIEWER (APPEND-ONLY)
  // ============================================================
  function renderAuditLog(el) {
    el.innerHTML =
      '<div class="toolbar">' +
        '<div class="toolbar-group">' +
          '<input id="qAud" class="input" placeholder="Cari pengguna / aksi / target / alasan..." style="width:280px;">' +
          '<button type="button" class="btn btn-primary btn-sm" id="btnRefAud">Cari / Muat Ulang</button>' +
        '</div>' +
        '<button type="button" class="btn btn-outline btn-sm" id="btnExpAud">Export CSV Audit</button>' +
      '</div><div id="audPane"><div class="skel" style="height:260px;"></div></div>';

    let curLogs = [];
    function load() {
      const q = document.getElementById('qAud').value.trim();
      API.call('audit.list', { q: q, limit: 150 }, { force: true }).then(rows => {
        curLogs = rows;
        document.getElementById('audPane').innerHTML =
          '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr>' +
            '<th>Waktu</th><th>Pengguna &amp; Peran</th><th>Aksi</th><th>Entitas / Target</th><th>Alasan</th><th>Detail</th>' +
          '</tr></thead><tbody>' +
            (rows.map((l, i) =>
              '<tr><td class="tnum small">' + App.esc(App.fmtDateTime(l.timestamp)) + '</td>' +
                '<td><div class="fw-600">' + App.esc(l.nama_user) + '</div><div class="small muted">' + App.esc(l.peran) + '</div></td>' +
                '<td><span class="badge ' + (/DITOLAK|GAGAL|LOCKOUT|BUKA_KUNCI|HAPUS/.test(l.kategori_aksi) ? 'badge-danger' : 'badge-maroon') + '">' + App.esc(l.kategori_aksi) + '</span></td>' +
                '<td class="small"><b>' + App.esc(l.entitas) + '</b><div class="muted">' + App.esc(l.target_id) + '</div></td>' +
                '<td class="small">' + App.esc(l.alasan_wajib || '-') + '</td>' +
                '<td><button type="button" class="btn btn-sm" data-ad="' + i + '">Diff</button></td></tr>'
            ).join('') || '<tr><td colspan="6"><div class="empty-state">Tidak ada catatan audit ditemukan.</div></td></tr>') +
          '</tbody></table></div></div>';

        document.querySelectorAll('[data-ad]').forEach(b => b.onclick = () => {
          const l = curLogs[Number(b.getAttribute('data-ad'))];
          App.openDrawer('Detail Audit — ' + l.kategori_aksi,
            '<div class="small muted" style="margin-bottom:10px;">' + App.esc(l.timestamp) + ' • ' + App.esc(l.nama_user) + ' (' + App.esc(l.peran) + ')</div>' +
            (l.alasan_wajib ? '<div class="alert alert-warn"><b>Alasan:</b> ' + App.esc(l.alasan_wajib) + '</div>' : '') +
            '<h4>Sebelum</h4><pre style="background:var(--surface-2);padding:10px;border-radius:8px;overflow:auto;font-size:12px;">' + App.esc(l.ringkasan_sebelum || '-') + '</pre>' +
            '<h4>Sesudah</h4><pre style="background:var(--surface-2);padding:10px;border-radius:8px;overflow:auto;font-size:12px;">' + App.esc(l.ringkasan_sesudah || '-') + '</pre>');
        });
      }).catch(err => App.toast(err.message, 'danger'));
    }
    document.getElementById('btnRefAud').onclick = load;
    document.getElementById('btnExpAud').onclick = () => API.exportCSV('Audit_Log_RaporSD.csv',
      ['timestamp', 'nama_user', 'peran', 'kategori_aksi', 'entitas', 'target_id', 'alasan_wajib', 'status_eksekusi'],
      curLogs.map(l => [l.timestamp, l.nama_user, l.peran, l.kategori_aksi, l.entitas, l.target_id, l.alasan_wajib, l.status_eksekusi]));
    load();
  }

  window.ViewsSistem = { renderPengaturan, renderAuditLog };
})();
