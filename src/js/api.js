/**
 * FlipPlay — Shared API Client, Auth Session Helpers, & UI Utilities
 */

/**
 * Melakukan sanitasi string HTML untuk mencegah serangan XSS saat merender data ke DOM.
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
 * Menghapus sesi autentikasi lokal saat token kedaluwarsa (401) dan mengarahkan ke login.
 */
function handleExpiredSession() {
  localStorage.removeItem('token');
  localStorage.removeItem('userRole');
  localStorage.removeItem('userName');
  localStorage.removeItem('userId');
  sessionStorage.setItem('auth_notice', 'Sesi kamu telah berakhir, silakan login kembali.');
  sessionStorage.setItem('auth_notice_type', 'warning');
  window.location.href = 'login.html';
}

/**
 * Wrapper fetch terpusat dengan injeksi JWT Bearer token dan penanganan error HTTP.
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

  const response = await fetch(`${API_BASE_URL}${endpoint}`, {
    ...options,
    headers,
  });

  if (response.status === 401 && !endpoint.startsWith('/auth/login')) {
    handleExpiredSession();
    throw new Error('Sesi berakhir, silakan login ulang.');
  }

  if (!response.ok) {
    const errorBody = await response.json().catch(() => null);
    const error = new Error(
      (errorBody && errorBody.message) ? errorBody.message : `Permintaan gagal (HTTP ${response.status})`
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
    input.classList.remove('border-rose-500', 'focus:border-rose-500');
  });
}

/**
 * Menampilkan pesan error validasi Laravel (422) ke elemen #error-{field}.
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
      inputEl.classList.add('border-rose-500', 'focus:border-rose-500');
    }
  });
}

/**
 * Mengakhiri sesi pengguna melalui endpoint /auth/logout dan membersihkan localStorage.
 */
async function logout() {
  try {
    if (localStorage.getItem('token')) {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${localStorage.getItem('token')}`,
        },
      });
    }
  } catch (err) {
    // Tetap lanjutkan pembersihan sesi lokal meski server tidak terjangkau
  } finally {
    localStorage.removeItem('token');
    localStorage.removeItem('userRole');
    localStorage.removeItem('userName');
    localStorage.removeItem('userId');
    sessionStorage.setItem('auth_notice', 'Kamu telah berhasil logout dari FlipPlay.');
    sessionStorage.setItem('auth_notice_type', 'success');
    window.location.href = 'login.html';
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
    el.textContent = userRole === 'creator' ? 'Creator' : 'User';
    if (userRole === 'creator') {
      el.className = 'px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-amber-500/20 text-amber-300 border border-amber-500/30';
    } else {
      el.className = 'px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wide bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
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
 * Menghasilkan fallback path gambar lokal untuk aset seed jika cover_url backend tidak tersedia.
 * @param {string | null | undefined} coverImage
 * @returns {string}
 */
function getFallbackCoverPath(coverImage) {
  if (coverImage && String(coverImage).startsWith('assets/')) {
    return String(coverImage);
  }
  return 'assets/images/anime-cover.png';
}

document.addEventListener('DOMContentLoaded', () => {
  renderNavigation();
  initMobileNavigation();
});
