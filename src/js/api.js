/**
 * FlipPlay — Shared API Client, Auth Session Helpers, Cross-Tab Sync, & UI Utilities
 */

let isHandlingSessionExpiry = false;
let isLoggingOut = false;

/**
 * Melakukan sanitasi string HTML untuk mencegah XSS saat merender data ke DOM.
 * @param {unknown} str
 * @returns {string}
 */
function escapeHtml(str) {
  if (str === null || str === undefined) {
    return '';
  }

  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

/**
 * Menghapus seluruh data autentikasi FlipPlay dari localStorage.
 */
function clearAuthStorage() {
  localStorage.removeItem('token');
  localStorage.removeItem('userRole');
  localStorage.removeItem('userName');
  localStorage.removeItem('userId');
}

/**
 * Mengarahkan ke halaman target menggunakan replace() agar halaman terproteksi tidak tersimpan di riwayat Back.
 * @param {string} pageFile
 */
function replaceLocation(pageFile) {
  const targetUrl = new URL(pageFile, window.location.href).href;
  window.location.replace(targetUrl);
}

/**
 * Memeriksa nama file halaman yang sedang dibuka saat ini.
 * @returns {string}
 */
function getCurrentPageName() {
  const path = window.location.pathname || '';
  const segment = path.split('/').pop() || 'index.html';
  return segment.toLowerCase();
}

/**
 * Menghapus sesi autentikasi lokal saat token kedaluwarsa (401) dan mengarahkan ke login.
 */
function handleExpiredSession() {
  if (isHandlingSessionExpiry) {
    return;
  }
  isHandlingSessionExpiry = true;

  clearAuthStorage();
  sessionStorage.setItem('auth_notice', 'Sesi kamu telah berakhir, silakan login kembali.');
  sessionStorage.setItem('auth_notice_type', 'warning');

  if (getCurrentPageName() !== 'login.html') {
    replaceLocation('login.html');
  }
}

/**
 * Wrapper fetch terpusat dengan injeksi Bearer token, penanganan server offline, dan 401 redirect.
 * @param {string} endpoint
 * @param {RequestInit} options
 * @returns {Promise<any>}
 */
async function apiFetch(endpoint, options = {}) {
  const token = localStorage.getItem('token');
  const headers = {
    Accept: 'application/json',
    ...(options.headers || {}),
  };

  if (!(options.body instanceof FormData) && options.body && !headers['Content-Type']) {
    headers['Content-Type'] = 'application/json';
  }

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  let response;
  try {
    response = await fetch(`${API_BASE_URL}${endpoint}`, {
      ...options,
      headers,
    });
  } catch (networkErr) {
    const err = new Error('Tidak dapat terhubung ke server. Pastikan backend berjalan.');
    err.status = 0;
    err.isNetworkError = true;
    err.body = null;
    throw err;
  }

  if (response.status === 401 && !endpoint.startsWith('/auth/login')) {
    handleExpiredSession();
    throw new Error('Sesi berakhir, silakan login ulang.');
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    const error = new Error(
      (errorBody && errorBody.message) ? errorBody.message : `Permintaan gagal (${response.status})`
    );
    error.status = response.status;
    error.body = errorBody;
    throw error;
  }

  if (response.status === 204) {
    return null;
  }

  return response.json();
}

/**
 * Menghapus seluruh pesan error validasi per field di dalam form.
 * @param {HTMLFormElement} form
 */
function clearFieldErrors(form) {
  if (!form) {
    return;
  }

  form.querySelectorAll('[data-field-error]').forEach((el) => {
    el.textContent = '';
    el.classList.add('hidden');
  });

  form.querySelectorAll('input, select, textarea').forEach((input) => {
    input.classList.remove('border-[#E50914]', 'focus:border-[#E50914]');
  });
}

/**
 * Menampilkan pesan error validasi (422) ke elemen #error-{field}.
 * @param {HTMLFormElement} form
 * @param {Record<string, string[] | string>} errors
 */
function showFieldErrors(form, errors) {
  if (!form || !errors) {
    return;
  }

  Object.entries(errors).forEach(([field, messages]) => {
    const message = Array.isArray(messages) ? messages[0] : String(messages);
    const errorEl = form.querySelector(`#error-${field}`) || document.getElementById(`error-${field}`);

    if (errorEl) {
      errorEl.textContent = message;
      errorEl.classList.remove('hidden');
    }

    const inputEl = form.querySelector(`[name="${field}"]`) || document.getElementById(field);
    if (inputEl) {
      inputEl.classList.add('border-[#E50914]', 'focus:border-[#E50914]');
    }
  });
}

/**
 * Mengakhiri sesi pengguna melalui endpoint /auth/logout, membersihkan localStorage, dan replace ke login.
 */
async function logout() {
  if (isLoggingOut) {
    return;
  }
  isLoggingOut = true;

  document.querySelectorAll('[data-nav-logout]').forEach((btn) => {
    btn.disabled = true;
  });

  const currentToken = localStorage.getItem('token');

  try {
    if (currentToken) {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${currentToken}`,
        },
      });
    }
  } catch (err) {
    // Tetap lanjutkan pembersihan sesi lokal meski server tidak terjangkau
  } finally {
    clearAuthStorage();
    sessionStorage.setItem('auth_notice', 'Kamu telah berhasil keluar dari FlipPlay.');
    sessionStorage.setItem('auth_notice_type', 'success');
    replaceLocation('login.html');
  }
}

/**
 * Memperbarui navigasi desktop dan mobile berdasarkan status login & role di localStorage.
 */
function renderNavigation() {
  const token = localStorage.getItem('token');
  const userRole = localStorage.getItem('userRole') || 'user';
  const userName = localStorage.getItem('userName') || 'Pengguna';
  const isLoggedIn = Boolean(token);
  const isCreator = isLoggedIn && userRole === 'creator';

  document.querySelectorAll('[data-nav-guest]').forEach((el) => {
    el.classList.toggle('hidden', isLoggedIn);
  });

  document.querySelectorAll('[data-nav-user]').forEach((el) => {
    el.classList.toggle('hidden', !isLoggedIn);
  });

  document.querySelectorAll('[data-nav-creator]').forEach((el) => {
    el.classList.toggle('hidden', !isCreator);
  });

  document.querySelectorAll('[data-nav-username]').forEach((el) => {
    el.textContent = userName;
  });

  document.querySelectorAll('[data-nav-role]').forEach((el) => {
    el.textContent = userRole === 'creator' ? 'Creator' : 'Member';
    if (userRole === 'creator') {
      el.className = 'px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-[#E50914]/15 text-[#FF4D56] border border-[#E50914]/35';
    } else {
      el.className = 'px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-white/[0.06] text-zinc-300 border border-white/10';
    }
  });

  document.querySelectorAll('[data-nav-logout]').forEach((btn) => {
    if (!btn.dataset.logoutBound) {
      btn.dataset.logoutBound = 'true';
      btn.addEventListener('click', () => {
        logout();
      });
    }
  });
}

/**
 * Menyinkronkan status login, role, dan route guard saat localStorage berubah di tab browser lain.
 */
function initCrossTabAuthSync() {
  window.addEventListener('storage', (e) => {
    const relevantKeys = ['token', 'userRole', 'userName', 'userId'];
    if (e.key !== null && !relevantKeys.includes(e.key)) {
      return;
    }

    const currentPage = getCurrentPageName();
    const token = localStorage.getItem('token');
    const role = localStorage.getItem('userRole');

    renderNavigation();

    if (currentPage === 'creator-studio.html') {
      if (!token) {
        document.body.style.visibility = 'hidden';
        sessionStorage.setItem('auth_notice', 'Sesi kamu telah berakhir di tab lain. Silakan login kembali.');
        sessionStorage.setItem('auth_notice_type', 'warning');
        replaceLocation('login.html');
        return;
      }

      if (role !== 'creator') {
        document.body.style.visibility = 'hidden';
        sessionStorage.setItem('auth_notice', 'Akses ditolak: Creator Studio hanya untuk role creator.');
        sessionStorage.setItem('auth_notice_type', 'warning');
        replaceLocation('login.html');
        return;
      }

      if (e.key === 'token') {
        window.location.reload();
      }
      return;
    }

    if ((currentPage === 'login.html' || currentPage === 'register.html') && token) {
      replaceLocation(role === 'creator' ? 'creator-studio.html' : 'index.html');
      return;
    }

    window.dispatchEvent(new CustomEvent('flipplay:auth-changed'));
  });
}

/**
 * Menginisialisasi toggle menu hamburger pada layar mobile.
 */
function initMobileNavigation() {
  const btn = document.getElementById('mobile-menu-btn');
  const menu = document.getElementById('mobile-menu');
  const iconOpen = document.getElementById('hamburger-icon-open');
  const iconClose = document.getElementById('hamburger-icon-close');

  if (!btn || !menu || btn.dataset.menuBound) {
    return;
  }

  btn.dataset.menuBound = 'true';

  const closeMenu = () => {
    menu.classList.add('hidden');
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-label', 'Buka menu navigasi');
    if (iconOpen) iconOpen.classList.remove('hidden');
    if (iconClose) iconClose.classList.add('hidden');
  };

  btn.addEventListener('click', () => {
    const isExpanded = btn.getAttribute('aria-expanded') === 'true';
    const nextState = !isExpanded;
    btn.setAttribute('aria-expanded', String(nextState));

    if (nextState) {
      menu.classList.remove('hidden');
      if (iconOpen) iconOpen.classList.add('hidden');
      if (iconClose) iconClose.classList.remove('hidden');
      btn.setAttribute('aria-label', 'Tutup menu navigasi');
    } else {
      closeMenu();
    }
  });

  menu.querySelectorAll('a, button').forEach((item) => {
    item.addEventListener('click', closeMenu);
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape' && btn.getAttribute('aria-expanded') === 'true') {
      closeMenu();
      btn.focus();
    }
  });
}

/**
 * Mengubah navbar transparan di hero menjadi gelap pekat saat halaman di-scroll.
 */
function initStickyHeader() {
  const header = document.getElementById('main-header');
  if (!header || header.dataset.stickyTransparent !== 'true') {
    return;
  }

  const updateHeader = () => {
    const scrolled = window.scrollY > 24;
    header.classList.toggle('bg-[#0B0B0D]/95', scrolled);
    header.classList.toggle('backdrop-blur-md', scrolled);
    header.classList.toggle('border-white/[0.06]', scrolled);
    header.classList.toggle('bg-gradient-to-b', !scrolled);
    header.classList.toggle('from-[#0B0B0D]/90', !scrolled);
    header.classList.toggle('to-transparent', !scrolled);
    header.classList.toggle('border-transparent', !scrolled);
  };

  updateHeader();
  window.addEventListener('scroll', updateHeader, { passive: true });
}

/**
 * Menampilkan Toast Notification global di pojok kanan bawah layar.
 * @param {string} message
 * @param {'success' | 'error' | 'info'} type
 */
function showToast(message, type = 'success') {
  if (!message) {
    return;
  }

  let container = document.getElementById('toast-container');
  if (!container) {
    container = document.createElement('div');
    container.id = 'toast-container';
    container.setAttribute('aria-live', 'polite');
    container.setAttribute('aria-atomic', 'false');
    container.className = 'fixed bottom-4 right-4 sm:bottom-6 sm:right-6 z-[120] flex flex-col gap-2.5 w-[calc(100vw-2rem)] sm:w-80 max-w-sm pointer-events-none';
    document.body.appendChild(container);
  }

  const stylesByType = {
    success: {
      border: 'border-l-emerald-500',
      iconColor: 'text-emerald-400',
      icon: '<svg class="w-4 h-4 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"/></svg>',
    },
    error: {
      border: 'border-l-[#E50914]',
      iconColor: 'text-[#FF4D56]',
      icon: '<svg class="w-4 h-4 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"/></svg>',
    },
    info: {
      border: 'border-l-sky-400',
      iconColor: 'text-sky-400',
      icon: '<svg class="w-4 h-4 shrink-0 mt-0.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z"/></svg>',
    },
  };

  const config = stylesByType[type] || stylesByType.info;

  const toast = document.createElement('div');
  toast.setAttribute('role', type === 'error' ? 'alert' : 'status');
  toast.className = `fp-toast pointer-events-auto cursor-pointer bg-[#141417] border border-white/[0.08] border-l-4 ${config.border} rounded-xl px-4 py-3 shadow-2xl flex items-start gap-3 text-xs sm:text-sm text-zinc-100`;

  const iconWrap = document.createElement('span');
  iconWrap.className = config.iconColor;
  iconWrap.innerHTML = config.icon;

  const textEl = document.createElement('p');
  textEl.className = 'flex-1 leading-snug break-words';
  textEl.textContent = String(message);

  toast.appendChild(iconWrap);
  toast.appendChild(textEl);
  container.appendChild(toast);

  let dismissed = false;
  const dismiss = () => {
    if (dismissed) {
      return;
    }
    dismissed = true;
    clearTimeout(autoTimer);
    toast.classList.remove('fp-toast-show');
    toast.classList.add('fp-toast-hide');
    setTimeout(() => {
      if (toast.parentNode) {
        toast.remove();
      }
    }, 240);
  };

  toast.addEventListener('click', dismiss);

  requestAnimationFrame(() => {
    toast.classList.add('fp-toast-show');
  });

  const autoTimer = setTimeout(dismiss, 3200);
}

/**
 * Menghasilkan fallback path gambar lokal jika cover_url tidak tersedia.
 * @param {string | null | undefined} coverImage
 * @returns {string}
 */
function getFallbackCoverPath(coverImage) {
  if (coverImage && String(coverImage).startsWith('assets/')) {
    return String(coverImage);
  }
  return 'assets/images/anime-cover.png';
}

initCrossTabAuthSync();

document.addEventListener('DOMContentLoaded', () => {
  renderNavigation();
  initMobileNavigation();
  initStickyHeader();
});
