/**
 * views_nilai.js — Input & Olah Nilai (Mode Tabel Massal Grid + Mode Individual, Formatif/Sumatif,
 * kalkulasi otomatis mengikuti konfigurasi, deskripsi capaian otomatis + sunting manual,
 * proteksi periode terkunci & buka kunci beralasan Admin) + Administrasi Kelas Wali Kelas.
 */
(function () {
  'use strict';

  let nilaiMode = 'grid'; // grid | individual
  let selKelasId = '';
  let selMapelId = '';
  let workspace = null;
  let activeStudentIdx = 0;

  function renderInputNilai(el) {
    const rombels = (App.state.boot && App.state.boot.rombelList) || [];
    const mapels = (App.state.boot && App.state.boot.mapelList) || [];
    if (!selKelasId && rombels.length) selKelasId = rombels[0].id_kelas;
    if (!selMapelId && mapels.length) selMapelId = mapels[0].id_mapel;

    el.innerHTML =
      '<div class="toolbar">' +
        '<div class="toolbar-group">' +
          '<select id="nSelKls" class="select" style="width:165px;">' +
            (rombels.length ? rombels.map(k => '<option value="' + App.esc(k.id_kelas) + '" ' + (k.id_kelas === selKelasId ? 'selected' : '') + '>Kelas ' + App.esc(k.nama_rombel) + '</option>').join('') : '<option value="">Belum ada kelas</option>') +
          '</select>' +
          '<select id="nSelMpl" class="select" style="width:230px;">' +
            mapels.map(m => '<option value="' + App.esc(m.id_mapel) + '" ' + (m.id_mapel === selMapelId ? 'selected' : '') + '>' + App.esc(m.nama_mapel) + '</option>').join('') +
          '</select>' +
          '<div class="seg">' +
            '<button type="button" class="' + (nilaiMode === 'grid' ? 'active' : '') + '" id="btnModeGrid">Tabel Massal</button>' +
            '<button type="button" class="' + (nilaiMode === 'individual' ? 'active' : '') + '" id="btnModeInd">Input Individual</button>' +
          '</div>' +
        '</div>' +
        '<div class="toolbar-group" id="nHeaderStatus"></div>' +
      '</div>' +
      '<div id="nilaiWorkspace"><div class="skel" style="height:280px;"></div></div>';

    document.getElementById('nSelKls').onchange = function () { selKelasId = this.value; loadWorkspace(); };
    document.getElementById('nSelMpl').onchange = function () { selMapelId = this.value; loadWorkspace(); };
    document.getElementById('btnModeGrid').onclick = function () { nilaiMode = 'grid'; renderInputNilai(el); };
    document.getElementById('btnModeInd').onclick = function () { nilaiMode = 'individual'; renderInputNilai(el); };

    if (!selKelasId || !selMapelId) {
      document.getElementById('nilaiWorkspace').innerHTML = '<div class="card"><div class="empty-state"><h3>Belum ada kelas atau mata pelajaran</h3><div class="small">Pastikan rombongan belajar dan penugasan guru sudah diatur oleh Admin Sekolah.</div></div></div>';
      return;
    }
    loadWorkspace();
  }

  function loadWorkspace() {
    const box = document.getElementById('nilaiWorkspace');
    if (!box) return;
    API.swr('nilai.workspace', { id_ta: App.state.activeTaId, id_kelas: selKelasId, id_mapel: selMapelId }, function (ws) {
      workspace = ws;
      const stEl = document.getElementById('nHeaderStatus');
      if (stEl) {
        stEl.innerHTML = ws.isLocked
          ? '<span class="badge badge-danger">Periode Terkunci</span>' +
            (App.state.user.peran === App.ROLES.ADMIN ? '<button type="button" class="btn btn-sm btn-danger-outline" id="btnUnlockFromNilai">Buka Kunci Khusus</button>' : '')
          : '<span class="badge badge-ok">Periode Terbuka</span>';
        const uBtn = document.getElementById('btnUnlockFromNilai');
        if (uBtn) uBtn.onclick = () => openUnlockModal(ws.id_ta, ws.kelas.id_kelas);
      }
      if (nilaiMode === 'grid') paintGridMode(box, ws);
      else paintIndividualMode(box, ws);
    }, 30000).catch(err => {
      box.innerHTML = '<div class="alert alert-danger"><div>' + App.esc(err.message) + '</div></div>';
    });
  }

  function openUnlockModal(idTa, idKelas) {
    App.openModal('Pembukaan Kunci Khusus oleh Admin Sekolah',
      '<p class="muted small">Setiap pembukaan kunci periode/kelas wajib menyertakan alasan resmi dan tercatat otomatis di <b>Audit Log</b>.</p>' +
      '<form id="fUnlock" class="form-grid">' +
        '<div class="field full"><label>Lingkup Buka Kunci</label><select id="uScope" class="select">' +
          '<option value="kelas">Hanya Kelas Ini Saja</option><option value="periode">Seluruh Periode Tahun Ajaran</option>' +
        '</select></div>' +
        '<div class="field full"><label>Alasan Resmi Pembukaan Kunci (min. 15 karakter) *</label><textarea id="uAlasan" class="textarea" minlength="15" required placeholder="mis. Perbaikan salah input nilai SAS Matematika kelas 4A sesuai berita acara guru mapel"></textarea></div>' +
      '</form>',
      '<button type="button" class="btn" onclick="App.closeModal()">Batal</button><button type="submit" form="fUnlock" class="btn btn-danger">Buka Kunci &amp; Catat Audit</button>');
    document.getElementById('fUnlock').onsubmit = async function (e) {
      e.preventDefault();
      try {
        await API.call('ta.setLock', {
          id_ta: idTa,
          id_kelas: document.getElementById('uScope').value === 'kelas' ? idKelas : '',
          status: 'Terbuka',
          alasan: document.getElementById('uAlasan').value.trim()
        });
        App.toast('Kunci berhasil dibuka dan tercatat di Audit Log.', 'ok');
        App.closeModal();
        loadWorkspace();
      } catch (err) { App.toast(err.message, 'danger'); }
    };
  }

  function calcClientPreview(sumatif, konfig) {
    const komps = (konfig.komponen_penilaian || []).filter(k => k.jenis === 'Sumatif' && k.masuk_nilai_akhir !== false);
    const bobot = konfig.bobot || {};
    let wSum = 0, wTot = 0, sSum = 0, cnt = 0;
    komps.forEach(k => {
      const v = sumatif[k.kode];
      if (v !== '' && v !== null && v !== undefined && !isNaN(Number(v))) {
        const num = Number(v);
        sSum += num; cnt++;
        const w = Number(bobot[k.kode]) || 0;
        if (w > 0) { wSum += num * w; wTot += w; }
      }
    });
    if (!cnt) return '';
    const raw = konfig.metode_pengolahan === 'Rata_Rata' ? (sSum / cnt) : (wTot ? wSum / wTot : sSum / cnt);
    if (konfig.aturan_pembulatan === 'Bulat_Keatas') return Math.ceil(raw);
    if (konfig.aturan_pembulatan === 'Desimal_1') return Math.round(raw * 10) / 10;
    return Math.round(raw);
  }

  // -------------------- MODE A: TABEL MASSAL GRID --------------------
  function paintGridMode(box, ws) {
    const sumatifKomps = (ws.konfig.komponen_penilaian || []).filter(k => k.jenis === 'Sumatif');
    const dis = ws.isLocked ? 'disabled' : '';

    box.innerHTML =
      (ws.isLocked ? '<div class="alert alert-danger"><div><b>Terkunci:</b> ' + App.esc(ws.lockReason) + '</div></div>' : '') +
      '<div class="card">' +
        '<div class="card-h"><div><h3 style="font-size:15px;">' + App.esc(ws.mapel.nama_mapel) + ' — Kelas ' + App.esc(ws.kelas.nama_rombel) + ' (Fase ' + App.esc(ws.kelas.fase) + ')</h3>' +
          '<div class="small muted">Metode: <b>' + App.esc(ws.konfig.metode_pengolahan) + '</b> • Pembulatan: ' + App.esc(ws.konfig.aturan_pembulatan) + '</div></div>' +
          (!ws.isLocked ? '<button type="button" class="btn btn-primary" id="btnSaveGrid">Simpan Semua Nilai</button>' : '') +
        '</div>' +
        '<div class="table-wrap"><table class="tbl"><thead><tr>' +
          '<th class="sticky-col">No &amp; Peserta Didik</th>' +
          sumatifKomps.map(k => '<th class="tnum">' + App.esc(k.kode) + '<div class="small muted" style="font-weight:500;">' + (ws.konfig.bobot[k.kode] || 0) + '%</div></th>').join('') +
          '<th class="tnum">Nilai Akhir</th><th>Deskripsi Capaian Pembelajaran</th>' +
        '</tr></thead><tbody>' +
          (ws.rows.map((r, idx) =>
            '<tr data-sidx="' + idx + '">' +
              '<td class="sticky-col"><div class="fw-600">' + (idx + 1) + '. ' + App.esc(r.nama_lengkap) + '</div><div class="small muted tnum">NIS ' + App.esc(r.nis) + '</div></td>' +
              sumatifKomps.map(k =>
                '<td><input type="number" min="0" max="100" step="1" class="score-input g-sc" data-idx="' + idx + '" data-kode="' + App.esc(k.kode) + '" value="' + App.esc(r.sumatif[k.kode] !== undefined ? r.sumatif[k.kode] : '') + '" ' + dis + '></td>'
              ).join('') +
              '<td class="tnum fw-700" style="font-size:16px;color:var(--maroon-ink);" id="na-' + idx + '">' + (r.nilai_akhir !== '' ? r.nilai_akhir : '-') + '</td>' +
              '<td style="min-width:260px;">' +
                '<div class="small" id="dp-' + idx + '" style="max-width:340px;white-space:normal;">' + App.esc(r.deskripsi_final || 'Akan disusun otomatis saat disimpan') + '</div>' +
                '<div style="margin-top:4px;display:flex;gap:6px;align-items:center;">' +
                  '<span class="badge ' + (r.is_manual_edit ? 'badge-info' : 'badge-gold') + '">' + (r.is_manual_edit ? 'Diedit Manual' : 'Otomatis') + '</span>' +
                  (!ws.isLocked ? '<button type="button" class="btn btn-sm" data-eddesc="' + idx + '">Sunting Deskripsi / TP</button>' : '') +
                '</div>' +
              '</td>' +
            '</tr>'
          ).join('') || '<tr><td colspan="' + (sumatifKomps.length + 3) + '"><div class="empty-state">Belum ada siswa di rombel ini.</div></td></tr>') +
        '</tbody></table></div>' +
      '</div>';

    // Real-time validasi & hitung nilai akhir di klien (0 ms feedback!)
    box.querySelectorAll('.g-sc').forEach(inp => {
      inp.oninput = function () {
        const idx = Number(this.getAttribute('data-idx'));
        const kode = this.getAttribute('data-kode');
        const v = this.value;
        const bad = v !== '' && (Number(v) < 0 || Number(v) > 100);
        this.classList.toggle('input-err', bad);
        ws.rows[idx].sumatif[kode] = v === '' ? '' : Number(v);
        const na = calcClientPreview(ws.rows[idx].sumatif, ws.konfig);
        ws.rows[idx].nilai_akhir = na;
        const naEl = document.getElementById('na-' + idx);
        if (naEl) naEl.textContent = na !== '' ? na : '-';
      };
    });

    // Drawer editor Deskripsi & TP per siswa
    box.querySelectorAll('[data-eddesc]').forEach(btn => {
      btn.onclick = () => {
        const idx = Number(btn.getAttribute('data-eddesc'));
        const r = ws.rows[idx];
        App.openDrawer('Deskripsi & TP — ' + r.nama_lengkap,
          '<p class="muted small">Pilih Tujuan Pembelajaran (TP) yang telah dikuasai sangat baik dan yang perlu bimbingan, lalu klik Generate Otomatis atau sunting langsung teks deskripsi.</p>' +
          '<div class="field" style="margin-bottom:12px;"><label>TP Tercapai Sangat Baik</label>' +
            (ws.tpList.map(t => '<label style="display:flex;gap:8px;align-items:start;font-size:12.5px;"><input type="checkbox" class="tp-hi" value="' + App.esc(t.id_cp_tp) + '" ' + (r.tp_tertinggi.indexOf(t.id_cp_tp) > -1 ? 'checked' : '') + '> <span><b>' + App.esc(t.kode) + ':</b> ' + App.esc(t.rumusan_kompetensi) + '</span></label>').join('') || '<div class="small muted">Belum ada TP di Bank CP/TP untuk mapel ini.</div>') +
          '</div>' +
          '<div class="field" style="margin-bottom:12px;"><label>TP Perlu Bimbingan</label>' +
            (ws.tpList.map(t => '<label style="display:flex;gap:8px;align-items:start;font-size:12.5px;"><input type="checkbox" class="tp-lo" value="' + App.esc(t.id_cp_tp) + '" ' + (r.tp_bimbingan.indexOf(t.id_cp_tp) > -1 ? 'checked' : '') + '> <span><b>' + App.esc(t.kode) + ':</b> ' + App.esc(t.rumusan_kompetensi) + '</span></label>').join('') || '<div class="small muted">-</div>') +
          '</div>' +
          '<div style="margin-bottom:10px;"><button type="button" class="btn btn-outline btn-sm" id="btnGenAutoDesc">Susun Deskripsi Otomatis dari TP</button></div>' +
          '<div class="field" style="margin-bottom:14px;"><label>Deskripsi Final Rapor (dapat disunting bebas)</label><textarea id="drDesc" class="textarea" style="min-height:120px;">' + App.esc(r.deskripsi_final || r.deskripsi_otomatis || '') + '</textarea></div>' +
          '<button type="button" class="btn btn-primary" id="btnApplyDesc" style="width:100%;">Terapkan ke Baris Siswa</button>');

        document.getElementById('btnGenAutoDesc').onclick = async () => {
          const hi = Array.from(document.querySelectorAll('.tp-hi:checked')).map(c => c.value);
          const lo = Array.from(document.querySelectorAll('.tp-lo:checked')).map(c => c.value);
          const res = await API.call('nilai.regenerateDesc', {
            id_ta: ws.id_ta, id_kelas: ws.kelas.id_kelas, id_mapel: ws.mapel.id_mapel, tp_tertinggi: hi, tp_bimbingan: lo
          });
          document.getElementById('drDesc').value = res.deskripsi_otomatis || '';
        };
        document.getElementById('btnApplyDesc').onclick = () => {
          r.tp_tertinggi = Array.from(document.querySelectorAll('.tp-hi:checked')).map(c => c.value);
          r.tp_bimbingan = Array.from(document.querySelectorAll('.tp-lo:checked')).map(c => c.value);
          r.deskripsi_final = document.getElementById('drDesc').value.trim();
          r.is_manual_edit = true;
          const dp = document.getElementById('dp-' + idx);
          if (dp) dp.textContent = r.deskripsi_final;
          App.closeDrawer();
          App.toast('Deskripsi diterapkan. Klik "Simpan Semua Nilai" untuk menyimpan ke server.', 'info');
        };
      };
    });

    const saveBtn = document.getElementById('btnSaveGrid');
    if (saveBtn) {
      saveBtn.onclick = async function () {
        if (box.querySelector('.input-err')) {
          App.toast('Perbaiki nilai yang berada di luar rentang 0–100 terlebih dahulu.', 'danger');
          return;
        }
        saveBtn.disabled = true;
        saveBtn.textContent = 'Menyimpan...';
        try {
          const res = await API.call('nilai.saveBatch', {
            id_ta: ws.id_ta,
            id_kelas: ws.kelas.id_kelas,
            id_mapel: ws.mapel.id_mapel,
            entries: ws.rows
          });
          App.toast(res.savedStudents + ' data nilai & deskripsi siswa berhasil disimpan!', 'ok');
          loadWorkspace();
        } catch (err) {
          App.toast(err.message, 'danger');
        } finally {
          saveBtn.disabled = false;
          saveBtn.textContent = 'Simpan Semua Nilai';
        }
      };
    }
  }

  // -------------------- MODE B: INPUT INDIVIDUAL (FORMATIF + SUMATIF) --------------------
  function paintIndividualMode(box, ws) {
    if (!ws.rows.length) {
      box.innerHTML = '<div class="card"><div class="empty-state">Belum ada siswa di rombel ini.</div></div>';
      return;
    }
    if (activeStudentIdx >= ws.rows.length) activeStudentIdx = 0;
    const r = ws.rows[activeStudentIdx];
    const sumatifKomps = (ws.konfig.komponen_penilaian || []).filter(k => k.jenis === 'Sumatif');
    const dis = ws.isLocked ? 'disabled' : '';

    box.innerHTML =
      '<div style="display:grid;grid-template-columns:270px minmax(0,1fr);gap:16px;">' +
        '<div class="card"><div class="card-h"><h4>Daftar Siswa (' + ws.rows.length + ')</h4></div><div style="max-height:520px;overflow:auto;">' +
          ws.rows.map((s, i) =>
            '<button type="button" data-pick="' + i + '" style="width:100%;text-align:left;padding:10px 14px;border:0;border-bottom:1px solid var(--border);cursor:pointer;display:flex;justify-content:space-between;align-items:center;background:' + (i === activeStudentIdx ? 'var(--maroon-soft)' : 'transparent') + ';">' +
              '<span class="fw-600 small">' + (i + 1) + '. ' + App.esc(s.nama_lengkap) + '</span>' +
              '<span class="badge ' + (s.nilai_akhir !== '' ? 'badge-ok' : 'badge-warn') + '">' + (s.nilai_akhir !== '' ? s.nilai_akhir : '-') + '</span>' +
            '</button>'
          ).join('') +
        '</div></div>' +
        '<div class="card"><div class="card-h card-h-maroon"><h3>' + App.esc(r.nama_lengkap) + ' (NIS ' + App.esc(r.nis) + ')</h3><span class="badge badge-gold">Nilai Akhir: ' + (r.nilai_akhir !== '' ? r.nilai_akhir : '-') + '</span></div>' +
        '<form id="fInd" class="card-b" style="display:grid;gap:16px;">' +
          '<div><h4 style="margin-bottom:8px;">1. Asesmen Sumatif (Pembentuk Nilai Akhir)</h4><div class="form-grid">' +
            sumatifKomps.map(k => '<div class="field"><label>' + App.esc(k.nama) + ' (' + (ws.konfig.bobot[k.kode] || 0) + '%)</label><input type="number" min="0" max="100" class="input ind-sum" data-kode="' + App.esc(k.kode) + '" value="' + App.esc(r.sumatif[k.kode] !== undefined ? r.sumatif[k.kode] : '') + '" ' + dis + '></div>').join('') +
          '</div></div>' +
          '<div><h4 style="margin-bottom:8px;">2. Asesmen Formatif Pembelajaran Mendalam (Tahap Perkembangan per TP)</h4>' +
            (ws.tpList.length ? ws.tpList.map(t => {
              const cur = (r.formatif && r.formatif[t.id_cp_tp]) || {};
              const dl = App.getDeepLearningMeta();
              const curTh = cur.tahap_perkembangan || (cur.ketercapaian === 'Tercapai' ? 'Cakap' : (cur.ketercapaian === 'Perlu Bimbingan' ? 'Mulai Berkembang' : ''));
              return '<div style="display:grid;grid-template-columns:1fr 195px;gap:10px;align-items:center;padding:8px 0;border-bottom:1px solid var(--border);">' +
                '<div class="small"><span class="badge badge-maroon" style="margin-right:4px;">' + App.esc(t.pengalaman_belajar || 'Memahami') + '</span> <b>' + App.esc(t.kode) + ':</b> ' + App.esc(t.rumusan_kompetensi) + '</div>' +
                '<select class="select ind-fmt" data-tp="' + App.esc(t.id_cp_tp) + '" data-pb="' + App.esc(t.pengalaman_belajar || 'Memahami') + '" ' + dis + '>' +
                  '<option value="">-- Belum Dinilai --</option>' +
                  dl.tahapPerkembangan.map(th => '<option value="' + App.esc(th) + '" ' + (curTh === th ? 'selected' : '') + '>' + App.esc(th) + '</option>').join('') +
                '</select></div>';
            }).join('') : '<div class="small muted">Tambahkan TP pada menu Bank TP &amp; CP untuk penilaian formatif Pembelajaran Mendalam.</div>') +
          '</div>' +
          '<div class="field"><label>3. Deskripsi Capaian Pembelajaran (Otomatis / Edit Manual)</label><textarea id="indDesc" class="textarea" ' + dis + '>' + App.esc(r.deskripsi_final || r.deskripsi_otomatis || '') + '</textarea></div>' +
          (!ws.isLocked ? '<div style="display:flex;justify-content:flex-end;gap:10px;"><button type="submit" class="btn btn-primary">Simpan Nilai Siswa Ini</button></div>' : '') +
        '</form></div>' +
      '</div>';

    box.querySelectorAll('[data-pick]').forEach(b => b.onclick = () => { activeStudentIdx = Number(b.getAttribute('data-pick')); paintIndividualMode(box, ws); });
    const f = document.getElementById('fInd');
    if (f && !ws.isLocked) {
      f.onsubmit = async function (e) {
        e.preventDefault();
        box.querySelectorAll('.ind-sum').forEach(inp => { r.sumatif[inp.getAttribute('data-kode')] = inp.value === '' ? '' : Number(inp.value); });
        r.formatif = r.formatif || {};
        box.querySelectorAll('.ind-fmt').forEach(sel => {
          const tpId = sel.getAttribute('data-tp');
          const th = sel.value;
          r.formatif[tpId] = {
            tahap_perkembangan: th,
            pengalaman_belajar: sel.getAttribute('data-pb') || 'Memahami',
            ketercapaian: (th === 'Mahir' || th === 'Cakap') ? 'Tercapai' : (th === 'Mulai Berkembang' ? 'Perlu Bimbingan' : '')
          };
        });
        const newDesc = document.getElementById('indDesc').value.trim();
        if (newDesc !== (r.deskripsi_final || '')) { r.deskripsi_final = newDesc; r.is_manual_edit = true; }
        try {
          await API.call('nilai.saveIndividual', { id_ta: ws.id_ta, id_kelas: ws.kelas.id_kelas, id_mapel: ws.mapel.id_mapel, entry: r });
          App.toast('Nilai ' + r.nama_lengkap + ' tersimpan!', 'ok');
          loadWorkspace();
        } catch (err) { App.toast(err.message, 'danger'); }
      };
    }
  }

  // ============================================================
  // HALAMAN 6: ADMINISTRASI KELAS (WALI KELAS)
  // ============================================================
  let kelasTab = 'kehadiran';
  function renderAdminKelas(el) {
    const rombels = (App.state.boot && App.state.boot.rombelList) || [];
    if (!selKelasId && rombels.length) selKelasId = rombels[0].id_kelas;

    el.innerHTML =
      '<div class="toolbar">' +
        '<div class="toolbar-group"><label class="fw-600">Pilih Rombel:</label>' +
          '<select id="akSelKls" class="select" style="width:180px;">' + rombels.map(k => '<option value="' + App.esc(k.id_kelas) + '" ' + (k.id_kelas === selKelasId ? 'selected' : '') + '>Kelas ' + App.esc(k.nama_rombel) + '</option>').join('') + '</select>' +
        '</div>' +
        '<div class="tabs" style="margin:0;border:0;">' +
          '<button type="button" class="tab-btn ' + (kelasTab === 'kehadiran' ? 'active' : '') + '" data-ktb="kehadiran">Kehadiran &amp; Catatan</button>' +
          '<button type="button" class="tab-btn ' + (kelasTab === 'kegiatan' ? 'active' : '') + '" data-ktb="kegiatan">Kokurikuler &amp; Ekstrakurikuler</button>' +
        '</div>' +
      '</div><div id="akPane"><div class="skel" style="height:260px;"></div></div>';

    document.getElementById('akSelKls').onchange = function () { selKelasId = this.value; loadAdminKelas(); };
    el.querySelectorAll('[data-ktb]').forEach(b => b.onclick = () => { kelasTab = b.getAttribute('data-ktb'); renderAdminKelas(el); });
    if (selKelasId) loadAdminKelas();
  }

  function loadAdminKelas() {
    const pane = document.getElementById('akPane');
    API.swr('kelas.adminGet', { id_ta: App.state.activeTaId, id_kelas: selKelasId }, function (res) {
      const isGenap = res.semester === 'Genap';
      const dis = res.isLocked ? 'disabled' : '';
      if (kelasTab === 'kehadiran') {
        pane.innerHTML =
          '<div class="card"><div class="card-h"><h3>Kehadiran, Catatan Wali Kelas' + (isGenap ? ' &amp; Keputusan Kenaikan/Kelulusan' : '') + '</h3>' +
            (!res.isLocked ? '<button type="button" class="btn btn-primary btn-sm" id="btnSaveKeh">Simpan Semua</button>' : '<span class="badge badge-danger">Terkunci</span>') +
          '</div><div class="table-wrap"><table class="tbl"><thead><tr>' +
            '<th class="sticky-col">Peserta Didik</th><th>Sakit</th><th>Izin</th><th>Alpa</th><th>Catatan Wali Kelas</th>' +
            (isGenap ? '<th>Keputusan Akhir</th>' : '') +
          '</tr></thead><tbody>' +
            res.rows.map((r, i) =>
              '<tr><td class="sticky-col fw-600">' + (i + 1) + '. ' + App.esc(r.nama_lengkap) + '</td>' +
                '<td><input type="number" min="0" class="score-input ak-s" data-i="' + i + '" value="' + r.sakit + '" ' + dis + '></td>' +
                '<td><input type="number" min="0" class="score-input ak-i" data-i="' + i + '" value="' + r.izin + '" ' + dis + '></td>' +
                '<td><input type="number" min="0" class="score-input ak-a" data-i="' + i + '" value="' + r.tanpa_keterangan + '" ' + dis + '></td>' +
                '<td style="min-width:260px;"><input class="input ak-c" data-i="' + i + '" value="' + App.esc(r.catatan_wali_kelas) + '" placeholder="Catatan perkembangan siswa..." ' + dis + '></td>' +
                (isGenap ? '<td><select class="select ak-k" data-i="' + i + '" ' + dis + '><option value="">-- Pilih --</option>' +
                  (res.kelas && res.kelas.tingkat === 6
                    ? ['Lulus', 'Tidak Lulus']
                    : ['Naik ke Kelas ' + ((res.kelas ? res.kelas.tingkat : 1) + 1), 'Tinggal di Kelas ' + (res.kelas ? res.kelas.tingkat : 1)]
                  ).map(opt => '<option ' + (r.keputusan_akhir === opt ? 'selected' : '') + '>' + opt + '</option>').join('') +
                '</select></td>' : '') +
              '</tr>'
            ).join('') +
          '</tbody></table></div></div>';

        const btn = document.getElementById('btnSaveKeh');
        if (btn) {
          btn.onclick = async () => {
            res.rows.forEach((r, i) => {
              r.sakit = Number(pane.querySelector('.ak-s[data-i="' + i + '"]').value) || 0;
              r.izin  = Number(pane.querySelector('.ak-i[data-i="' + i + '"]').value) || 0;
              r.tanpa_keterangan = Number(pane.querySelector('.ak-a[data-i="' + i + '"]').value) || 0;
              r.catatan_wali_kelas = pane.querySelector('.ak-c[data-i="' + i + '"]').value.trim();
              const kEl = pane.querySelector('.ak-k[data-i="' + i + '"]');
              if (kEl) r.keputusan_akhir = kEl.value;
            });
            try {
              await API.call('kelas.saveKehadiran', { id_ta: res.id_ta, id_kelas: selKelasId, rows: res.rows });
              App.toast('Data kehadiran & catatan wali kelas tersimpan!', 'ok');
              loadAdminKelas();
            } catch (err) { App.toast(err.message, 'danger'); }
          };
        }
      } else {
        const dl = App.getDeepLearningMeta();
        pane.innerHTML =
          '<div class="toolbar"><div class="muted small">Catat kegiatan <b>Kokurikuler (Penguatan 8 Dimensi Profil Lulusan / G7KAIH / Lintas Disiplin)</b> dan Ekstrakurikuler per siswa.</div>' +
            (!res.isLocked ? '<button type="button" class="btn btn-primary btn-sm" id="btnAddKeg">+ Tambah Kokurikuler / Ekskul</button>' : '') +
          '</div>' +
          '<div class="card"><div class="table-wrap"><table class="tbl"><thead><tr><th>Siswa</th><th>Kategori &amp; Jalur</th><th>Kegiatan &amp; 8 Dimensi Profil</th><th>Tahap / Predikat</th><th>Deskripsi Perkembangan</th><th>Aksi</th></tr></thead><tbody>' +
            (res.rows.flatMap(r => (r.kegiatan || []).map(k =>
              '<tr><td class="fw-600">' + App.esc(r.nama_lengkap) + '</td>' +
                '<td><span class="badge ' + (k.kategori === 'Kokurikuler' ? 'badge-gold' : 'badge-maroon') + '">' + App.esc(k.kategori) + '</span>' +
                  (k.jalur_kokurikuler ? '<div class="small muted" style="margin-top:3px;">' + App.esc(k.jalur_kokurikuler) + '</div>' : '') + '</td>' +
                '<td><div class="fw-600">' + App.esc(k.nama_kegiatan) + '</div>' +
                  ((k.dimensi_profil && k.dimensi_profil.length) ? '<div style="margin-top:4px;display:flex;flex-wrap:wrap;gap:3px;">' + k.dimensi_profil.map(d => '<span class="badge badge-info">' + App.esc(d) + '</span>').join('') + '</div>' : '') + '</td>' +
                '<td><span class="badge badge-ok">' + App.esc(k.tahap_perkembangan || k.predikat) + '</span></td>' +
                '<td class="small">' + App.esc(k.deskripsi_capaian) + '</td>' +
                '<td>' + (!res.isLocked ? '<button type="button" class="btn btn-sm btn-danger-outline" data-dk="' + App.esc(k.id_kegiatan) + '">Hapus</button>' : '-') + '</td></tr>'
            )).join('') || '<tr><td colspan="6"><div class="empty-state">Belum ada catatan kokurikuler (8 Dimensi Profil Lulusan) atau ekstrakurikuler di kelas ini.</div></td></tr>') +
          '</tbody></table></div></div>';

        const addBtn = document.getElementById('btnAddKeg');
        if (addBtn) {
          addBtn.onclick = () => {
            App.openModal('Tambah Kokurikuler (Deep Learning) / Ekstrakurikuler',
              '<form id="fKeg" class="form-grid">' +
                '<div class="field full"><label>Peserta Didik *</label><select id="kgSis" class="select">' + res.rows.map(r => '<option value="' + App.esc(r.id_siswa) + '">' + App.esc(r.nama_lengkap) + '</option>').join('') + '</select></div>' +
                '<div class="field"><label>Kategori</label><select id="kgKat" class="select"><option value="Kokurikuler" selected>Kokurikuler (8 Dimensi Profil Lulusan)</option><option value="Ekstrakurikuler">Ekstrakurikuler</option></select></div>' +
                '<div class="field" id="wrapTahap"><label>Tahap Perkembangan / Predikat</label><select id="kgPre" class="select">' + dl.tahapPerkembangan.map(th => '<option ' + (th === 'Cakap' ? 'selected' : '') + '>' + App.esc(th) + '</option>').join('') + '</select></div>' +
                '<div class="field full" id="wrapJalur"><label>Jalur Kegiatan Kokurikuler (Kemendikdasmen)</label><select id="kgJalur" class="select">' + dl.jalurKokurikuler.map(j => '<option>' + App.esc(j) + '</option>').join('') + '</select></div>' +
                '<div class="field full"><label>Nama Kegiatan / Tema *</label><input id="kgNama" class="input" placeholder="mis. Pembiasaan 7 Kebiasaan Anak Indonesia Hebat / Projek Kebun Sekolah" required></div>' +
                '<div class="field full" id="wrapDimensi"><label>Dimensi Profil Lulusan yang Dikuatkan (pilih 1 atau lebih)</label><div style="display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px;padding:8px;border:1px solid var(--border);border-radius:8px;">' +
                  dl.dimensiProfil.map(d => '<label style="display:flex;gap:6px;align-items:center;font-size:12.5px;"><input type="checkbox" class="kg-dim" value="' + App.esc(d) + '"> ' + App.esc(d) + '</label>').join('') +
                '</div></div>' +
                '<div class="field full"><label>Deskripsi Capaian (kosongkan untuk disusun otomatis bernada positif)</label><textarea id="kgDesc" class="textarea" placeholder="Biarkan kosong agar sistem merangkai narasi positif otomatis dari jalur & dimensi profil yang dipilih..."></textarea></div>' +
              '</form>',
              '<button type="button" class="btn" onclick="App.closeModal()">Batal</button><button type="submit" form="fKeg" class="btn btn-primary">Simpan</button>');

            const syncKat = () => {
              const isKok = document.getElementById('kgKat').value === 'Kokurikuler';
              document.getElementById('wrapJalur').hidden = !isKok;
              document.getElementById('wrapDimensi').hidden = !isKok;
              const selP = document.getElementById('kgPre');
              selP.innerHTML = (isKok ? dl.tahapPerkembangan : ['Sangat Baik', 'Baik', 'Cukup']).map(o => '<option ' + (o === 'Cakap' || o === 'Baik' ? 'selected' : '') + '>' + App.esc(o) + '</option>').join('');
            };
            document.getElementById('kgKat').onchange = syncKat;
            syncKat();

            document.getElementById('fKeg').onsubmit = async function (e) {
              e.preventDefault();
              const isKok = document.getElementById('kgKat').value === 'Kokurikuler';
              const dims = isKok ? Array.from(document.querySelectorAll('.kg-dim:checked')).map(c => c.value) : [];
              try {
                await API.call('kelas.saveKegiatan', {
                  id_ta: res.id_ta, id_kelas: selKelasId,
                  id_siswa: document.getElementById('kgSis').value,
                  kategori: document.getElementById('kgKat').value,
                  jalur_kokurikuler: isKok ? document.getElementById('kgJalur').value : '',
                  dimensi_profil: dims,
                  tahap_perkembangan: isKok ? document.getElementById('kgPre').value : '',
                  predikat: document.getElementById('kgPre').value,
                  nama_kegiatan: document.getElementById('kgNama').value.trim(),
                  deskripsi_capaian: document.getElementById('kgDesc').value.trim()
                });
                App.toast('Kegiatan tersimpan.', 'ok');
                App.closeModal();
                loadAdminKelas();
              } catch (err) { App.toast(err.message, 'danger'); }
            };
          };
        }
        pane.querySelectorAll('[data-dk]').forEach(b => b.onclick = async () => {
          if (!confirm('Hapus catatan kegiatan ini?')) return;
          await API.call('kelas.deleteKegiatan', { id_ta: res.id_ta, id_kelas: selKelasId, id_kegiatan: b.getAttribute('data-dk') });
          App.toast('Kegiatan dihapus.', 'ok');
          loadAdminKelas();
        });
      }
    }).catch(err => { pane.innerHTML = '<div class="alert alert-danger">' + App.esc(err.message) + '</div>'; });
  }

  window.ViewsNilai = { renderInputNilai, renderAdminKelas };
})();
