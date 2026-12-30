/**
 * FlipPlay — Controller Halaman Autentikasi (login.html & register.html)
 */

(function () {
  'use strict';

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
      noticeBox.className = 'rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 text-xs sm:text-sm text-emerald-200 flex items-start gap-2.5';
    } else {
      noticeBox.className = 'rounded-xl border border-amber-500/40 bg-amber-500/10 px-4 py-3 text-xs sm:text-sm text-amber-200 flex items-start gap-2.5';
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
   * Mengatur logika submit form login.
   */
  function setupLoginForm() {
    const form = document.getElementById('login-form');
    if (!form) {
      return;
    }

    renderAuthNotice();

    const formErrorBox = document.getElementById('form-error');
    const submitBtn = document.getElementById('submit-btn');

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      clearFieldErrors(form);
      if (formErrorBox) {
        formErrorBox.textContent = '';
        formErrorBox.classList.add('hidden');
      }

      const email = (form.email.value || '').trim();
      const password = form.password.value || '';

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
          showFormError(formErrorBox, 'Respons login dari server tidak valid.');
          return;
        }

        localStorage.setItem('token', result.token);
        localStorage.setItem('userRole', result.user.role || 'user');
        localStorage.setItem('userName', result.user.name || 'Pengguna');
        if (result.user.id !== undefined && result.user.id !== null) {
          localStorage.setItem('userId', String(result.user.id));
        }

        if (result.user.role === 'creator') {
          window.location.href = 'creator-studio.html';
        } else {
          window.location.href = 'index.html';
        }
      } catch (err) {
        showFormError(
          formErrorBox,
          'Tidak dapat terhubung ke server FlipPlay API. Pastikan backend Laravel sedang berjalan.'
        );
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalLabel;
        }
      }
    });
  }

  /**
   * Mengatur logika submit form registrasi.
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

      const originalLabel = submitBtn ? submitBtn.textContent : 'Daftar Akun';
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
          'Registrasi berhasil! Silakan login dengan akun yang baru dibuat.'
        );
        sessionStorage.setItem('auth_notice_type', 'success');
        window.location.href = 'login.html';
      } catch (err) {
        showFormError(
          formErrorBox,
          'Tidak dapat terhubung ke server FlipPlay API. Pastikan backend Laravel sedang berjalan.'
        );
      } finally {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = originalLabel;
        }
      }
    });
  }

  document.addEventListener('DOMContentLoaded', () => {
    setupLoginForm();
    setupRegisterForm();
  });
})();
