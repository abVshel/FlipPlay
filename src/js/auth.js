/**
 * FlipPlay — Controller Halaman Autentikasi (login.html & register.html)
 */

(function () {
  'use strict';

  let isSubmittingAuth = false;

  /**
   * Jika user sudah memiliki token valid saat membuka login.html / register.html,
   * arahkan otomatis ke halaman sesuai role asli dari server menggunakan replace().
   */
  async function redirectIfAlreadyAuthenticated() {
    const token = localStorage.getItem('token');
    if (!token) {
      return false;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/auth/me`, {
        method: 'GET',
        headers: {
          Accept: 'application/json',
          Authorization: `Bearer ${token}`,
        },
      });

      if (!response.ok) {
        if (response.status === 401) {
          clearAuthStorage();
          renderNavigation();
        }
        return false;
      }

      const payload = await response.json().catch(() => null);
      const user = (payload && (payload.data || payload.user)) || null;

      if (!user) {
        clearAuthStorage();
        renderNavigation();
        return false;
      }

      localStorage.setItem('userRole', user.role || 'user');
      localStorage.setItem('userName', user.name || 'Pengguna');
      if (user.id !== undefined && user.id !== null) {
        localStorage.setItem('userId', String(user.id));
      }

      replaceLocation(user.role === 'creator' ? 'creator-studio.html' : 'index.html');
      return true;
    } catch (err) {
      // Jika server sedang offline, biarkan pengguna tetap di halaman login/register
      return false;
    }
  }

  /**
   * Menampilkan flash notification dari sessionStorage pada halaman login.
   */
  function renderAuthNotice() {
    const noticeBox = document.getElementById('auth-notice');
    const noticeMessage = document.getElementById('auth-notice-message');
    const message = sessionStorage.getItem('auth_notice');
    const type = sessionStorage.getItem('auth_notice_type') || 'warning';

    if (!noticeBox || !noticeMessage || !message) {
      return;
    }

    sessionStorage.removeItem('auth_notice');
    sessionStorage.removeItem('auth_notice_type');

    noticeMessage.textContent = message;
    noticeBox.classList.remove('hidden');

    if (type === 'success') {
      noticeBox.className = 'rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs sm:text-sm text-emerald-300 flex items-start gap-2.5';
    } else {
      noticeBox.className = 'rounded-xl border border-[#E50914]/40 bg-[#E50914]/10 px-4 py-3 text-xs sm:text-sm text-red-200 flex items-start gap-2.5';
    }
  }

  /**
   * Menampilkan pesan error umum pada form login/register.
   * @param {HTMLElement | null} box
   * @param {string} message
   */
  function showFormError(box, message) {
    if (!box) {
      return;
    }
    box.textContent = message;
    box.classList.remove('hidden');
  }

  /**
   * Mengatur tombol isi cepat untuk akun demo di halaman login.
   * @param {HTMLFormElement} form
   */
  function setupDemoAccountFill(form) {
    document.querySelectorAll('[data-demo-email]').forEach((btn) => {
      btn.addEventListener('click', () => {
        if (isSubmittingAuth) {
          return;
        }
        const email = btn.getAttribute('data-demo-email') || '';
        const password = btn.getAttribute('data-demo-password') || 'password123';
        if (form.email) form.email.value = email;
        if (form.password) form.password.value = password;
        clearFieldErrors(form);
        if (form.email) form.email.focus();
      });
    });
  }

  /**
   * Mengatur logika submit form login dengan proteksi double-submit & reset state bersih.
   */
  function setupLoginForm() {
    const form = document.getElementById('login-form');
    if (!form) {
      return;
    }

    renderAuthNotice();
    setupDemoAccountFill(form);

    const formErrorBox = document.getElementById('form-error');
    const submitBtn = document.getElementById('submit-btn');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmittingAuth) {
        return;
      }

      clearFieldErrors(form);
      if (formErrorBox) {
        formErrorBox.textContent = '';
        formErrorBox.classList.add('hidden');
      }

      const email = (form.email.value || '').trim();
      const password = form.password.value || '';

      isSubmittingAuth = true;
      const originalLabel = submitBtn ? submitBtn.textContent : 'Masuk';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Memproses...';
      }

      try {
        const response = await fetch(`${API_BASE_URL}/auth/login`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ email, password }),
        });

        const result = await response.json().catch(() => null);

        if (!response.ok) {
          if (response.status === 422 && result && result.errors) {
            showFieldErrors(form, result.errors);
          } else {
            showFormError(
              formErrorBox,
              (result && result.message) ? result.message : 'Email atau password tidak valid.'
            );
          }
          return;
        }

        if (!result || !result.token || !result.user) {
          showFormError(formErrorBox, 'Gagal memproses sesi masuk.');
          return;
        }

        // Bersihkan seluruh state auth lama sebelum menyimpan sesi akun baru
        localStorage.clear();
        localStorage.setItem('token', result.token);
        localStorage.setItem('userRole', result.user.role || 'user');
        localStorage.setItem('userName', result.user.name || 'Pengguna');
        if (result.user.id !== undefined && result.user.id !== null) {
          localStorage.setItem('userId', String(result.user.id));
        }

        replaceLocation(result.user.role === 'creator' ? 'creator-studio.html' : 'index.html');
      } catch (err) {
        showFormError(
          formErrorBox,
          'Tidak dapat terhubung ke server. Pastikan backend berjalan.'
        );
      } finally {
        isSubmittingAuth = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalLabel;
        }
      }
    });
  }

  /**
   * Mengatur logika submit form registrasi dengan proteksi double-submit.
   */
  function setupRegisterForm() {
    const form = document.getElementById('register-form');
    if (!form) {
      return;
    }

    const formErrorBox = document.getElementById('form-error');
    const submitBtn = document.getElementById('submit-btn');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (isSubmittingAuth) {
        return;
      }

      clearFieldErrors(form);
      if (formErrorBox) {
        formErrorBox.textContent = '';
        formErrorBox.classList.add('hidden');
      }

      const payload = {
        name: (form.name.value || '').trim(),
        email: (form.email.value || '').trim(),
        password: form.password.value || '',
        role: form.role ? form.role.value : 'user',
      };

      isSubmittingAuth = true;
      const originalLabel = submitBtn ? submitBtn.textContent : 'Daftar';
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Mendaftar...';
      }

      try {
        const response = await fetch(`${API_BASE_URL}/auth/register`, {
          method: 'POST',
          headers: {
            Accept: 'application/json',
            'Content-Type': 'application/json',
          },
          body: JSON.stringify(payload),
        });

        const result = await response.json().catch(() => null);

        if (!response.ok) {
          if (response.status === 422 && result && result.errors) {
            showFieldErrors(form, result.errors);
          } else {
            showFormError(
              formErrorBox,
              (result && result.message) ? result.message : 'Registrasi gagal diproses.'
            );
          }
          return;
        }

        sessionStorage.setItem(
          'auth_notice',
          'Akun berhasil dibuat. Silakan masuk menggunakan email dan password kamu.'
        );
        sessionStorage.setItem('auth_notice_type', 'success');
        replaceLocation('login.html');
      } catch (err) {
        showFormError(
          formErrorBox,
          'Tidak dapat terhubung ke server. Pastikan backend berjalan.'
        );
      } finally {
        isSubmittingAuth = false;
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalLabel;
        }
      }
    });
  }

  // Tangani BFCache saat user menekan Back/Forward ke login.html / register.html
  window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
      redirectIfAlreadyAuthenticated();
    }
  });

  document.addEventListener('DOMContentLoaded', async () => {
    const redirected = await redirectIfAlreadyAuthenticated();
    if (redirected) {
      return;
    }

    setupLoginForm();
    setupRegisterForm();
  });
})();
