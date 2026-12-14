/**
 * views_master.js — Administrasi Master Data (Siswa, Guru & Akun RBAC, Rombel, Riwayat_Rombel,
 * Penugasan Guru, Import/Export CSV dry-run, Mutasi/Naik Kelas massal) + Kurikulum, Bank CP/TP & Konfigurasi Penilaian.
 */
(function () {
  'use strict';

  let masterTab = 'siswa';
  let kurTab = 'mapel';

  function renderMaster(el) {
    el.innerHTML =
      '<div class="tabs">' +
        ['siswa:Data Siswa', 'guru:Guru & Akun (RBAC)', 'rombel:Rombongan Belajar', 'riwayat:Riwayat Penempatan', 'penugasan:Penugasan Guru'].map(t => {
          const p = t.split(':');
          return '<button type="button" class="tab-btn ' + (masterTab === p[0] ? 'active' : '') + '" data-mt="' + p[0] + '">' + p[1] + '</button>';
        }).join('') +
      '</div><div id="masterPane"><div class="skel" style="height:240px;"></div></div>';

    el.querySelectorAll('[data-mt]').forEach(b => {
      b.onclick = () => { masterTab = b.getAttribute('data-mt'); renderMaster(el); };
    });

    const pane = document.getElementById('masterPane');
    if (masterTab === 'siswa') loadSiswaTab(pane);
    else if (masterTab === 'guru') loadGuruTab(pane);
    else if (masterTab === 'rombel') loadRombelTab(pane);
    else if (masterTab === 'riwayat') loadRiwayatTab(pane);
    else loadPenugasanTab(pane);
  }

  // -------------------- TAB SISWA --------------------
  function loadSiswaTab(pane) {
    const idTa = App.state.activeTaId;
    const rombels = (App.state.boot && App.state.boot.rombelList) || [];
    API.swr('siswa.list', { id_ta: idTa }, function (rows) {
      pane.innerHTML =
        '<div class="toolbar">' +
          '<div class="toolbar-group">' +
            '<input id="qSiswa" class="input" placeholder="Cari nama / NIS / NISN..." style="width:240px;">' +
            '<select id="fKelasSiswa" class="select" style="width:160px;"><option value="">Semua Rombel</option>' +
              rombels.map(k => '<option value="' + App.esc(k.id_kelas) + '">Kelas ' + App.esc(k.nama_rombel) + '</option>').join('') +
            '</select>' +
          '</div>' +
          '<div class="toolbar-group">' +
            '<button type="button" class="btn btn-outline btn-sm" id="btnMutasiMassal">Naik Kelas / Mutasi</button>' +
            '<button type="button" class="btn btn-outline btn-sm" id="btnImportSiswa">Import CSV</button>' +
            '<button type="button" class="btn btn-sm" id="btnExportSiswa">Export Excel</button>' +
            '<button type="button" class="btn btn-primary btn-sm" id="btnAddSiswa">+ Tambah Siswa</button>' +
          '</div>' +
        '</div>' +
        '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr>' +
          '<th>NIS / NISN</th><th>Nama Peserta Didik</th><th>L/P</th><th>Rombel</th><th>Status</th><th>Aksi</th>' +
        '</tr></thead><tbody id="tbSiswa"></tbody></table></div></div>';

      function paint() {
        const q = (document.getElementById('qSiswa').value || '').toLowerCase();
        const fk = document.getElementById('fKelasSiswa').value;
        const list = rows.filter(r =>
          (!fk || r.id_kelas === fk) &&
          (!q || r.nama_lengkap.toLowerCase().indexOf(q) > -1 || r.nis.indexOf(q) > -1 || r.nisn.indexOf(q) > -1)
        );
        const tb = document.getElementById('tbSiswa');
        if (!list.length) {
          tb.innerHTML = '<tr><td colspan="6"><div class="empty-state"><h3>Belum ada data siswa</h3><div class="small">Tambahkan siswa satu per satu atau impor massal lewat CSV.</div></div></td></tr>';
          return;
        }
        tb.innerHTML = list.map(s =>
          '<tr>' +
            '<td class="tnum"><div class="fw-600">' + App.esc(s.nis) + '</div><div class="small muted">' + App.esc(s.nisn || '-') + '</div></td>' +
            '<td class="fw-600">' + App.esc(s.nama_lengkap) + '</td>' +
            '<td>' + App.esc(s.jenis_kelamin) + '</td>' +
            '<td><span class="badge badge-maroon">' + App.esc(s.nama_rombel) + '</span></td>' +
            '<td><span class="badge ' + (s.status_global === 'Aktif' ? 'badge-ok' : s.status_global === 'Lulus' ? 'badge-gold' : 'badge-warn') + '">' + App.esc(s.status_global) + '</span></td>' +
            '<td><button type="button" class="btn btn-sm" data-edit-sis="' + App.esc(s.id_siswa) + '">Edit</button></td>' +
          '</tr>'
        ).join('');
        tb.querySelectorAll('[data-edit-sis]').forEach(b => {
          b.onclick = () => openSiswaModal(rows.find(x => x.id_siswa === b.getAttribute('data-edit-sis')), rombels, () => loadSiswaTab(pane));
        });
      }
      document.getElementById('qSiswa').oninput = paint;
      document.getElementById('fKelasSiswa').onchange = paint;
      document.getElementById('btnAddSiswa').onclick = () => openSiswaModal(null, rombels, () => loadSiswaTab(pane));
      document.getElementById('btnImportSiswa').onclick = () => openImportCsvModal('siswa', () => loadSiswaTab(pane));
      document.getElementById('btnMutasiMassal').onclick = () => openMutasiModal(rows, rombels, () => loadSiswaTab(pane));
      document.getElementById('btnExportSiswa').onclick = () => API.exportExcelHtml('Data_Siswa_RaporSD.xls', 'Data Peserta Didik',
        ['NIS', 'NISN', 'Nama Lengkap', 'L/P', 'Rombel', 'Status'],
        rows.map(s => [s.nis, s.nisn, s.nama_lengkap, s.jenis_kelamin, s.nama_rombel, s.status_global]));
      paint();
    }).catch(err => App.toast(err.message, 'danger'));
  }

  function openSiswaModal(sis, rombels, onSaved) {
    const s = sis || {};
    App.openModal(sis ? 'Edit Data Siswa' : 'Tambah Siswa Baru',
      '<form id="fSiswa" class="form-grid">' +
        '<div class="field"><label>NIS *</label><input id="sNis" class="input" value="' + App.esc(s.nis || '') + '" required></div>' +
        '<div class="field"><label>NISN</label><input id="sNisn" class="input" value="' + App.esc(s.nisn || '') + '"></div>' +
        '<div class="field full"><label>Nama Lengkap *</label><input id="sNama" class="input" value="' + App.esc(s.nama_lengkap || '') + '" required></div>' +
        '<div class="field"><label>Jenis Kelamin</label><select id="sJk" class="select"><option value="L" ' + (s.jenis_kelamin !== 'P' ? 'selected' : '') + '>Laki-laki</option><option value="P" ' + (s.jenis_kelamin === 'P' ? 'selected' : '') + '>Perempuan</option></select></div>' +
        '<div class="field"><label>Rombel (Tahun Ajaran Aktif)</label><select id="sKelas" class="select"><option value="">-- Pilih Rombel --</option>' +
          rombels.map(k => '<option value="' + App.esc(k.id_kelas) + '" ' + (s.id_kelas === k.id_kelas ? 'selected' : '') + '>Kelas ' + App.esc(k.nama_rombel) + '</option>').join('') +
        '</select></div>' +
        '<div class="field"><label>Tempat Lahir</label><input id="sTmp" class="input" value="' + App.esc(s.tempat_lahir || '') + '"></div>' +
        '<div class="field"><label>Tanggal Lahir</label><input id="sTgl" type="date" class="input" value="' + App.esc(s.tanggal_lahir || '') + '"></div>' +
        '<div class="field"><label>Agama</label><input id="sAgama" class="input" value="' + App.esc(s.agama || 'Islam') + '"></div>' +
        '<div class="field"><label>Status Global</label><select id="sStat" class="select">' +
          ['Aktif', 'Pindah', 'Lulus'].map(st => '<option ' + (s.status_global === st ? 'selected' : '') + '>' + st + '</option>').join('') +
        '</select></div>' +
        '<div class="field"><label>Nama Ayah</label><input id="sAyah" class="input" value="' + App.esc(s.nama_ayah || '') + '"></div>' +
        '<div class="field"><label>Nama Ibu</label><input id="sIbu" class="input" value="' + App.esc(s.nama_ibu || '') + '"></div>' +
        '<div class="field full"><label>Alamat</label><input id="sAlamat" class="input" value="' + App.esc(s.alamat || '') + '"></div>' +
      '</form>',
      '<button type="button" class="btn" onclick="App.closeModal()">Batal</button>' +
      '<button type="submit" form="fSiswa" class="btn btn-primary">Simpan Siswa</button>');

    document.getElementById('fSiswa').onsubmit = async function (e) {
      e.preventDefault();
      try {
        await API.call('siswa.save', {
          id_siswa: s.id_siswa || '',
          id_ta: App.state.activeTaId,
          id_kelas: document.getElementById('sKelas').value,
          nis: document.getElementById('sNis').value.trim(),
          nisn: document.getElementById('sNisn').value.trim(),
          nama_lengkap: document.getElementById('sNama').value.trim(),
          jenis_kelamin: document.getElementById('sJk').value,
          tempat_lahir: document.getElementById('sTmp').value.trim(),
          tanggal_lahir: document.getElementById('sTgl').value,
          agama: document.getElementById('sAgama').value.trim(),
          status_global: document.getElementById('sStat').value,
          nama_ayah: document.getElementById('sAyah').value.trim(),
          nama_ibu: document.getElementById('sIbu').value.trim(),
          alamat: document.getElementById('sAlamat').value.trim()
        });
        App.toast('Data siswa berhasil disimpan.', 'ok');
        App.closeModal();
        await App.loadBoot(true);
        if (onSaved) onSaved();
      } catch (err) { App.toast(err.message, 'danger'); }
    };
  }

  function openMutasiModal(rows, rombels, onDone) {
    const taList = (App.state.boot && App.state.boot.tahunAjaranList) || [];
    App.openModal('Proses Massal: Naik Kelas, Tinggal Kelas, Mutasi & Kelulusan',
      '<p class="muted small" style="margin-top:0;">Riwayat kelas sebelumnya tetap tersimpan utuh di tabel <b>Riwayat_Rombel</b>.</p>' +
      '<form id="fMutasi" class="form-grid">' +
        '<div class="field"><label>Jenis Proses *</label><select id="mAksi" class="select">' +
          '<option value="Naik Kelas">Naik Kelas</option><option value="Tinggal Kelas">Tinggal Kelas</option><option value="Lulus">Lulus (Kelas 6)</option><option value="Pindah Keluar">Pindah Keluar</option>' +
        '</select></div>' +
        '<div class="field"><label>Tahun Ajaran Tujuan</label><select id="mTa" class="select">' +
          taList.map(t => '<option value="' + App.esc(t.id_ta) + '">' + App.esc(t.tahun_ajaran + ' • ' + t.semester) + '</option>').join('') +
        '</select></div>' +
        '<div class="field"><label>Rombel Tujuan (jika Naik/Tinggal)</label><select id="mKls" class="select"><option value="">-- Kosongkan jika Lulus/Pindah --</option>' +
          rombels.map(k => '<option value="' + App.esc(k.id_kelas) + '">Kelas ' + App.esc(k.nama_rombel) + '</option>').join('') +
        '</select></div>' +
        '<div class="field"><label>Keterangan</label><input id="mKet" class="input" placeholder="mis. Keputusan Rapat Kenaikan Kelas"></div>' +
        '<div class="field full"><label>Pilih Siswa (' + rows.length + ' tersedia)</label>' +
          '<div style="max-height:200px;overflow:auto;border:1px solid var(--border);border-radius:8px;padding:10px;display:grid;gap:6px;">' +
            rows.map(s => '<label style="display:flex;gap:8px;align-items:center;"><input type="checkbox" class="chk-mut" value="' + App.esc(s.id_siswa) + '"> <b>' + App.esc(s.nama_lengkap) + '</b> <span class="muted small">(' + App.esc(s.nama_rombel) + ')</span></label>').join('') +
          '</div></div>' +
      '</form>',
      '<button type="button" class="btn" onclick="App.closeModal()">Batal</button>' +
      '<button type="submit" form="fMutasi" class="btn btn-primary">Eksekusi Proses</button>');

    document.getElementById('fMutasi').onsubmit = async function (e) {
      e.preventDefault();
      const ids = Array.from(document.querySelectorAll('.chk-mut:checked')).map(c => c.value);
      if (!ids.length) { App.toast('Pilih minimal satu siswa.', 'warn'); return; }
      try {
        const res = await API.call('siswa.mutasiBatch', {
          siswa_ids: ids,
          status_penempatan: document.getElementById('mAksi').value,
          target_id_ta: document.getElementById('mTa').value,
          target_id_kelas: document.getElementById('mKls').value,
          keterangan: document.getElementById('mKet').value.trim()
        });
        App.toast(res.processed + ' siswa berhasil diproses (' + res.status + ').', 'ok');
        App.closeModal();
        if (onDone) onDone();
      } catch (err) { App.toast(err.message, 'danger'); }
    };
  }

  // -------------------- TAB GURU & AKUN RBAC --------------------
  function loadGuruTab(pane) {
    API.swr('guru.list', {}, function (rows) {
      pane.innerHTML =
        '<div class="toolbar">' +
          '<input id="qGuru" class="input" placeholder="Cari nama / NIP / username..." style="width:260px;">' +
          '<div class="toolbar-group">' +
            '<button type="button" class="btn btn-outline btn-sm" id="btnImportGuru">Import CSV</button>' +
            '<button type="button" class="btn btn-sm" id="btnExportGuru">Export Excel</button>' +
            '<button type="button" class="btn btn-primary btn-sm" id="btnAddGuru">+ Tambah Guru / Akun</button>' +
          '</div>' +
        '</div>' +
        '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr>' +
          '<th>NIP / NUPTK</th><th>Nama Lengkap</th><th>Username</th><th>Peran (RBAC)</th><th>Status</th><th>Aksi</th>' +
        '</tr></thead><tbody id="tbGuru"></tbody></table></div></div>';

      function paint() {
        const q = (document.getElementById('qGuru').value || '').toLowerCase();
        const list = rows.filter(g => !q || g.nama_tampil.toLowerCase().indexOf(q) > -1 || g.username.toLowerCase().indexOf(q) > -1);
        document.getElementById('tbGuru').innerHTML = list.map(g =>
          '<tr><td class="tnum small">' + App.esc(g.nip_nuptk || '-') + '</td>' +
            '<td class="fw-600">' + App.esc(g.nama_tampil) + '</td>' +
            '<td><code>' + App.esc(g.username) + '</code></td>' +
            '<td><span class="badge ' + (g.peran === App.ROLES.ADMIN ? 'badge-maroon' : g.peran === App.ROLES.GURU_KELAS ? 'badge-gold' : 'badge-info') + '">' + App.esc(g.peran) + '</span></td>' +
            '<td><span class="badge ' + (g.status_aktif ? 'badge-ok' : 'badge-danger') + '">' + (g.status_aktif ? 'Aktif' : 'Nonaktif') + '</span></td>' +
            '<td class="toolbar-group">' +
              '<button type="button" class="btn btn-sm" data-eg="' + App.esc(g.id_guru) + '">Edit</button>' +
              '<button type="button" class="btn btn-sm btn-outline" data-rp="' + App.esc(g.id_guru) + '">Reset Sandi</button>' +
            '</td></tr>'
        ).join('') || '<tr><td colspan="6"><div class="empty-state">Belum ada akun guru terdaftar.</div></td></tr>';

        pane.querySelectorAll('[data-eg]').forEach(b => b.onclick = () => openGuruModal(rows.find(x => x.id_guru === b.getAttribute('data-eg')), () => loadGuruTab(pane)));
        pane.querySelectorAll('[data-rp]').forEach(b => b.onclick = async () => {
          if (!confirm('Reset kata sandi akun ini dan cabut sesi aktifnya?')) return;
          try {
            const r = await API.call('guru.resetPassword', { id_guru: b.getAttribute('data-rp') });
            App.openModal('Sandi Sementara Baru (Catat Sekali)',
              '<p>Berikan sandi sementara berikut kepada <b>' + App.esc(r.username) + '</b>:</p>' +
              '<div class="alert alert-ok"><code style="font-size:18px;font-weight:800;">' + App.esc(r.temporaryPassword) + '</code></div>' +
              '<p class="small muted">Sandi disimpan dalam bentuk PBKDF2-HMAC-SHA256 + salt unik dan tidak dapat dilihat kembali.</p>',
              '<button type="button" class="btn btn-primary" onclick="App.closeModal()">Selesai</button>');
          } catch (err) { App.toast(err.message, 'danger'); }
        });
      }
      document.getElementById('qGuru').oninput = paint;
      document.getElementById('btnAddGuru').onclick = () => openGuruModal(null, () => loadGuruTab(pane));
      document.getElementById('btnImportGuru').onclick = () => openImportCsvModal('guru', () => loadGuruTab(pane));
      document.getElementById('btnExportGuru').onclick = () => API.exportExcelHtml('Data_Guru_RaporSD.xls', 'Data Guru & Akun',
        ['NIP/NUPTK', 'Nama', 'Username', 'Email', 'Peran', 'Status'],
        rows.map(g => [g.nip_nuptk, g.nama_tampil, g.username, g.email, g.peran, g.status_aktif ? 'Aktif' : 'Nonaktif']));
      paint();
    }).catch(err => App.toast(err.message, 'danger'));
  }

  function openGuruModal(guru, onSaved) {
    const g = guru || {};
    App.openModal(guru ? 'Edit Akun Guru' : 'Tambah Akun Guru (3 Peran RBAC)',
      '<form id="fGuru" class="form-grid">' +
        '<div class="field"><label>NIP / NUPTK</label><input id="gNip" class="input" value="' + App.esc(g.nip_nuptk || '') + '"></div>' +
        '<div class="field"><label>Peran Sistem *</label><select id="gPeran" class="select">' +
          [App.ROLES.ADMIN, App.ROLES.GURU_KELAS, App.ROLES.GURU_MAPEL].map(r => '<option ' + (g.peran === r ? 'selected' : '') + '>' + r + '</option>').join('') +
        '</select></div>' +
        '<div class="field full"><label>Nama Lengkap (tanpa gelar) *</label><input id="gNama" class="input" value="' + App.esc(g.nama_lengkap || '') + '" required></div>' +
        '<div class="field"><label>Gelar Depan</label><input id="gGd" class="input" value="' + App.esc(g.gelar_depan || '') + '" placeholder="mis. Drs."></div>' +
        '<div class="field"><label>Gelar Belakang</label><input id="gGb" class="input" value="' + App.esc(g.gelar_belakang || '') + '" placeholder="mis. S.Pd."></div>' +
        '<div class="field"><label>Username *</label><input id="gUname" class="input" value="' + App.esc(g.username || '') + '" required></div>' +
        '<div class="field"><label>Email</label><input id="gEmail" type="email" class="input" value="' + App.esc(g.email || '') + '"></div>' +
        '<div class="field"><label>' + (guru ? 'Kata Sandi Baru (kosongkan jika tidak ubah)' : 'Kata Sandi Awal (kosongkan = acak otomatis)') + '</label><input id="gPass" type="password" class="input" minlength="8"></div>' +
        '<div class="field"><label>Status Akun</label><select id="gAktif" class="select"><option value="true" ' + (g.status_aktif !== false ? 'selected' : '') + '>Aktif</option><option value="false" ' + (g.status_aktif === false ? 'selected' : '') + '>Nonaktif</option></select></div>' +
      '</form>',
      '<button type="button" class="btn" onclick="App.closeModal()">Batal</button>' +
      '<button type="submit" form="fGuru" class="btn btn-primary">Simpan Akun</button>');

    document.getElementById('fGuru').onsubmit = async function (e) {
      e.preventDefault();
      try {
        const res = await API.call('guru.save', {
          id_guru: g.id_guru || '',
          nip_nuptk: document.getElementById('gNip').value.trim(),
          nama_lengkap: document.getElementById('gNama').value.trim(),
          gelar_depan: document.getElementById('gGd').value.trim(),
          gelar_belakang: document.getElementById('gGb').value.trim(),
          username: document.getElementById('gUname').value.trim(),
          email: document.getElementById('gEmail').value.trim(),
          peran: document.getElementById('gPeran').value,
          password: document.getElementById('gPass').value,
          status_aktif: document.getElementById('gAktif').value === 'true'
        });
        App.closeModal();
        if (res.generated_password_once) {
          App.openModal('Akun Berhasil Dibuat — Catat Sandi Awal',
            '<p>Username: <b>' + App.esc(res.username) + '</b><br>Sandi Awal: <code style="font-size:17px;font-weight:800;">' + App.esc(res.generated_password_once) + '</code></p>',
            '<button type="button" class="btn btn-primary" onclick="App.closeModal()">Sudah Dicatat</button>');
        } else {
          App.toast('Data guru berhasil disimpan.', 'ok');
        }
        if (onSaved) onSaved();
      } catch (err) { App.toast(err.message, 'danger'); }
    };
  }

  // -------------------- IMPORT CSV DRY-RUN MODAL --------------------
  function openImportCsvModal(jenis, onDone) {
    let parsedRows = [];
    App.openModal('Import Massal CSV (' + (jenis === 'siswa' ? 'Siswa' : 'Guru') + ') — Mode Pindai Dry-Run',
      '<div class="field"><label>Pilih Berkas CSV (UTF-8, dipisah koma atau titik koma)</label><input type="file" id="csvFile" accept=".csv,text/csv" class="input" style="padding:7px;"></div>' +
      '<div id="dryRunResult" style="margin-top:14px;"></div>',
      '<button type="button" class="btn" onclick="App.closeModal()">Tutup</button>' +
      '<button type="button" class="btn btn-outline" id="btnPindaiCsv" disabled>1. Pindai (Dry-Run)</button>' +
      '<button type="button" class="btn btn-primary" id="btnCommitCsv" disabled>2. Simpan Data Valid</button>', true);

    document.getElementById('csvFile').onchange = function () {
      const f = this.files && this.files[0];
      if (!f) return;
      const reader = new FileReader();
      reader.onload = function () {
        parsedRows = API.parseCSV(reader.result);
        document.getElementById('btnPindaiCsv').disabled = !parsedRows.length;
        document.getElementById('dryRunResult').innerHTML = '<div class="alert alert-info">Terbaca <b>' + parsedRows.length + '</b> baris dari berkas. Klik <b>Pindai (Dry-Run)</b> untuk validasi duplikasi sebelum menyimpan.</div>';
      };
      reader.readAsText(f, 'UTF-8');
    };

    document.getElementById('btnPindaiCsv').onclick = async function () {
      try {
        const res = await API.call(jenis === 'siswa' ? 'siswa.import' : 'guru.import', {
          rows: parsedRows, dryRun: true, id_ta: App.state.activeTaId
        });
        document.getElementById('btnCommitCsv').disabled = res.validCount === 0;
        document.getElementById('dryRunResult').innerHTML =
          '<div class="toolbar-group" style="margin-bottom:10px;">' +
            '<span class="badge badge-ok">Valid: ' + res.validCount + '</span>' +
            '<span class="badge badge-warn">Duplikat (dilewati): ' + res.duplicateCount + '</span>' +
            '<span class="badge badge-danger">Error: ' + res.errorCount + '</span>' +
          '</div>' +
          (res.errors.length ? '<div class="alert alert-danger"><div>' + res.errors.slice(0, 5).map(e => 'Baris ' + e.baris + ': ' + App.esc(e.pesan)).join('<br>') + '</div></div>' : '');
      } catch (err) { App.toast(err.message, 'danger'); }
    };

    document.getElementById('btnCommitCsv').onclick = async function () {
      try {
        const res = await API.call(jenis === 'siswa' ? 'siswa.import' : 'guru.import', {
          rows: parsedRows, dryRun: false, id_ta: App.state.activeTaId
        });
        App.toast(res.validCount + ' baris berhasil diimpor!', 'ok');
        App.closeModal();
        if (onDone) onDone();
      } catch (err) { App.toast(err.message, 'danger'); }
    };
  }

  // -------------------- TAB ROMBEL, RIWAYAT & PENUGASAN --------------------
  function loadRombelTab(pane) {
    Promise.all([
      API.call('rombel.list', { id_ta: App.state.activeTaId }, { force: true }),
      API.call('guru.list', {})
    ]).then(([rombels, gurus]) => {
      pane.innerHTML =
        '<div class="toolbar"><div class="muted small">Daftar rombongan belajar Kelas 1–6 pada Tahun Ajaran terpilih.</div>' +
          '<button type="button" class="btn btn-primary btn-sm" id="btnAddRombel">+ Tambah Rombel</button></div>' +
        '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr>' +
          '<th>Rombel</th><th>Tingkat / Fase</th><th>Wali Kelas</th><th>Jumlah Siswa</th><th>Status Kunci</th><th>Aksi</th>' +
        '</tr></thead><tbody>' +
          (rombels.map(k =>
            '<tr><td class="fw-700">' + App.esc(k.nama_rombel) + '</td>' +
              '<td>Kelas ' + k.tingkat + ' <span class="badge badge-info">Fase ' + App.esc(k.fase) + '</span></td>' +
              '<td>' + App.esc(k.nama_wali_kelas) + '</td>' +
              '<td class="tnum fw-600">' + k.jumlah_siswa + '</td>' +
              '<td><span class="badge ' + (k.status_kunci_kelas === 'Terkunci' ? 'badge-danger' : 'badge-ok') + '">' + App.esc(k.status_kunci_kelas) + '</span></td>' +
              '<td><button type="button" class="btn btn-sm" data-ek="' + App.esc(k.id_kelas) + '">Edit</button></td></tr>'
          ).join('') || '<tr><td colspan="6"><div class="empty-state">Belum ada rombongan belajar pada semester ini.</div></td></tr>') +
        '</tbody></table></div></div>';

      document.getElementById('btnAddRombel').onclick = () => openRombelModal(null, gurus, () => loadRombelTab(pane));
      pane.querySelectorAll('[data-ek]').forEach(b => b.onclick = () => openRombelModal(rombels.find(x => x.id_kelas === b.getAttribute('data-ek')), gurus, () => loadRombelTab(pane)));
    }).catch(err => App.toast(err.message, 'danger'));
  }

  function openRombelModal(k, gurus, onSaved) {
    const r = k || {};
    App.openModal(k ? 'Edit Rombongan Belajar' : 'Tambah Rombongan Belajar',
      '<form id="fRombel" class="form-grid">' +
        '<div class="field"><label>Tingkat Kelas (1–6) *</label><select id="rTgk" class="select">' +
          [1, 2, 3, 4, 5, 6].map(t => '<option value="' + t + '" ' + (Number(r.tingkat) === t ? 'selected' : '') + '>Kelas ' + t + ' (Fase ' + (t <= 2 ? 'A' : t <= 4 ? 'B' : 'C') + ')</option>').join('') +
        '</select></div>' +
        '<div class="field"><label>Nama Rombel *</label><input id="rNama" class="input" value="' + App.esc(r.nama_rombel || '') + '" placeholder="mis. 1A, 4B, 6A" required></div>' +
        '<div class="field full"><label>Guru Kelas (Wali Kelas)</label><select id="rWali" class="select"><option value="">-- Pilih Wali Kelas --</option>' +
          gurus.map(g => '<option value="' + App.esc(g.id_guru) + '" ' + (r.id_wali_kelas === g.id_guru ? 'selected' : '') + '>' + App.esc(g.nama_tampil) + ' (' + App.esc(g.peran) + ')</option>').join('') +
        '</select></div>' +
      '</form>',
      '<button type="button" class="btn" onclick="App.closeModal()">Batal</button>' +
      '<button type="submit" form="fRombel" class="btn btn-primary">Simpan Rombel</button>');

    document.getElementById('fRombel').onsubmit = async function (e) {
      e.preventDefault();
      try {
        await API.call('rombel.save', {
          id_kelas: r.id_kelas || '',
          id_ta: App.state.activeTaId,
          tingkat: Number(document.getElementById('rTgk').value),
          nama_rombel: document.getElementById('rNama').value.trim(),
          id_wali_kelas: document.getElementById('rWali').value
        });
        App.toast('Rombongan belajar tersimpan.', 'ok');
        App.closeModal();
        await App.loadBoot(true);
        if (onSaved) onSaved();
      } catch (err) { App.toast(err.message, 'danger'); }
    };
  }

  function loadRiwayatTab(pane) {
    API.swr('siswa.riwayat', { id_ta: '' }, function (rows) {
      pane.innerHTML =
        '<div class="card"><div class="card-h"><h3>Riwayat Penempatan Rombel Lintas Tahun Ajaran</h3><span class="badge badge-maroon tnum">' + rows.length + ' catatan</span></div>' +
        '<div class="table-wrap"><table class="tbl"><thead><tr><th>Tanggal</th><th>Siswa (NIS)</th><th>Tahun Ajaran</th><th>Rombel</th><th>Status</th><th>Keterangan</th></tr></thead><tbody>' +
          (rows.slice(0, 120).map(r =>
            '<tr><td class="tnum small">' + App.esc(r.tanggal_efektif) + '</td><td class="fw-600">' + App.esc(r.nama_siswa) + ' <span class="muted small">(' + App.esc(r.nis) + ')</span></td>' +
              '<td>' + App.esc(r.tahun_ajaran) + '</td><td><span class="badge badge-maroon">' + App.esc(r.nama_rombel) + '</span></td>' +
              '<td><span class="badge badge-info">' + App.esc(r.status_penempatan) + '</span></td><td class="small muted">' + App.esc(r.keterangan) + '</td></tr>'
          ).join('') || '<tr><td colspan="6"><div class="empty-state">Belum ada riwayat penempatan.</div></td></tr>') +
        '</tbody></table></div></div>';
    }).catch(err => App.toast(err.message, 'danger'));
  }

  function loadPenugasanTab(pane) {
    Promise.all([
      API.call('penugasan.list', { id_ta: App.state.activeTaId }, { force: true }),
      API.call('guru.list', {}),
      API.call('rombel.list', { id_ta: App.state.activeTaId }),
      API.call('mapel.list', {})
    ]).then(([list, gurus, rombels, mapels]) => {
      pane.innerHTML =
        '<div class="toolbar"><div class="muted small">Mendukung penugasan ganda (Guru Kelas sekaligus Guru Mapel) dalam 3 peran resmi.</div>' +
          '<button type="button" class="btn btn-primary btn-sm" id="btnAddTgs">+ Tambah Penugasan</button></div>' +
        '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Guru</th><th>Rombel</th><th>Mata Pelajaran</th><th>Jenis</th><th>Aksi</th></tr></thead><tbody>' +
          (list.map(p =>
            '<tr><td class="fw-600">' + App.esc(p.nama_guru) + '</td><td><span class="badge badge-maroon">' + App.esc(p.nama_rombel) + '</span></td>' +
              '<td>' + App.esc(p.nama_mapel) + '</td><td><span class="badge badge-gold">' + App.esc(p.jenis_penugasan) + '</span></td>' +
              '<td><button type="button" class="btn btn-sm btn-danger-outline" data-dt="' + App.esc(p.id_penugasan) + '">Hapus</button></td></tr>'
          ).join('') || '<tr><td colspan="5"><div class="empty-state">Belum ada penugasan mapel terdaftar.</div></td></tr>') +
        '</tbody></table></div></div>';

      document.getElementById('btnAddTgs').onclick = () => {
        App.openModal('Tambah Penugasan Guru',
          '<form id="fTgs" class="form-grid">' +
            '<div class="field full"><label>Guru *</label><select id="tGuru" class="select">' + gurus.map(g => '<option value="' + App.esc(g.id_guru) + '">' + App.esc(g.nama_tampil) + ' (' + App.esc(g.peran) + ')</option>').join('') + '</select></div>' +
            '<div class="field"><label>Rombel *</label><select id="tKls" class="select">' + rombels.map(k => '<option value="' + App.esc(k.id_kelas) + '">Kelas ' + App.esc(k.nama_rombel) + '</option>').join('') + '</select></div>' +
            '<div class="field"><label>Mata Pelajaran</label><select id="tMpl" class="select"><option value="">-- Tugas Wali Kelas --</option>' + mapels.map(m => '<option value="' + App.esc(m.id_mapel) + '">' + App.esc(m.nama_mapel) + '</option>').join('') + '</select></div>' +
          '</form>',
          '<button type="button" class="btn" onclick="App.closeModal()">Batal</button><button type="submit" form="fTgs" class="btn btn-primary">Simpan</button>');
        document.getElementById('fTgs').onsubmit = async function (e) {
          e.preventDefault();
          const idM = document.getElementById('tMpl').value;
          try {
            await API.call('penugasan.save', {
              id_ta: App.state.activeTaId,
              id_guru: document.getElementById('tGuru').value,
              id_kelas: document.getElementById('tKls').value,
              id_mapel: idM,
              jenis_penugasan: idM ? 'Guru_Mapel' : 'Wali_Kelas'
            });
            App.toast('Penugasan disimpan.', 'ok');
            App.closeModal();
            loadPenugasanTab(pane);
          } catch (err) { App.toast(err.message, 'danger'); }
        };
      };
      pane.querySelectorAll('[data-dt]').forEach(b => b.onclick = async () => {
        if (!confirm('Hapus penugasan ini?')) return;
        await API.call('penugasan.delete', { id_penugasan: b.getAttribute('data-dt') });
        App.toast('Penugasan dihapus.', 'ok');
        loadPenugasanTab(pane);
      });
    }).catch(err => App.toast(err.message, 'danger'));
  }

  // ============================================================
  // HALAMAN 4: KURIKULUM, BANK CP/TP & KONFIGURASI PENILAIAN DINAMIS
  // ============================================================
  function renderKurikulum(el) {
    const isAdmin = App.state.user && App.state.user.peran === App.ROLES.ADMIN;
    el.innerHTML =
      '<div class="tabs">' +
        '<button type="button" class="tab-btn ' + (kurTab === 'cptp' ? 'active' : '') + '" data-kt="cptp">Bank CP &amp; TP</button>' +
        '<button type="button" class="tab-btn ' + (kurTab === 'mapel' ? 'active' : '') + '" data-kt="mapel">Mata Pelajaran (Kelas 1–6)</button>' +
        (isAdmin ? '<button type="button" class="tab-btn ' + (kurTab === 'konfig' ? 'active' : '') + '" data-kt="konfig">Konfigurasi Penilaian &amp; Bobot</button>' : '') +
      '</div><div id="kurPane"><div class="skel" style="height:240px;"></div></div>';

    el.querySelectorAll('[data-kt]').forEach(b => {
      b.onclick = () => { kurTab = b.getAttribute('data-kt'); renderKurikulum(el); };
    });

    const pane = document.getElementById('kurPane');
    if (kurTab === 'cptp') loadCpTpTab(pane);
    else if (kurTab === 'konfig' && isAdmin) loadKonfigTab(pane);
    else loadMapelTab(pane, isAdmin);
  }

  function loadMapelTab(pane, isAdmin) {
    API.swr('mapel.list', {}, function (rows) {
      pane.innerHTML =
        '<div class="toolbar"><div class="muted small">Struktur mata pelajaran fleksibel sesuai tingkat kelas (1–6) dan kebijakan sekolah.</div>' +
          (isAdmin ? '<button type="button" class="btn btn-primary btn-sm" id="btnAddMapel">+ Tambah Mapel</button>' : '') + '</div>' +
        '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Urut</th><th>Kode</th><th>Nama Mata Pelajaran</th><th>Kelompok</th><th>Tingkat Berlaku</th><th>Status</th>' + (isAdmin ? '<th>Aksi</th>' : '') + '</tr></thead><tbody>' +
          rows.map(m =>
            '<tr><td class="tnum">' + m.urutan_rapor + '</td><td><code>' + App.esc(m.kode_mapel) + '</code></td><td class="fw-600">' + App.esc(m.nama_mapel) + '</td>' +
              '<td><span class="badge badge-gold">' + App.esc(m.kelompok) + '</span></td>' +
              '<td>' + (m.tingkat_berlaku || []).map(t => '<span class="badge badge-maroon" style="margin-right:3px;">Kls ' + t + '</span>').join('') + '</td>' +
              '<td><span class="badge ' + (m.is_active ? 'badge-ok' : 'badge-muted') + '">' + (m.is_active ? 'Aktif' : 'Nonaktif') + '</span></td>' +
              (isAdmin ? '<td><button type="button" class="btn btn-sm" data-em="' + App.esc(m.id_mapel) + '">Edit</button></td>' : '') + '</tr>'
          ).join('') +
        '</tbody></table></div></div>';

      if (isAdmin) {
        document.getElementById('btnAddMapel').onclick = () => openMapelModal(null, () => loadMapelTab(pane, isAdmin));
        pane.querySelectorAll('[data-em]').forEach(b => b.onclick = () => openMapelModal(rows.find(x => x.id_mapel === b.getAttribute('data-em')), () => loadMapelTab(pane, isAdmin)));
      }
    }).catch(err => App.toast(err.message, 'danger'));
  }

  function openMapelModal(m, onSaved) {
    const x = m || { tingkat_berlaku: [1, 2, 3, 4, 5, 6], kelompok: 'Wajib', urutan_rapor: 10, is_active: true };
    App.openModal(m ? 'Edit Mata Pelajaran' : 'Tambah Mata Pelajaran',
      '<form id="fMpl" class="form-grid">' +
        '<div class="field"><label>Kode Mapel *</label><input id="mKode" class="input" value="' + App.esc(x.kode_mapel || '') + '" required></div>' +
        '<div class="field"><label>Kelompok</label><select id="mKel" class="select">' + ['Wajib', 'Muatan Lokal', 'Pilihan'].map(k => '<option ' + (x.kelompok === k ? 'selected' : '') + '>' + k + '</option>').join('') + '</select></div>' +
        '<div class="field full"><label>Nama Mata Pelajaran *</label><input id="mNama" class="input" value="' + App.esc(x.nama_mapel || '') + '" required></div>' +
        '<div class="field"><label>Urutan Tampil di Rapor</label><input id="mUrut" type="number" class="input" value="' + (x.urutan_rapor || 10) + '"></div>' +
        '<div class="field"><label>Status</label><select id="mAktif" class="select"><option value="true" ' + (x.is_active ? 'selected' : '') + '>Aktif</option><option value="false" ' + (!x.is_active ? 'selected' : '') + '>Nonaktif</option></select></div>' +
        '<div class="field full"><label>Berlaku untuk Tingkat Kelas</label><div class="toolbar-group">' +
          [1, 2, 3, 4, 5, 6].map(t => '<label style="display:flex;gap:5px;align-items:center;"><input type="checkbox" class="chk-tgk" value="' + t + '" ' + ((x.tingkat_berlaku || []).indexOf(t) > -1 ? 'checked' : '') + '> Kelas ' + t + '</label>').join('') +
        '</div></div>' +
      '</form>',
      '<button type="button" class="btn" onclick="App.closeModal()">Batal</button><button type="submit" form="fMpl" class="btn btn-primary">Simpan Mapel</button>');
    document.getElementById('fMpl').onsubmit = async function (e) {
      e.preventDefault();
      const tgk = Array.from(document.querySelectorAll('.chk-tgk:checked')).map(c => Number(c.value));
      try {
        await API.call('mapel.save', {
          id_mapel: x.id_mapel || '',
          kode_mapel: document.getElementById('mKode').value.trim(),
          nama_mapel: document.getElementById('mNama').value.trim(),
          kelompok: document.getElementById('mKel').value,
          urutan_rapor: Number(document.getElementById('mUrut').value) || 10,
          is_active: document.getElementById('mAktif').value === 'true',
          tingkat_berlaku: tgk
        });
        App.toast('Mata pelajaran tersimpan.', 'ok');
        App.closeModal();
        if (onSaved) onSaved();
      } catch (err) { App.toast(err.message, 'danger'); }
    };
  }

  function loadCpTpTab(pane) {
    const mapels = (App.state.boot && App.state.boot.mapelList) || [];
    API.swr('cptp.list', {}, function (rows) {
      pane.innerHTML =
        '<div class="toolbar">' +
          '<div class="toolbar-group">' +
            '<select id="fTpMapel" class="select" style="width:210px;"><option value="">Semua Mata Pelajaran</option>' + mapels.map(m => '<option value="' + App.esc(m.id_mapel) + '">' + App.esc(m.nama_mapel) + '</option>').join('') + '</select>' +
            '<select id="fTpTgk" class="select" style="width:140px;"><option value="">Semua Kelas</option>' + [1, 2, 3, 4, 5, 6].map(t => '<option value="' + t + '">Kelas ' + t + '</option>').join('') + '</select>' +
          '</div>' +
          '<button type="button" class="btn btn-primary btn-sm" id="btnAddTp">+ Tambah CP / TP (Deep Learning)</button>' +
        '</div>' +
        '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Jenis &amp; Tahap</th><th>Kode</th><th>Mapel</th><th>Kelas/Fase</th><th>Rumusan &amp; Dimensi Profil Lulusan</th><th>Aksi</th></tr></thead><tbody id="tbTp"></tbody></table></div></div>';

      function paint() {
        const fm = document.getElementById('fTpMapel').value;
        const ft = document.getElementById('fTpTgk').value;
        const list = rows.filter(r => (!fm || r.id_mapel === fm) && (!ft || String(r.tingkat) === ft));
        document.getElementById('tbTp').innerHTML = list.map(r =>
          '<tr><td><span class="badge ' + (r.jenis === 'CP' ? 'badge-gold' : 'badge-info') + '">' + App.esc(r.jenis) + '</span> ' +
              '<div style="margin-top:4px;"><span class="badge badge-maroon">' + App.esc(r.pengalaman_belajar || 'Memahami') + '</span></div></td>' +
            '<td><code>' + App.esc(r.kode) + '</code></td><td class="fw-600">' + App.esc(r.nama_mapel) + '</td>' +
            '<td>Kls ' + r.tingkat + ' (Fase ' + App.esc(r.fase) + ')</td>' +
            '<td><div>' + App.esc(r.rumusan_kompetensi) + '</div>' +
              ((r.dimensi_profil && r.dimensi_profil.length) ? '<div style="margin-top:5px;display:flex;flex-wrap:wrap;gap:4px;">' + r.dimensi_profil.map(d => '<span class="badge badge-gold">' + App.esc(d) + '</span>').join('') + '</div>' : '') +
            '</td>' +
            '<td><button type="button" class="btn btn-sm btn-danger-outline" data-dtp="' + App.esc(r.id_cp_tp) + '">Hapus</button></td></tr>'
        ).join('') || '<tr><td colspan="6"><div class="empty-state"><h3>Belum ada CP / TP</h3><div class="small">Tambahkan Tujuan Pembelajaran beserta pengalaman belajar (Memahami/Mengaplikasi/Merefleksi) dan 8 Dimensi Profil Lulusan.</div></div></td></tr>';
        pane.querySelectorAll('[data-dtp]').forEach(b => b.onclick = async () => {
          if (!confirm('Hapus CP/TP ini?')) return;
          await API.call('cptp.delete', { id_cp_tp: b.getAttribute('data-dtp') });
          App.toast('CP/TP dihapus.', 'ok');
          loadCpTpTab(pane);
        });
      }
      document.getElementById('fTpMapel').onchange = paint;
      document.getElementById('fTpTgk').onchange = paint;
      document.getElementById('btnAddTp').onclick = () => {
        const dl = App.getDeepLearningMeta();
        App.openModal('Tambah CP / TP — Pembelajaran Mendalam (Deep Learning)',
          '<form id="fTp" class="form-grid">' +
            '<div class="field"><label>Jenis</label><select id="tpJns" class="select"><option value="TP">TP (Tujuan Pembelajaran)</option><option value="CP">CP (Capaian Pembelajaran)</option></select></div>' +
            '<div class="field"><label>Pengalaman Belajar (Deep Learning)</label><select id="tpPb" class="select">' + dl.pengalamanBelajar.map(p => '<option>' + App.esc(p) + '</option>').join('') + '</select></div>' +
            '<div class="field"><label>Tingkat Kelas</label><select id="tpTgk" class="select">' + [1, 2, 3, 4, 5, 6].map(t => '<option value="' + t + '">Kelas ' + t + ' (Fase ' + (t <= 2 ? 'A' : t <= 4 ? 'B' : 'C') + ')</option>').join('') + '</select></div>' +
            '<div class="field"><label>Mata Pelajaran</label><select id="tpMpl" class="select">' + mapels.map(m => '<option value="' + App.esc(m.id_mapel) + '">' + App.esc(m.nama_mapel) + '</option>').join('') + '</select></div>' +
            '<div class="field full"><label>Kode TP/CP</label><input id="tpKode" class="input" placeholder="mis. TP-MTK-4.1"></div>' +
            '<div class="field full"><label>Rumusan Kompetensi *</label><textarea id="tpRum" class="textarea" placeholder="mis. memahami dan mengaplikasikan operasi hitung bilangan cacah dalam pemecahan masalah sehari-hari" required></textarea></div>' +
            '<div class="field full"><label>Tautan 8 Dimensi Profil Lulusan (opsional)</label><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;">' +
              dl.dimensiProfil.map(d => '<label style="display:flex;gap:6px;align-items:center;font-size:12.5px;"><input type="checkbox" class="tp-dim" value="' + App.esc(d) + '"> ' + App.esc(d) + '</label>').join('') +
            '</div></div>' +
          '</form>',
          '<button type="button" class="btn" onclick="App.closeModal()">Batal</button><button type="submit" form="fTp" class="btn btn-primary">Simpan</button>');
        document.getElementById('fTp').onsubmit = async function (e) {
          e.preventDefault();
          const dims = Array.from(document.querySelectorAll('.tp-dim:checked')).map(c => c.value);
          try {
            await API.call('cptp.save', {
              jenis: document.getElementById('tpJns').value,
              pengalaman_belajar: document.getElementById('tpPb').value,
              tingkat: Number(document.getElementById('tpTgk').value),
              id_mapel: document.getElementById('tpMpl').value,
              kode: document.getElementById('tpKode').value.trim(),
              rumusan_kompetensi: document.getElementById('tpRum').value.trim(),
              dimensi_profil: dims
            });
            App.toast('CP/TP Pembelajaran Mendalam tersimpan.', 'ok');
            App.closeModal();
            loadCpTpTab(pane);
          } catch (err) { App.toast(err.message, 'danger'); }
        };
      };
      paint();
    }).catch(err => App.toast(err.message, 'danger'));
  }

  function loadKonfigTab(pane) {
    API.swr('konfig.list', { id_ta: App.state.activeTaId }, function (konfigs) {
      let selTgk = 1;
      function paintForm() {
        const cfg = konfigs.find(k => Number(k.tingkat) === selTgk && !k.id_mapel) || konfigs[0];
        const sumatif = (cfg.komponen_penilaian || []).filter(k => k.jenis === 'Sumatif');
        const fmt = cfg.format_rapor || {};
        pane.innerHTML =
          '<div class="toolbar">' +
            '<div class="toolbar-group"><label class="fw-600">Pilih Tingkat Kelas:</label>' +
              '<select id="kSelTgk" class="select" style="width:190px;">' + [1, 2, 3, 4, 5, 6].map(t => '<option value="' + t + '" ' + (t === selTgk ? 'selected' : '') + '>Kelas ' + t + ' (Fase ' + (t <= 2 ? 'A' : t <= 4 ? 'B' : 'C') + ')</option>').join('') + '</select>' +
            '</div>' +
            '<span id="totBobotBadge" class="badge badge-ok">Total Bobot: 100%</span>' +
          '</div>' +
          '<div class="card"><div class="card-h card-h-maroon"><h3>Konfigurasi Penilaian &amp; Format Rapor — Kelas ' + selTgk + '</h3></div>' +
          '<form id="fKonfig" class="card-b form-grid">' +
            '<div class="field"><label>Metode Pengolahan Nilai Akhir</label><select id="kMet" class="select">' +
              ['Berbobot', 'Rata_Rata', 'Skema_Kustom'].map(m => '<option value="' + m + '" ' + (cfg.metode_pengolahan === m ? 'selected' : '') + '>' + m.replace('_', ' ') + '</option>').join('') +
            '</select></div>' +
            '<div class="field"><label>Aturan Pembulatan</label><select id="kBulat" class="select">' +
              ['Bulat_Terdekat', 'Bulat_Keatas', 'Desimal_1'].map(m => '<option value="' + m + '" ' + (cfg.aturan_pembulatan === m ? 'selected' : '') + '>' + m.replace('_', ' ') + '</option>').join('') +
            '</select></div>' +
            '<div class="field full"><label>Bobot Komponen Sumatif (Total harus 100% bila metode Berbobot)</label>' +
              '<div class="form-grid">' +
                sumatif.map(k => '<div class="field"><label>' + App.esc(k.nama) + ' (' + App.esc(k.kode) + ') %</label><input type="number" min="0" max="100" class="input k-bobot" data-kode="' + App.esc(k.kode) + '" value="' + (cfg.bobot[k.kode] || 0) + '"></div>').join('') +
              '</div></div>' +
            '<div class="field"><label>Ukuran Kertas Default Rapor</label><select id="kKertas" class="select"><option value="A4" ' + (fmt.ukuran_kertas_default !== 'F4' ? 'selected' : '') + '>A4 (210 × 297 mm)</option><option value="F4" ' + (fmt.ukuran_kertas_default === 'F4' ? 'selected' : '') + '>F4 / Folio (215 × 330 mm)</option></select></div>' +
            '<div class="field"><label>Judul Dokumen Rapor</label><input id="kJudul" class="input" value="' + App.esc(fmt.judul_rapor || 'LAPORAN HASIL BELAJAR (RAPOR) PESERTA DIDIK') + '"></div>' +
            '<div class="field"><label>Frasa Awalan Capaian Tertinggi</label><input id="kPrefHi" class="input" value="' + App.esc(fmt.awalan_tertinggi || '') + '"></div>' +
            '<div class="field"><label>Frasa Awalan Perlu Bimbingan</label><input id="kPrefLo" class="input" value="' + App.esc(fmt.awalan_bimbingan || '') + '"></div>' +
            '<div class="field full" style="align-items:flex-end;"><button type="submit" class="btn btn-primary">Simpan Konfigurasi Kelas ' + selTgk + '</button></div>' +
          '</form></div>';

        function recalcBobot() {
          let tot = 0;
          pane.querySelectorAll('.k-bobot').forEach(inp => { tot += Number(inp.value) || 0; });
          const b = document.getElementById('totBobotBadge');
          b.textContent = 'Total Bobot: ' + tot + '%';
          b.className = 'badge ' + (tot === 100 || document.getElementById('kMet').value === 'Rata_Rata' ? 'badge-ok' : 'badge-danger');
        }
        pane.querySelectorAll('.k-bobot').forEach(inp => inp.oninput = recalcBobot);
        document.getElementById('kMet').onchange = recalcBobot;
        document.getElementById('kSelTgk').onchange = function () { selTgk = Number(this.value); paintForm(); };
        recalcBobot();

        document.getElementById('fKonfig').onsubmit = async function (e) {
          e.preventDefault();
          const newBobot = {};
          pane.querySelectorAll('.k-bobot').forEach(inp => { newBobot[inp.getAttribute('data-kode')] = Number(inp.value) || 0; });
          try {
            await API.call('konfig.save', {
              id_konfig: cfg.id_konfig || '',
              id_ta: App.state.activeTaId,
              tingkat: selTgk,
              komponen_penilaian: cfg.komponen_penilaian,
              bobot: newBobot,
              metode_pengolahan: document.getElementById('kMet').value,
              aturan_pembulatan: document.getElementById('kBulat').value,
              format_rapor: Object.assign({}, fmt, {
                ukuran_kertas_default: document.getElementById('kKertas').value,
                judul_rapor: document.getElementById('kJudul').value.trim(),
                awalan_tertinggi: document.getElementById('kPrefHi').value.trim(),
                awalan_bimbingan: document.getElementById('kPrefLo').value.trim()
              })
            });
            App.toast('Konfigurasi penilaian Kelas ' + selTgk + ' berhasil disimpan!', 'ok');
            loadKonfigTab(pane);
          } catch (err) { App.toast(err.message, 'danger'); }
        };
      }
      paintForm();
    }).catch(err => App.toast(err.message, 'danger'));
  }

  window.ViewsMaster = { renderMaster, renderKurikulum };
})();
