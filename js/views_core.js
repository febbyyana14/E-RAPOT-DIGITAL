/**
 * views_core.js — Inti SPA (Router 0 ms, Theme Light/Dark, Modal/Drawer/Toast, Sidebar Deep Maroon),
 * Login Zero-Trust, Verifikasi QR Publik, Dashboard 3 Peran (persis referensi), dan Bantuan.
 */
(function () {
  'use strict';

  const ROLES = {
    ADMIN: 'Admin Sekolah',
    GURU_KELAS: 'Guru Kelas',
    GURU_MAPEL: 'Guru Mata Pelajaran'
  };

  const state = {
    user: null,
    boot: null,
    activeTaId: '',
    route: 'dashboard',
    sidebarCollapsed: false,
    mobileOpen: false,
    theme: 'light'
  };

  function esc(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
  }

  function fmtDateTime(iso) {
    if (!iso) return '-';
    try {
      const d = new Date(iso);
      return d.toLocaleDateString('id-ID', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
    } catch (e) { return String(iso).slice(0, 16); }
  }

  // Emblem Buku & Obor Soft Gold (identitas Premium Academic Maroon)
  function emblemSvg(size) {
    const s = size || 44;
    return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 64 64" fill="none" aria-hidden="true">' +
      '<path d="M32 8C28 15 24 20 27 26C29 29 32 30 32 30C32 30 35 29 37 26C40 20 36 15 32 8Z" fill="#D6B77A"/>' +
      '<path d="M32 14C30 18 29 21 31 24C31.5 25 32 25.5 32 25.5C32 25.5 32.5 25 33 24C35 21 34 18 32 14Z" fill="#FFF7E2"/>' +
      '<path d="M12 30C18 27 26 28 32 34C38 28 46 27 52 30V47C46 44 38 45 32 51C26 45 18 44 12 47V30Z" fill="#FFFFFF" fill-opacity="0.95"/>' +
      '<path d="M8 35C15 33 24 35 32 42C40 35 49 33 56 35V50C49 48 40 50 32 56C24 50 15 48 8 50V35Z" fill="#D6B77A" fill-opacity="0.9"/>' +
      '</svg>';
  }

  // Ikon Lucide Ringan Inline SVG (0 request eksternal)
  const IC = {
    home: '<svg class="nav-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 10.5 12 3l9 7.5"/><path d="M5 10v10h14V10"/></svg>',
    admin: '<svg class="nav-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="4" width="18" height="16" rx="2"/><path d="M7 9h10M7 13h6"/></svg>',
    book: '<svg class="nav-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    edit: '<svg class="nav-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z"/></svg>',
    users: '<svg class="nav-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
    chart: '<svg class="nav-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M3 3v18h18"/><path d="M7 16v-4M12 16V8M17 16v-6"/></svg>',
    print: '<svg class="nav-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9V2h12v7"/><path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><rect x="6" y="14" width="12" height="8"/></svg>',
    archive: '<svg class="nav-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="5" rx="1"/><path d="M4 9v10a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9"/><path d="M10 13h4"/></svg>',
    gear: '<svg class="nav-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.08a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.08a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/></svg>',
    log: '<svg class="nav-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><path d="M14 2v6h6M8 13h8M8 17h5"/></svg>',
    help: '<svg class="nav-ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><path d="M9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
    menu: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="18" x2="21" y2="18"/></svg>',
    bell: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9"><path d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.73 21a2 2 0 0 1-3.46 0"/></svg>',
    shield: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#D6B77A" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><path d="m9 12 2 2 4-4"/></svg>'
  };

  // ============================================================
  // TOAST, MODAL & DRAWER GLOBAL
  // ============================================================
  function toast(msg, type) {
    const stack = document.getElementById('toastStack');
    if (!stack) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (type || 'info');
    el.textContent = msg;
    stack.appendChild(el);
    setTimeout(() => { el.style.opacity = '0'; setTimeout(() => el.remove(), 220); }, 3400);
  }

  function openModal(title, bodyHtml, footerHtml, wide) {
    const root = document.getElementById('modalRoot');
    root.innerHTML = '<div class="modal-box ' + (wide ? 'wide' : '') + '" role="dialog" aria-modal="true">' +
      '<div class="modal-h"><h3>' + esc(title) + '</h3><button type="button" class="btn btn-sm" id="modalCloseBtn">✕</button></div>' +
      '<div class="modal-b">' + bodyHtml + '</div>' +
      (footerHtml ? '<div class="modal-f">' + footerHtml + '</div>' : '') +
      '</div>';
    root.hidden = false;
    document.getElementById('modalCloseBtn').onclick = closeModal;
    root.onclick = function (e) { if (e.target === root) closeModal(); };
  }

  function closeModal() {
    const root = document.getElementById('modalRoot');
    root.hidden = true;
    root.innerHTML = '';
  }

  function openDrawer(title, bodyHtml) {
    const root = document.getElementById('drawerRoot');
    root.innerHTML = '<div class="drawer-box" role="dialog" aria-modal="true">' +
      '<div class="modal-h"><h3>' + esc(title) + '</h3><button type="button" class="btn btn-sm" id="drawerCloseBtn">✕</button></div>' +
      '<div class="modal-b" style="flex:1;">' + bodyHtml + '</div></div>';
    root.hidden = false;
    document.getElementById('drawerCloseBtn').onclick = closeDrawer;
    root.onclick = function (e) { if (e.target === root) closeDrawer(); };
  }

  function closeDrawer() {
    const root = document.getElementById('drawerRoot');
    root.hidden = true;
    root.innerHTML = '';
  }

  // ============================================================
  // THEME MANAGEMENT (LIGHT WARM IVORY <-> DARK PLUM)
  // ============================================================
  function applyTheme(theme) {
    state.theme = theme === 'dark' ? 'dark' : 'light';
    document.documentElement.setAttribute('data-theme', state.theme);
    try { localStorage.setItem('rpd_sd_theme', state.theme); } catch (e) { /* abaikan */ }
    // Render ulang grafik jika sedang di dashboard/laporan agar warna SVG ikut berubah instan
    if (state.boot && (state.route === 'dashboard' || state.route === 'laporan')) {
      renderCurrentRoute();
    }
  }

  function toggleTheme() {
    applyTheme(state.theme === 'dark' ? 'light' : 'dark');
  }

  // ============================================================
  // NAVIGASI MENU BERBASIS 3 PERAN RBAC
  // ============================================================
  function getMenuItems(role) {
    const items = [
      { id: 'dashboard', label: 'Dashboard', ic: IC.home, roles: [ROLES.ADMIN, ROLES.GURU_KELAS, ROLES.GURU_MAPEL] },
      { id: 'master',    label: 'Administrasi', ic: IC.admin, roles: [ROLES.ADMIN] },
      { id: 'kurikulum', label: 'Bank TP & CP', ic: IC.book, roles: [ROLES.ADMIN, ROLES.GURU_KELAS, ROLES.GURU_MAPEL] },
      { id: 'nilai',     label: 'Input Nilai', ic: IC.edit, roles: [ROLES.ADMIN, ROLES.GURU_KELAS, ROLES.GURU_MAPEL] },
      { id: 'kelas',     label: 'Administrasi Kelas', ic: IC.users, roles: [ROLES.ADMIN, ROLES.GURU_KELAS] },
      { id: 'laporan',   label: 'Leger & Laporan', ic: IC.chart, roles: [ROLES.ADMIN, ROLES.GURU_KELAS, ROLES.GURU_MAPEL] },
      { id: 'rapor',     label: 'Cetak Rapor', ic: IC.print, roles: [ROLES.ADMIN, ROLES.GURU_KELAS] },
      { id: 'arsip',     label: 'Arsip Rapor', ic: IC.archive, roles: [ROLES.ADMIN, ROLES.GURU_KELAS] }
    ];
    const sys = [
      { id: 'pengaturan', label: 'Pengaturan', ic: IC.gear, roles: [ROLES.ADMIN] },
      { id: 'audit',      label: 'Audit Log', ic: IC.log, roles: [ROLES.ADMIN] },
      { id: 'bantuan',    label: 'Bantuan', ic: IC.help, roles: [ROLES.ADMIN, ROLES.GURU_KELAS, ROLES.GURU_MAPEL] }
    ];
    return {
      main: items.filter(x => x.roles.indexOf(role) > -1),
      sys: sys.filter(x => x.roles.indexOf(role) > -1)
    };
  }

  // ============================================================
  // INIT & ROUTING (TERMASUK PUBLIC QR VERIFY)
  // ============================================================
  async function init() {
    let savedTheme = 'light';
    try { savedTheme = localStorage.getItem('rpd_sd_theme') || 'light'; } catch (e) { /* abaikan */ }
    applyTheme(savedTheme);

    // 1) Cek apakah URL membawa parameter Verifikasi QR Publik (?verify=...&sig=...)
    const params = new URLSearchParams(window.location.search);
    if (params.get('verify')) {
      renderPublicVerifyPage(params.get('verify'), params.get('sig') || '');
      return;
    }

    // 2) Cek sesi login tersimpan
    const tok = API.getToken();
    const u = API.getStoredUser();
    if (!tok || !u) {
      renderLoginPage();
      return;
    }
    state.user = u;
    renderShell();
    await loadBoot(false);
  }

  async function loadBoot(force) {
    try {
      const data = await API.call('boot', { id_ta: state.activeTaId || '' }, { force: !!force, ttlMs: 60000 });
      state.boot = data;
      state.user = data.user;
      if (data.activeTa) state.activeTaId = data.activeTa.id_ta;
      updateShellChrome();
      renderCurrentRoute();
    } catch (err) {
      toast(err.message, 'danger');
      if (err.code === 401) renderLoginPage();
    }
  }

  function navigate(routeId) {
    state.route = routeId;
    state.mobileOpen = false;
    const sh = document.querySelector('.shell');
    if (sh) sh.classList.remove('mobile-open');
    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.classList.toggle('active', btn.getAttribute('data-route') === routeId);
    });
    updateShellChrome();
    renderCurrentRoute(); // 0 ms instant SPA switch!
  }

  // ============================================================
  // HALAMAN 1: LOGIN ZERO-TRUST (SPLIT PREMIUM ACADEMIC MAROON)
  // ============================================================
  function renderLoginPage(infoMsg) {
    const gasOk = !!API.getGasUrl();
    const root = document.getElementById('appRoot');
    root.innerHTML =
      '<div class="login-shell">' +
        '<div class="login-brand">' +
          '<div style="display:flex;align-items:center;gap:14px;">' + emblemSvg(50) +
            '<div><div style="font-size:20px;font-weight:800;">Rapor Digital SD</div><div style="font-size:12px;color:var(--gold);">Sistem Informasi Akademik &amp; Rapor</div></div>' +
          '</div>' +
          '<div style="position:relative;z-index:1;">' +
            '<div style="display:inline-block;padding:4px 12px;border-radius:999px;border:1px solid rgba(214,183,122,0.45);font-size:12px;color:var(--gold);margin-bottom:14px;">Kurikulum Nasional • Pembelajaran Mendalam (Deep Learning) • Kelas 1–6</div>' +
            '<h1 style="font-size:34px;font-weight:800;color:#FFF;margin-bottom:12px;">Mendidik dengan Hati,<br>Menuju Generasi Berprestasi</h1>' +
            '<p style="color:rgba(246,242,240,0.85);max-width:440px;font-size:14.5px;">Pengelolaan penilaian formatif &amp; sumatif, deskripsi capaian pembelajaran otomatis, leger nilai, hingga penerbitan rapor PDF resmi ber-QR terintegrasi dalam satu platform.</p>' +
          '</div>' +
          '<div style="font-size:12px;color:rgba(246,242,240,0.72);display:flex;gap:16px;flex-wrap:wrap;">' +
            '<span>• PBKDF2-HMAC-SHA256</span><span>• RBAC 3 Peran Ketat</span><span>• Arsip Snapshot Immutabel</span>' +
          '</div>' +
        '</div>' +
        '<div class="login-form-pane">' +
          '<div style="position:absolute;top:20px;right:20px;">' +
            '<button type="button" class="theme-pill" id="loginThemeBtn" title="Ganti Tema Terang/Gelap">☀ <span class="knob"></span> ☾</button>' +
          '</div>' +
          '<div class="login-card">' +
            '<div style="margin-bottom:22px;">' +
              '<h1 style="font-size:24px;font-weight:800;margin-bottom:4px;">Masuk ke Sistem</h1>' +
              '<div class="muted small">Gunakan akun resmi yang terdaftar oleh Admin Sekolah</div>' +
            '</div>' +
            (!gasOk ? '<div class="alert alert-warn"><div><b>Konfigurasi belum lengkap:</b> Isi <code>GAS_URL</code> pada berkas <code>js/config.js</code> dengan URL <code>/exec</code> Apps Script Anda terlebih dahulu.</div></div>' : '') +
            (infoMsg ? '<div class="alert alert-danger"><div>' + esc(infoMsg) + '</div></div>' : '') +
            '<div id="loginErrBox" class="alert alert-danger" hidden></div>' +
            '<form id="loginForm" style="display:flex;flex-direction:column;gap:14px;">' +
              '<div class="field"><label for="inUser">Username atau Email</label><input id="inUser" class="input" placeholder="contoh: admin_darurat atau budi.santoso" autocomplete="username" required></div>' +
              '<div class="field"><label for="inPass">Kata Sandi</label>' +
                '<div style="position:relative;">' +
                  '<input id="inPass" type="password" class="input" placeholder="Masukkan kata sandi" autocomplete="current-password" required style="padding-right:64px;">' +
                  '<button type="button" id="togglePwdBtn" style="position:absolute;right:8px;top:5px;height:30px;padding:0 8px;border:0;background:transparent;color:var(--muted);cursor:pointer;font-size:12px;font-weight:600;">Lihat</button>' +
                '</div>' +
              '</div>' +
              '<button type="submit" id="btnLogin" class="btn btn-primary" style="height:44px;width:100%;margin-top:4px;">Masuk</button>' +
            '</form>' +
            '<div class="muted small" style="margin-top:18px;text-align:center;">Akses dilindungi autentikasi sesi terenkripsi &amp; proteksi brute-force.</div>' +
          '</div>' +
        '</div>' +
      '</div>';

    document.getElementById('loginThemeBtn').onclick = toggleTheme;
    document.getElementById('togglePwdBtn').onclick = function () {
      const inp = document.getElementById('inPass');
      const show = inp.type === 'password';
      inp.type = show ? 'text' : 'password';
      this.textContent = show ? 'Tutup' : 'Lihat';
    };
    document.getElementById('loginForm').onsubmit = async function (e) {
      e.preventDefault();
      const btn = document.getElementById('btnLogin');
      const errBox = document.getElementById('loginErrBox');
      errBox.hidden = true;
      btn.disabled = true;
      btn.textContent = 'Memverifikasi kredensial...';
      try {
        const res = await API.call('auth.login', {
          username: document.getElementById('inUser').value.trim(),
          password: document.getElementById('inPass').value
        }, { noAuth: true });
        API.setSession(res.token, res.user);
        state.user = res.user;
        state.route = 'dashboard';
        toast('Selamat datang, ' + res.user.nama_lengkap + '!', 'ok');
        renderShell();
        await loadBoot(true);
      } catch (err) {
        errBox.textContent = err.message;
        errBox.hidden = false;
      } finally {
        btn.disabled = false;
        btn.textContent = 'Masuk';
      }
    };
  }

  // ============================================================
  // HALAMAN 11: VERIFIKASI QR PUBLIK TERBATAS (PRIVACY-SAFE)
  // ============================================================
  async function renderPublicVerifyPage(docNo, sig) {
    const root = document.getElementById('appRoot');
    root.innerHTML =
      '<div class="verify-shell"><div class="verify-card">' +
        '<div style="background:var(--maroon);color:#FFF;padding:22px;display:flex;align-items:center;gap:14px;">' +
          emblemSvg(40) +
          '<div><h2 style="color:#FFF;font-size:17px;">Verifikasi Keaslian Rapor Digital SD</h2><div style="font-size:12px;color:var(--gold);">Pengecekan Tanda Tangan Digital HMAC-SHA256</div></div>' +
        '</div>' +
        '<div id="verifyBody" style="padding:24px;"><div class="skel" style="height:120px;"></div></div>' +
      '</div></div>';

    const box = document.getElementById('verifyBody');
    try {
      const res = await API.call('rapor.verifyQr', { doc: docNo, sig: sig }, { noAuth: true, force: true });
      if (!res.valid) {
        box.innerHTML = '<div class="alert alert-danger"><div><b>Dokumen Tidak Terverifikasi</b><br>' + esc(res.message) + '</div></div>' +
          '<p class="muted small">Hubungi pihak administrasi sekolah apabila Anda merasa dokumen ini resmi.</p>';
        return;
      }
      box.innerHTML =
        '<div class="alert alert-ok"><div><b>✓ ' + esc(res.status_dokumen) + '</b></div></div>' +
        '<table class="tbl" style="margin-top:8px;"><tbody>' +
          '<tr><td class="muted">Sekolah</td><td class="fw-700">' + esc(res.sekolah) + ' (NPSN: ' + esc(res.npsn) + ')</td></tr>' +
          '<tr><td class="muted">Nomor Dokumen</td><td class="tnum fw-700">' + esc(res.nomor_dokumen) + '</td></tr>' +
          '<tr><td class="muted">Versi Arsip</td><td><span class="badge badge-gold">' + esc(res.versi) + '</span></td></tr>' +
          '<tr><td class="muted">Peserta Didik</td><td class="fw-600">' + esc(res.nama_siswa_terdaftar) + '</td></tr>' +
          '<tr><td class="muted">Kelas</td><td>' + esc(res.kelas) + '</td></tr>' +
          '<tr><td class="muted">Tahun Ajaran</td><td>' + esc(res.tahun_ajaran) + ' — Semester ' + esc(res.semester) + '</td></tr>' +
          '<tr><td class="muted">Tanggal Terbit</td><td class="tnum">' + esc(fmtDateTime(res.diterbitkan_pada)) + '</td></tr>' +
        '</tbody></table>' +
        '<p class="muted small" style="margin-top:14px;">' + esc(res.catatan_privasi) + '</p>';
    } catch (err) {
      box.innerHTML = '<div class="alert alert-danger"><div>' + esc(err.message) + '</div></div>';
    }
  }

  // ============================================================
  // SHELL APLIKASI (SIDEBAR DEEP MAROON + STICKY TOPBAR)
  // ============================================================
  function renderShell() {
    const u = state.user || {};
    const menus = getMenuItems(u.peran);
    const initials = String(u.nama_lengkap || 'U').split(' ').slice(0, 2).map(w => w[0] || '').join('').toUpperCase();

    document.getElementById('appRoot').innerHTML =
      '<div class="shell ' + (state.sidebarCollapsed ? 'collapsed' : '') + '" id="appShell">' +
        '<div class="sb-backdrop" id="sbBackdrop" hidden></div>' +
        '<aside class="sidebar">' +
          '<div class="sb-brand">' +
            '<div class="sb-emblem">' + emblemSvg(46) + '</div>' +
            '<div class="sb-title sb-text">Rapor Digital SD</div>' +
            '<div class="sb-tagline" id="sbTagline">Prestasi Hari Ini, Untuk Masa Depan</div>' +
          '</div>' +
          '<nav class="sb-nav">' +
            menus.main.map(m =>
              '<button type="button" class="nav-item ' + (state.route === m.id ? 'active' : '') + '" data-route="' + m.id + '">' +
                m.ic + '<span class="sb-text">' + esc(m.label) + '</span></button>'
            ).join('') +
            '<div class="sb-divider"></div>' +
            menus.sys.map(m =>
              '<button type="button" class="nav-item ' + (state.route === m.id ? 'active' : '') + '" data-route="' + m.id + '">' +
                m.ic + '<span class="sb-text">' + esc(m.label) + '</span></button>'
            ).join('') +
          '</nav>' +
          '<div class="sb-foot">' +
            '<div class="sb-school-card">' +
              '<div class="sb-school-name" id="sbSchoolName">Memuat Sekolah...</div>' +
              '<div class="sb-school-npsn" id="sbSchoolNpsn">NPSN : -</div>' +
            '</div>' +
          '</div>' +
        '</aside>' +
        '<div class="main-wrap">' +
          '<header class="topbar">' +
            '<div class="tb-left">' +
              '<button type="button" class="tb-toggle" id="btnToggleSb" aria-label="Toggle Sidebar">' + IC.menu + '</button>' +
              '<div style="min-width:0;">' +
                '<div class="tb-title" id="topPageTitle">Dashboard</div>' +
                '<div class="tb-sub" id="topPageSub">Selamat datang, ' + esc(u.nama_lengkap || '') + '</div>' +
              '</div>' +
            '</div>' +
            '<div class="tb-right">' +
              '<select id="topTaSelect" class="ta-select" title="Pilih Tahun Ajaran & Semester"></select>' +
              '<span id="topArchiveBadge" class="badge badge-info" hidden>Mode Arsip</span>' +
              '<button type="button" class="theme-pill" id="btnThemeToggle" title="Ganti Light / Dark Mode">☀ <span class="knob"></span> ☾</button>' +
              '<button type="button" class="tb-bell" id="btnNotif" title="Daftar Tugas & Notifikasi">' + IC.bell + '<span class="dot" id="notifCount" hidden>0</span></button>' +
              '<button type="button" class="tb-profile" id="btnProfileMenu">' +
                '<span class="tb-avatar">' + esc(initials) + '</span>' +
                '<span style="text-align:left;"><div class="tb-uname">' + esc(u.nama_lengkap || '') + '</div><div class="tb-urole">' + esc(u.peran || '') + '</div></span>' +
              '</button>' +
            '</div>' +
          '</header>' +
          '<main class="page-body" id="pageContent"><div class="skel" style="height:180px;margin-bottom:16px;"></div><div class="kpi-grid">' +
            Array(5).fill('<div class="skel" style="height:92px;"></div>').join('') +
          '</div></main>' +
        '</div>' +
      '</div>';

    document.querySelectorAll('.nav-item').forEach(btn => {
      btn.onclick = () => navigate(btn.getAttribute('data-route'));
    });

    document.getElementById('btnToggleSb').onclick = function () {
      const sh = document.getElementById('appShell');
      if (window.innerWidth <= 900) {
        state.mobileOpen = !state.mobileOpen;
        sh.classList.toggle('mobile-open', state.mobileOpen);
        document.getElementById('sbBackdrop').hidden = !state.mobileOpen;
      } else {
        state.sidebarCollapsed = !state.sidebarCollapsed;
        sh.classList.toggle('collapsed', state.sidebarCollapsed);
      }
    };
    document.getElementById('sbBackdrop').onclick = function () {
      state.mobileOpen = false;
      document.getElementById('appShell').classList.remove('mobile-open');
      this.hidden = true;
    };
    document.getElementById('btnThemeToggle').onclick = toggleTheme;
    document.getElementById('topTaSelect').onchange = async function () {
      state.activeTaId = this.value;
      API.invalidateCache();
      toast('Memuat konteks tahun ajaran...', 'info');
      await loadBoot(true);
    };
    document.getElementById('btnNotif').onclick = function () {
      const tasks = (state.boot && state.boot.dashboard && state.boot.dashboard.daftar_tugas) || [];
      openModal('Notifikasi & Tugas Anda', tasks.length
        ? '<div class="task-list">' + tasks.map(t =>
            '<button type="button" class="task-item ' + esc(t.tipe) + '" onclick="App.closeModal();App.navigate(\'' + esc(t.route || 'dashboard') + '\')">' +
              '<div><div class="task-title">' + esc(t.judul) + '</div><div class="task-sub">' + esc(t.sub) + '</div></div><span>›</span></button>'
          ).join('') + '</div>'
        : '<div class="empty-state">Semua tugas sudah tuntas.</div>',
        '<button type="button" class="btn" onclick="App.closeModal()">Tutup</button>');
    };
    document.getElementById('btnProfileMenu').onclick = openProfileModal;
  }

  function updateShellChrome() {
    const titles = {
      dashboard: 'Dashboard',
      master: 'Administrasi Master Data',
      kurikulum: 'Kurikulum, Bank TP & CP',
      nilai: 'Input & Olah Nilai',
      kelas: 'Administrasi Kelas',
      laporan: 'Leger & Laporan Akademik',
      rapor: 'Cetak & Penerbitan Rapor',
      arsip: 'Arsip Rapor Historis',
      pengaturan: 'Pengaturan, Backup & Cold Archive',
      audit: 'Audit Log Aktivitas',
      bantuan: 'Bantuan & Panduan Penggunaan'
    };
    const tEl = document.getElementById('topPageTitle');
    if (tEl) tEl.textContent = titles[state.route] || 'Rapor Digital SD';

    if (!state.boot) return;
    const idt = state.boot.identitas || {};
    const sn = document.getElementById('sbSchoolName');
    const sp = document.getElementById('sbSchoolNpsn');
    const st = document.getElementById('sbTagline');
    if (sn) sn.textContent = idt.nama_sekolah || 'SD Negeri';
    if (sp) sp.textContent = 'NPSN : ' + (idt.npsn || '-');
    if (st && idt.tagline) st.textContent = idt.tagline;

    const sel = document.getElementById('topTaSelect');
    if (sel) {
      sel.innerHTML = (state.boot.tahunAjaranList || []).map(t =>
        '<option value="' + esc(t.id_ta) + '" ' + (t.id_ta === state.activeTaId ? 'selected' : '') + '>' +
          esc(t.tahun_ajaran) + ' • ' + esc(t.semester) + (t.status_aktif === 'Aktif' ? ' (Aktif)' : ' (Arsip)') +
        '</option>'
      ).join('');
    }
    const ab = document.getElementById('topArchiveBadge');
    if (ab) ab.hidden = !state.boot.isReadOnlyArchive;

    const tasks = (state.boot.dashboard && state.boot.dashboard.daftar_tugas) || [];
    const alertCount = tasks.filter(t => t.tipe === 'danger' || t.tipe === 'warning').length;
    const nc = document.getElementById('notifCount');
    if (nc) { nc.textContent = String(alertCount); nc.hidden = alertCount === 0; }
  }

  function openProfileModal() {
    const u = state.user || {};
    openModal('Profil & Keamanan Akun',
      '<div style="display:flex;align-items:center;gap:14px;margin-bottom:16px;">' +
        '<div class="tb-avatar" style="width:52px;height:52px;font-size:18px;">' + esc((u.nama_lengkap || 'U').slice(0, 2).toUpperCase()) + '</div>' +
        '<div><div class="fw-700" style="font-size:16px;">' + esc(u.nama_lengkap) + '</div>' +
          '<span class="badge badge-maroon">' + esc(u.peran) + '</span> <span class="muted small">@' + esc(u.username) + '</span></div>' +
      '</div>' +
      (!u.isEmergency ?
        '<form id="pwdForm" style="display:flex;flex-direction:column;gap:12px;border-top:1px solid var(--border);padding-top:14px;">' +
          '<h4 style="font-size:14px;">Ubah Kata Sandi</h4>' +
          '<div class="field"><label>Kata Sandi Lama</label><input id="pwdOld" type="password" class="input" required></div>' +
          '<div class="field"><label>Kata Sandi Baru (min. 8 karakter)</label><input id="pwdNew" type="password" class="input" minlength="8" required></div>' +
          '<button type="submit" class="btn btn-primary">Perbarui Kata Sandi</button>' +
        '</form>'
        : '<div class="alert alert-info">Anda masuk menggunakan Akses Darurat Admin. Untuk mengganti sandi darurat, jalankan <code>resetAksesDarurat()</code> di editor Apps Script.</div>'),
      '<button type="button" class="btn btn-danger-outline" id="btnLogoutNow">Keluar (Logout)</button>' +
      '<button type="button" class="btn" onclick="App.closeModal()">Tutup</button>');

    const pf = document.getElementById('pwdForm');
    if (pf) {
      pf.onsubmit = async function (e) {
        e.preventDefault();
        try {
          await API.call('auth.changePassword', {
            oldPassword: document.getElementById('pwdOld').value,
            newPassword: document.getElementById('pwdNew').value
          });
          toast('Kata sandi berhasil diperbarui!', 'ok');
          closeModal();
        } catch (err) { toast(err.message, 'danger'); }
      };
    }
    document.getElementById('btnLogoutNow').onclick = async function () {
      try { await API.call('auth.logout', {}); } catch (e) { /* abaikan */ }
      API.clearSession();
      state.user = null; state.boot = null;
      closeModal();
      renderLoginPage('Anda telah berhasil keluar dari sesi.');
    };
  }

  // ============================================================
  // HALAMAN 2: ROLE-ADAPTIVE DASHBOARD (100% DATA AKTUAL)
  // ============================================================
  function renderDashboard(el) {
    if (!state.boot || !state.boot.dashboard) {
      el.innerHTML = '<div class="skel" style="height:180px;"></div>';
      return;
    }
    const d = state.boot.dashboard;
    const ta = state.boot.activeTa || {};
    const kpi = d.kpi || {};

    const hero =
      '<div class="hero-banner">' +
        '<div class="hero-left">' + emblemSvg(60) +
          '<div><div class="hero-title">Rapor Digital SD</div>' +
          '<div class="hero-sub">Kurikulum Nasional Berbasis Pembelajaran Mendalam (Deep Learning) &amp; 8 Dimensi Profil Lulusan • ' +
            esc(ta.tahun_ajaran || '-') + ' Semester ' + esc(ta.semester || '-') + '</div></div>' +
        '</div>' +
        '<div class="hero-quote"><em>Mendidik dengan Hati, Menuju Generasi Berprestasi</em>' +
          '<small>' + esc((state.boot.identitas && state.boot.identitas.nama_sekolah) || '') + '</small></div>' +
      '</div>';

    // Kartu KPI Adaptif Sesuai 3 Peran
    let kpiCards = '';
    if (d.roleView === ROLES.ADMIN) {
      kpiCards =
        '<div class="kpi-card"><div class="kpi-ic">' + IC.users + '</div><div><div class="kpi-label">Total Siswa</div><div class="kpi-val tnum">' + kpi.total_siswa + '</div><div class="kpi-meta">Peserta didik aktif</div></div></div>' +
        '<div class="kpi-card"><div class="kpi-ic">' + IC.admin + '</div><div><div class="kpi-label">Jumlah Guru</div><div class="kpi-val tnum">' + kpi.jumlah_guru + '</div><div class="kpi-meta">Akun aktif RBAC</div></div></div>' +
        '<div class="kpi-card"><div class="kpi-ic">' + IC.home + '</div><div><div class="kpi-label">Rombel</div><div class="kpi-val tnum">' + kpi.jumlah_rombel + '</div><div class="kpi-meta">Kelas 1–6</div></div></div>' +
        '<div class="kpi-card">' + Charts.miniRing(kpi.kelengkapan_nilai_pct) + '<div><div class="kpi-label">Kelengkapan Nilai</div><div class="kpi-meta">Seluruh mapel &amp; kelas</div></div></div>' +
        '<div class="kpi-card"><div class="kpi-ic">' + IC.print + '</div><div><div class="kpi-label">Rapor Terbit</div><div class="kpi-val tnum">' + kpi.rapor_terbit + ' <span class="small muted">' + kpi.rapor_terbit_pct + '%</span></div><div class="kpi-meta">dari ' + kpi.total_siswa + ' siswa</div></div></div>';
    } else if (d.roleView === ROLES.GURU_KELAS) {
      const kh = kpi.kehadiran_total || { sakit: 0, izin: 0, alpa: 0 };
      kpiCards =
        '<div class="kpi-card"><div class="kpi-ic">' + IC.users + '</div><div><div class="kpi-label">Siswa Diampu</div><div class="kpi-val tnum">' + kpi.total_siswa + '</div><div class="kpi-meta">' + esc(d.kelas_diampu ? 'Kelas ' + d.kelas_diampu.nama_rombel : 'Belum ada kelas') + '</div></div></div>' +
        '<div class="kpi-card"><div class="kpi-ic">' + IC.book + '</div><div><div class="kpi-label">Mata Pelajaran</div><div class="kpi-val tnum">' + kpi.jumlah_mapel + '</div><div class="kpi-meta">Mapel aktif kelas</div></div></div>' +
        '<div class="kpi-card">' + Charts.miniRing(kpi.kelengkapan_nilai_pct) + '<div><div class="kpi-label">Progres Penilaian</div><div class="kpi-meta">Seluruh mapel kelas</div></div></div>' +
        '<div class="kpi-card"><div class="kpi-ic">' + IC.log + '</div><div><div class="kpi-label">Rekap Absensi</div><div class="kpi-val tnum" style="font-size:18px;">S:' + kh.sakit + ' I:' + kh.izin + ' A:' + kh.alpa + '</div><div class="kpi-meta">Total semester ini</div></div></div>' +
        '<div class="kpi-card"><div class="kpi-ic">' + IC.print + '</div><div><div class="kpi-label">Rapor Terbit</div><div class="kpi-val tnum">' + kpi.rapor_terbit + ' <span class="small muted">' + kpi.rapor_terbit_pct + '%</span></div><div class="kpi-meta">dari ' + kpi.total_siswa + ' siswa</div></div></div>';
    } else {
      kpiCards =
        '<div class="kpi-card"><div class="kpi-ic">' + IC.book + '</div><div><div class="kpi-label">Penugasan Mapel</div><div class="kpi-val tnum">' + kpi.total_penugasan + '</div><div class="kpi-meta">Kelas &amp; mapel aktif</div></div></div>' +
        '<div class="kpi-card"><div class="kpi-ic">' + IC.users + '</div><div><div class="kpi-label">Siswa Dinilai</div><div class="kpi-val tnum">' + kpi.total_siswa + '</div><div class="kpi-meta">Total target penilaian</div></div></div>' +
        '<div class="kpi-card">' + Charts.miniRing(kpi.kelengkapan_nilai_pct) + '<div><div class="kpi-label">Progres Input</div><div class="kpi-meta">' + kpi.sudah_dinilai + ' selesai</div></div></div>' +
        '<div class="kpi-card"><div class="kpi-ic">' + IC.edit + '</div><div><div class="kpi-label">Belum Lengkap</div><div class="kpi-val tnum">' + kpi.belum_dinilai + '</div><div class="kpi-meta">Menunggu input nilai</div></div></div>' +
        '<div class="kpi-card"><div class="kpi-ic">' + IC.gear + '</div><div><div class="kpi-label">Status Periode</div><div style="margin-top:4px;">' + (kpi.is_locked ? '<span class="badge badge-danger">Terkunci</span>' : '<span class="badge badge-ok">Terbuka</span>') + '</div></div></div>';
    }

    // Grafik Tengah & Daftar Tugas
    let leftChartTitle = 'Statistik Siswa per Tingkat';
    let leftChartHtml = '';
    if (d.roleView === ROLES.ADMIN) {
      leftChartHtml = Charts.barChart(d.statistik_tingkat || []);
    } else if (d.roleView === ROLES.GURU_KELAS) {
      leftChartTitle = 'Progres Kelengkapan per Mapel (%)';
      leftChartHtml = Charts.barChart(d.progres_mapel || [], { max: 100, suffix: '%' });
    } else {
      leftChartTitle = 'Progres Penilaian Penugasan Anda (%)';
      leftChartHtml = Charts.barChart(d.penugasan_progres || [], { max: 100, suffix: '%' });
    }

    const donutNilaiHtml = Charts.donutChart(
      kpi.kelengkapan_nilai_pct || 0,
      'Lengkap',
      d.roleView === ROLES.GURU_MAPEL
        ? [{ label: 'Sudah Dinilai', value: kpi.sudah_dinilai || 0 }, { label: 'Belum Dinilai', value: kpi.belum_dinilai || 0 }]
        : [{ label: 'Lengkap', value: kpi.siswa_nilai_lengkap || 0 }, { label: 'Belum Lengkap', value: kpi.siswa_nilai_belum || 0 }],
      (kpi.total_siswa || 0) + ' Siswa'
    );

    const tasksHtml = (d.daftar_tugas || []).map(t =>
      '<button type="button" class="task-item ' + esc(t.tipe) + '" onclick="App.navigate(\'' + esc(t.route || 'dashboard') + '\')">' +
        '<div><div class="task-title">' + esc(t.judul) + '</div><div class="task-sub">' + esc(t.sub) + '</div></div><b>›</b></button>'
    ).join('') || '<div class="empty-state" style="padding:18px;">Tidak ada tugas tertunda.</div>';

    // Baris Bawah
    const statusRaporHtml = d.roleView !== ROLES.GURU_MAPEL
      ? Charts.donutChart(kpi.rapor_terbit_pct || 0, 'Terbit',
          [{ label: 'Sudah Terbit', value: kpi.rapor_terbit || 0 }, { label: 'Belum Terbit', value: kpi.rapor_belum || 0 }])
      : '<div class="empty-state" style="padding:18px;"><div class="fw-700">Fokus Penilaian Mapel</div><div class="small muted">Gunakan menu Input Nilai untuk mengisi nilai formatif, sumatif, dan deskripsi capaian.</div></div>';

    let midBottomCard = '';
    if (d.roleView === ROLES.ADMIN) {
      const logs = d.aktivitas_terbaru || [];
      midBottomCard =
        '<div class="card"><div class="card-h"><h3>Aktivitas Terbaru</h3><button type="button" class="btn btn-sm" onclick="App.navigate(\'audit\')">Lihat Semua →</button></div>' +
        '<div class="card-b">' + (logs.length ? '<div class="timeline">' + logs.slice(0, 5).map(l =>
          '<div class="tl-row"><span class="tl-dot"></span><span class="tl-time">' + esc(fmtDateTime(l.timestamp)) + '</span>' +
            '<div><b>' + esc(l.kategori_aksi) + '</b> pada ' + esc(l.entitas) + ' oleh <b>' + esc(l.nama_user) + '</b></div></div>'
        ).join('') + '</div>' : '<div class="muted small">Belum ada log aktivitas tercatat.</div>') + '</div></div>';
    } else if (d.roleView === ROLES.GURU_KELAS) {
      const bl = d.siswa_belum_lengkap || [];
      midBottomCard =
        '<div class="card"><div class="card-h"><h3>Siswa Belum Lengkap Nilai / Administrasi</h3><button type="button" class="btn btn-sm" onclick="App.navigate(\'rapor\')">Pre-Flight →</button></div>' +
        '<div class="card-b">' + (bl.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Nama Siswa</th><th>Kurang Mapel</th><th>Kehadiran</th></tr></thead><tbody>' +
          bl.slice(0, 6).map(s => '<tr><td class="fw-600">' + esc(s.nama_lengkap) + '</td><td><span class="badge ' + (s.kurang_mapel ? 'badge-danger' : 'badge-ok') + '">' + s.kurang_mapel + ' mapel</span></td><td>' + (s.kehadiran_terisi ? '<span class="badge badge-ok">Lengkap</span>' : '<span class="badge badge-warn">Belum</span>') + '</td></tr>').join('') +
        '</tbody></table></div>' : '<div class="alert alert-ok">Seluruh siswa di kelas Anda sudah lengkap!</div>') + '</div></div>';
    } else {
      const pp = d.penugasan_progres || [];
      midBottomCard =
        '<div class="card"><div class="card-h"><h3>Daftar Penugasan Penilaian Anda</h3><button type="button" class="btn btn-sm btn-primary" onclick="App.navigate(\'nilai\')">Input Nilai →</button></div>' +
        '<div class="card-b">' + (pp.length ? '<div class="table-wrap"><table class="tbl"><thead><tr><th>Kelas</th><th>Mata Pelajaran</th><th>Progres</th></tr></thead><tbody>' +
          pp.map(p => '<tr><td class="fw-700">' + esc(p.nama_rombel) + '</td><td>' + esc(p.nama_mapel) + '</td><td class="tnum"><span class="badge ' + (p.belum === 0 ? 'badge-ok' : 'badge-warn') + '">' + p.terisi + '/' + p.total + ' (' + p.jumlah + '%)</span></td></tr>').join('') +
        '</tbody></table></div>' : '<div class="muted small">Belum ada penugasan mapel untuk Anda pada semester ini.</div>') + '</div></div>';
    }

    el.innerHTML =
      hero +
      '<div class="kpi-grid">' + kpiCards + '</div>' +
      '<div class="dash-mid">' +
        '<div class="card"><div class="card-h card-h-maroon"><h3>' + esc(leftChartTitle) + '</h3><span class="badge badge-gold">' + esc(ta.semester || '') + '</span></div><div class="card-b">' + leftChartHtml + '</div></div>' +
        '<div class="card"><div class="card-h card-h-maroon"><h3>Progres Pengisian Nilai</h3></div><div class="card-b">' + donutNilaiHtml + '</div></div>' +
        '<div class="card"><div class="card-h card-h-maroon"><h3>Daftar Tugas Anda</h3></div><div class="card-b"><div class="task-list">' + tasksHtml + '</div></div></div>' +
      '</div>' +
      '<div class="dash-bot">' +
        '<div class="card"><div class="card-h"><h3>Status Rapor</h3></div><div class="card-b">' + statusRaporHtml + '</div></div>' +
        midBottomCard +
        '<div class="guide-card">' +
          '<div style="display:flex;align-items:center;gap:12px;">' + IC.shield +
            '<div><div style="font-weight:800;font-size:16px;">Rapor Digital SD</div><div style="font-size:12px;color:var(--gold);">Aman, Akurat, dan Terpercaya</div></div>' +
          '</div>' +
          '<p style="font-size:12.5px;color:rgba(246,242,240,0.88);margin:0;">Panduan lengkap input nilai, deskripsi capaian otomatis, cetak rapor A4/F4, hingga pengarsipan historis.</p>' +
          '<div><button type="button" class="btn btn-gold-outline btn-sm" onclick="App.navigate(\'bantuan\')">Lihat Panduan →</button></div>' +
        '</div>' +
      '</div>';
  }

  // ============================================================
  // HALAMAN BANTUAN & PANDUAN PENGGUNAAN
  // ============================================================
  function renderBantuan(el) {
    el.innerHTML =
      '<div class="card" style="margin-bottom:16px;"><div class="card-h card-h-maroon"><h3>Panduan Alur Kerja Semester — Rapor Digital SD</h3></div>' +
      '<div class="card-b"><div class="form-grid">' +
        '<div class="card"><div class="card-b"><h4 style="color:var(--maroon-ink);margin-bottom:8px;">1. Admin Sekolah</h4><ol class="small muted" style="padding-left:18px;margin:0;display:grid;gap:6px;">' +
          '<li>Lengkapi Identitas Sekolah, Kepala Sekolah, logo &amp; tanda tangan di menu <b>Pengaturan</b>.</li>' +
          '<li>Aktifkan Tahun Ajaran &amp; Semester, buat Rombel (Kelas 1–6), dan impor/input data Guru serta Siswa.</li>' +
          '<li>Atur Penugasan Guru, struktur Mapel per kelas, Bank CP/TP, serta Konfigurasi Bobot Penilaian.</li>' +
          '<li>Kunci periode penilaian setelah batas input; buka kunci beralasan tercatat otomatis di <b>Audit Log</b>.</li></ol></div></div>' +
        '<div class="card"><div class="card-b"><h4 style="color:var(--maroon-ink);margin-bottom:8px;">2. Guru Kelas &amp; Guru Mata Pelajaran</h4><ol class="small muted" style="padding-left:18px;margin:0;display:grid;gap:6px;">' +
          '<li>Kelola Tujuan Pembelajaran (TP) pada menu <b>Bank TP &amp; CP</b> beserta tahapan Pembelajaran Mendalam (<i>Memahami, Mengaplikasi, Merefleksi</i>) dan dimensi profilnya.</li>' +
          '<li>Masukkan nilai Formatif (tahap <i>Mulai Berkembang–Mahir</i>) &amp; Sumatif di <b>Input Nilai</b> (mode Tabel Massal atau Individual).</li>' +
          '<li>Tinjau atau sunting deskripsi capaian bernada positif otomatis sesuai perkembangan tiap peserta didik.</li>' +
          '<li>Wali Kelas melengkapi Kehadiran, Kokurikuler (<b>8 Dimensi Profil Lulusan</b> / G7KAIH / Lintas Disiplin), Ekskul, Catatan &amp; Kenaikan Kelas lalu menerbitkan Rapor PDF (A4/F4).</li></ol></div></div>' +
      '</div></div></div>' +
      '<div class="card"><div class="card-h"><h3>Unduh Template Impor CSV Resmi</h3></div><div class="card-b toolbar-group">' +
        '<button type="button" class="btn btn-outline" id="dlTplSiswa">Unduh Template CSV Siswa</button>' +
        '<button type="button" class="btn btn-outline" id="dlTplGuru">Unduh Template CSV Guru</button>' +
      '</div></div>';

    document.getElementById('dlTplSiswa').onclick = () => API.exportCSV('Template_Siswa_RaporSD.csv',
      ['nis', 'nisn', 'nama_lengkap', 'jenis_kelamin', 'tempat_lahir', 'tanggal_lahir', 'agama', 'alamat', 'nama_ayah', 'nama_ibu', 'no_hp_ortu', 'nama_rombel'],
      [['2026001', '0151234567', 'Ahmad Fauzan', 'L', 'Bandung', '2016-05-12', 'Islam', 'Jl. Melati No. 5', 'Budi', 'Siti', '081234567890', '4A']]);
    document.getElementById('dlTplGuru').onclick = () => API.exportCSV('Template_Guru_RaporSD.csv',
      ['nip_nuptk', 'nama_lengkap', 'gelar_depan', 'gelar_belakang', 'email', 'username', 'peran'],
      [['198504122010011005', 'Budi Santoso', '', 'S.Pd.', 'budi@sekolah.sch.id', 'budi.santoso', 'Guru Kelas']]);
  }

  // ============================================================
  // ROUTER UTAMA (DELEGASI KE MODUL VIEW)
  // ============================================================
  function renderCurrentRoute() {
    const el = document.getElementById('pageContent');
    if (!el) return;
    switch (state.route) {
      case 'dashboard':  return renderDashboard(el);
      case 'master':     return window.ViewsMaster.renderMaster(el);
      case 'kurikulum':  return window.ViewsMaster.renderKurikulum(el);
      case 'nilai':      return window.ViewsNilai.renderInputNilai(el);
      case 'kelas':      return window.ViewsNilai.renderAdminKelas(el);
      case 'laporan':    return window.ViewsRapor.renderLaporan(el);
      case 'rapor':      return window.ViewsRapor.renderCetakRapor(el);
      case 'arsip':      return window.ViewsRapor.renderArsip(el);
      case 'pengaturan': return window.ViewsSistem.renderPengaturan(el);
      case 'audit':      return window.ViewsSistem.renderAuditLog(el);
      case 'bantuan':    return renderBantuan(el);
      default:           return renderDashboard(el);
    }
  }

  function getDeepLearningMeta() {
    if (state.boot && state.boot.deepLearningMeta) return state.boot.deepLearningMeta;
    return {
      dimensiProfil: [
        'Keimanan dan Ketakwaan terhadap Tuhan YME', 'Kewargaan', 'Penalaran Kritis',
        'Kreativitas', 'Kolaborasi', 'Kemandirian', 'Kesehatan', 'Komunikasi'
      ],
      pengalamanBelajar: ['Memahami', 'Mengaplikasi', 'Merefleksi'],
      tahapPerkembangan: ['Mulai Berkembang', 'Berkembang', 'Cakap', 'Mahir'],
      jalurKokurikuler: [
        'Lintas Disiplin Ilmu',
        'Gerakan 7 Kebiasaan Anak Indonesia Hebat (G7KAIH)',
        'Kegiatan Kokurikuler Lainnya'
      ]
    };
  }

  window.App = {
    ROLES, state, esc, fmtDateTime, IC, getDeepLearningMeta,
    toast, openModal, closeModal, openDrawer, closeDrawer,
    init, loadBoot, navigate, toggleTheme,
    onSessionExpired: function (msg) {
      state.user = null; state.boot = null;
      renderLoginPage(msg || 'Sesi berakhir. Silakan masuk kembali.');
    }
  };
})();
