/**
 * FlipPlay — Controller Creator Studio (creator-studio.html)
 * Melindungi halaman khusus role 'creator' dan menangani CRUD + File Upload Media.
 */

(function () {
  'use strict';

  const state = {
    items: [],
    meta: null,
    currentPage: 1,
    editingId: null,
    search: '',
    type: '',
  };

  let searchTimer = null;

  const dom = {
    guardLoader: document.getElementById('guard-loading-screen'),
    studioContent: document.getElementById('creator-studio-content'),
    form: document.getElementById('media-form'),
    formHeading: document.getElementById('form-heading'),
    mediaIdInput: document.getElementById('media-id'),
    titleInput: document.getElementById('title'),
    typeInput: document.getElementById('type'),
    genreInput: document.getElementById('genre'),
    yearInput: document.getElementById('release_year'),
    ratingInput: document.getElementById('rating'),
    synopsisInput: document.getElementById('synopsis'),
    coverInput: document.getElementById('cover_image'),
    coverPreviewWrapper: document.getElementById('cover-preview-wrapper'),
    coverPreviewImg: document.getElementById('cover-preview-img'),
    coverHint: document.getElementById('cover-hint'),
    submitBtn: document.getElementById('studio-submit-btn'),
    cancelEditBtn: document.getElementById('cancel-edit-btn'),
    formError: document.getElementById('studio-form-error'),
    toast: document.getElementById('studio-toast'),
    listContainer: document.getElementById('studio-media-list'),
    loadingBox: document.getElementById('studio-loading'),
    errorBox: document.getElementById('studio-error'),
    errorMessage: document.getElementById('studio-error-message'),
    retryBtn: document.getElementById('studio-retry-btn'),
    emptyBox: document.getElementById('studio-empty'),
    searchInput: document.getElementById('studio-search'),
    typeFilter: document.getElementById('studio-type-filter'),
    pagination: document.getElementById('studio-pagination'),
    prevPageBtn: document.getElementById('studio-prev-page'),
    nextPageBtn: document.getElementById('studio-next-page'),
    pageIndicator: document.getElementById('studio-page-indicator'),
    totalBadge: document.getElementById('studio-total-badge'),
  };

  /**
   * Route Guard ketat: wajib login & wajib role 'creator', diverifikasi ke /auth/me.
   * @returns {Promise<boolean>}
   */
  async function enforceCreatorRouteGuard() {
    const token = localStorage.getItem('token');
    if (!token) {
      sessionStorage.setItem('auth_notice', 'Silakan login terlebih dahulu untuk mengakses Creator Studio.');
      sessionStorage.setItem('auth_notice_type', 'warning');
      window.location.replace('login.html');
      return false;
    }

    const storedRole = localStorage.getItem('userRole');
    if (storedRole !== 'creator') {
      sessionStorage.setItem('auth_notice', 'Akses ditolak: Creator Studio hanya untuk role creator.');
      sessionStorage.setItem('auth_notice_type', 'warning');
      window.location.replace('login.html');
      return false;
    }

    try {
      const meResponse = await apiFetch('/auth/me');
      const user = meResponse && meResponse.data ? meResponse.data : null;

      if (!user || user.role !== 'creator') {
        sessionStorage.setItem('auth_notice', 'Akses ditolak: Creator Studio hanya untuk role creator.');
        sessionStorage.setItem('auth_notice_type', 'warning');
        window.location.replace('login.html');
        return false;
      }

      localStorage.setItem('userRole', user.role);
      localStorage.setItem('userName', user.name);
      localStorage.setItem('userId', String(user.id));
      renderNavigation();

      if (dom.guardLoader) dom.guardLoader.classList.add('hidden');
      if (dom.studioContent) dom.studioContent.classList.remove('hidden');
      return true;
    } catch (err) {
      return false;
    }
  }

  /**
   * Menampilkan notifikasi hasil operasi CRUD.
   * @param {string} message
   * @param {'success' | 'error'} variant
   */
  function showToast(message, variant = 'success') {
    if (!dom.toast) {
      return;
    }
    dom.toast.textContent = message;
    dom.toast.classList.remove('hidden');
    if (variant === 'error') {
      dom.toast.className = 'rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-3 text-xs sm:text-sm text-rose-200';
    } else {
      dom.toast.className = 'rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-3 text-xs sm:text-sm text-emerald-200';
    }

    clearTimeout(dom.toast._timer);
    dom.toast._timer = setTimeout(() => {
      dom.toast.classList.add('hidden');
    }, 4000);
  }

  /**
   * Menampilkan pesan error umum pada form studio.
   * @param {string} message
   */
  function showFormError(message) {
    if (!dom.formError) {
      return;
    }
    dom.formError.textContent = message;
    dom.formError.classList.remove('hidden');
  }

  function clearFormError() {
    if (!dom.formError) {
      return;
    }
    dom.formError.textContent = '';
    dom.formError.classList.add('hidden');
  }

  /**
   * Mengatur tampilan loading/error/empty/list pada daftar media Creator Studio.
   */
  function setListState(mode, errorMsg = '') {
    if (dom.loadingBox) dom.loadingBox.classList.toggle('hidden', mode !== 'loading');
    if (dom.errorBox) dom.errorBox.classList.toggle('hidden', mode !== 'error');
    if (dom.emptyBox) dom.emptyBox.classList.toggle('hidden', mode !== 'empty');
    if (dom.listContainer) dom.listContainer.classList.toggle('hidden', mode !== 'list');

    if (mode === 'error' && dom.errorMessage) {
      dom.errorMessage.textContent = errorMsg;
    }
  }

  /**
   * Mengambil daftar media dari GET /api/creator/media.
   */
  async function loadStudioMedia(page = 1) {
    state.currentPage = page;
    setListState('loading');

    const params = new URLSearchParams();
    params.set('page', String(page));
    if (state.search.trim() !== '') {
      params.set('search', state.search.trim());
    }
    if (state.type !== '') {
      params.set('type', state.type);
    }

    try {
      const response = await apiFetch(`/creator/media?${params.toString()}`);
      state.items = Array.isArray(response && response.data) ? response.data : [];
      state.meta = response && response.meta ? response.meta : null;
      renderMediaList();
    } catch (err) {
      setListState('error', err.message || 'Gagal memuat daftar media Creator Studio.');
      if (dom.pagination) dom.pagination.classList.add('hidden');
    }
  }

  /**
   * Merender daftar media di Creator Studio dengan XSS protection.
   */
  function renderMediaList() {
    if (dom.totalBadge) {
      const total = state.meta && typeof state.meta.total === 'number' ? state.meta.total : state.items.length;
      dom.totalBadge.textContent = `${total} Judul`;
    }

    if (state.items.length === 0) {
      setListState('empty');
      if (dom.pagination) dom.pagination.classList.add('hidden');
      return;
    }

    if (dom.listContainer) {
      dom.listContainer.innerHTML = state.items.map((item) => {
        const title = escapeHtml(item.title || 'Tanpa Judul');
        const type = escapeHtml(item.type || '-');
        const genre = escapeHtml(item.genre || '-');
        const year = escapeHtml(item.release_year || '-');
        const rating = item.rating !== null && item.rating !== undefined
          ? Number(item.rating).toFixed(1)
          : '0.0';
        const synopsis = escapeHtml(item.synopsis || 'Belum ada sinopsis.');
        const fallbackCover = escapeHtml(getFallbackCoverPath(item.cover_image));
        const coverUrl = escapeHtml(item.cover_url || fallbackCover);

        return `
          <article class="bg-slate-900/70 border border-slate-800 hover:border-slate-700 rounded-xl p-3.5 sm:p-4 flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center transition-colors">
            <div class="flex items-start gap-3.5 min-w-0 flex-1">
              <img
                src="${coverUrl}"
                alt="Cover ${title}"
                class="w-16 h-22 sm:w-20 sm:h-28 object-cover rounded-lg bg-slate-950 border border-slate-800 shrink-0"
                onerror="this.onerror=null; this.src='${fallbackCover}';"
              >
              <div class="min-w-0 space-y-1">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="px-2 py-0.5 rounded text-[10px] font-semibold bg-indigo-500/20 text-indigo-300 border border-indigo-500/30">
                    ${type}
                  </span>
                  <span class="text-xs text-slate-400">${year}</span>
                  <span class="text-xs text-amber-400 font-semibold">&#9733; ${escapeHtml(rating)}</span>
                </div>
                <h3 class="text-sm sm:text-base font-bold text-white truncate" title="${title}">
                  ${title}
                </h3>
                <p class="text-xs text-indigo-300/90 truncate" title="${genre}">
                  ${genre}
                </p>
                <p class="text-xs text-slate-400 line-clamp-2 leading-relaxed">
                  ${synopsis}
                </p>
              </div>
            </div>
            <div class="flex items-center gap-2 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-slate-800/80">
              <button
                type="button"
                data-edit-id="${item.id}"
                class="flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-indigo-600 text-slate-200 hover:text-white border border-slate-700 hover:border-indigo-500 transition-colors cursor-pointer"
              >
                Edit
              </button>
              <button
                type="button"
                data-delete-id="${item.id}"
                class="flex-1 sm:flex-none px-3.5 py-2 rounded-lg text-xs font-semibold bg-rose-500/10 hover:bg-rose-600 text-rose-300 hover:text-white border border-rose-500/30 hover:border-rose-500 transition-colors cursor-pointer"
              >
                Hapus
              </button>
            </div>
          </article>
        `;
      }).join('');
    }

    setListState('list');

    if (dom.pagination && state.meta) {
      const current = state.meta.current_page || 1;
      const last = state.meta.last_page || 1;
      dom.pagination.classList.toggle('hidden', last <= 1);
      if (dom.pageIndicator) {
        dom.pageIndicator.textContent = `Halaman ${current} dari ${last}`;
      }
      if (dom.prevPageBtn) dom.prevPageBtn.disabled = current <= 1;
      if (dom.nextPageBtn) dom.nextPageBtn.disabled = current >= last;
    }
  }

  /**
   * Mereset form ke mode Tambah Media Baru.
   */
  function resetFormMode() {
    state.editingId = null;
    if (dom.form) {
      dom.form.reset();
      clearFieldErrors(dom.form);
    }
    clearFormError();
    if (dom.mediaIdInput) dom.mediaIdInput.value = '';
    if (dom.formHeading) dom.formHeading.textContent = 'Tambah Media Baru';
    if (dom.submitBtn) dom.submitBtn.textContent = 'Simpan Media';
    if (dom.cancelEditBtn) dom.cancelEditBtn.classList.add('hidden');
    if (dom.coverPreviewWrapper) dom.coverPreviewWrapper.classList.add('hidden');
    if (dom.coverHint) {
      dom.coverHint.textContent = 'Format: JPG, JPEG, PNG, WEBP. Maksimal 2MB.';
    }
  }

  /**
   * Mengisi form untuk mode Edit Media.
   * @param {number} id
   */
  function startEditMode(id) {
    const item = state.items.find((entry) => entry.id === id);
    if (!item || !dom.form) {
      return;
    }

    clearFieldErrors(dom.form);
    clearFormError();

    state.editingId = item.id;
    if (dom.mediaIdInput) dom.mediaIdInput.value = String(item.id);
    if (dom.titleInput) dom.titleInput.value = item.title || '';
    if (dom.typeInput) dom.typeInput.value = item.type || 'Anime';
    if (dom.genreInput) dom.genreInput.value = item.genre || '';
    if (dom.yearInput) dom.yearInput.value = item.release_year || '';
    if (dom.ratingInput) dom.ratingInput.value = item.rating !== undefined && item.rating !== null ? item.rating : '';
    if (dom.synopsisInput) dom.synopsisInput.value = item.synopsis || '';
    if (dom.coverInput) dom.coverInput.value = '';

    if (dom.formHeading) dom.formHeading.textContent = `Edit Media #${item.id}`;
    if (dom.submitBtn) dom.submitBtn.textContent = 'Perbarui Media';
    if (dom.cancelEditBtn) dom.cancelEditBtn.classList.remove('hidden');
    if (dom.coverHint) {
      dom.coverHint.textContent = 'Kosongkan jika tidak ingin mengganti cover lama.';
    }

    if (dom.coverPreviewWrapper && dom.coverPreviewImg && item.cover_url) {
      const fallback = getFallbackCoverPath(item.cover_image);
      dom.coverPreviewImg.onerror = () => {
        dom.coverPreviewImg.onerror = null;
        dom.coverPreviewImg.src = fallback;
      };
      dom.coverPreviewImg.src = item.cover_url;
      dom.coverPreviewWrapper.classList.remove('hidden');
    }

    dom.form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /**
   * Menangani submit Tambah Media (POST) dan Edit Media (POST + _method=PATCH).
   * @param {SubmitEvent} e
   */
  async function handleFormSubmit(e) {
    e.preventDefault();
    if (!dom.form) {
      return;
    }

    clearFieldErrors(dom.form);
    clearFormError();

    const isEditing = Boolean(state.editingId);
    const formData = new FormData();

    formData.append('title', (dom.titleInput ? dom.titleInput.value : '').trim());
    formData.append('type', dom.typeInput ? dom.typeInput.value : '');
    formData.append('genre', (dom.genreInput ? dom.genreInput.value : '').trim());
    formData.append('release_year', (dom.yearInput ? dom.yearInput.value : '').trim());

    const ratingVal = dom.ratingInput ? dom.ratingInput.value.trim() : '';
    if (ratingVal !== '') {
      formData.append('rating', ratingVal);
    }

    formData.append('synopsis', (dom.synopsisInput ? dom.synopsisInput.value : '').trim());

    if (dom.coverInput && dom.coverInput.files && dom.coverInput.files[0]) {
      formData.append('cover_image', dom.coverInput.files[0]);
    }

    if (isEditing) {
      formData.append('_method', 'PATCH');
    }

    const originalText = dom.submitBtn ? dom.submitBtn.textContent : 'Simpan Media';
    if (dom.submitBtn) {
      dom.submitBtn.disabled = true;
      dom.submitBtn.textContent = 'Menyimpan...';
    }

    try {
      const endpoint = isEditing ? `/creator/media/${state.editingId}` : '/creator/media';
      const result = await apiFetch(endpoint, {
        method: 'POST',
        body: formData,
      });

      const successMessage = (result && result.message)
        ? result.message
        : (isEditing ? 'Media berhasil diperbarui.' : 'Media berhasil ditambahkan.');

      resetFormMode();
      showToast(successMessage, 'success');
      await loadStudioMedia(isEditing ? state.currentPage : 1);
    } catch (err) {
      if (err.status === 422 && err.body && err.body.errors) {
        showFieldErrors(dom.form, err.body.errors);
        showFormError('Periksa kembali isian form yang ditandai merah.');
      } else if (err.status === 403) {
        showFormError(err.message || 'Akses ditolak: hanya role creator yang diizinkan.');
      } else {
        showFormError(err.message || 'Terjadi kesalahan saat menyimpan data media.');
      }
    } finally {
      if (dom.submitBtn) {
        dom.submitBtn.disabled = false;
        dom.submitBtn.textContent = state.editingId ? 'Perbarui Media' : originalText;
      }
    }
  }

  /**
   * Menghapus media dari Creator Studio setelah konfirmasi pengguna.
   * @param {number} id
   */
  async function handleDelete(id) {
    const item = state.items.find((entry) => entry.id === id);
    const title = item ? item.title : `ID ${id}`;

    if (!window.confirm(`Apakah kamu yakin ingin menghapus "${title}" dari katalog FlipPlay?`)) {
      return;
    }

    try {
      const res = await apiFetch(`/creator/media/${id}`, {
        method: 'DELETE',
      });

      if (state.editingId === id) {
        resetFormMode();
      }

      showToast((res && res.message) || 'Media berhasil dihapus.', 'success');
      await loadStudioMedia(state.currentPage);
    } catch (err) {
      if (err.status === 403 || err.status === 404) {
        showToast(err.message || 'Gagal menghapus media.', 'error');
      } else {
        showToast(err.message || 'Terjadi kesalahan saat menghapus media.', 'error');
      }
    }
  }

  /**
   * Memasang seluruh event listener di Creator Studio.
   */
  function setupEventListeners() {
    if (dom.form) {
      dom.form.addEventListener('submit', handleFormSubmit);
    }

    if (dom.cancelEditBtn) {
      dom.cancelEditBtn.addEventListener('click', resetFormMode);
    }

    if (dom.coverInput) {
      dom.coverInput.addEventListener('change', () => {
        const file = dom.coverInput.files && dom.coverInput.files[0];
        if (!file || !dom.coverPreviewWrapper || !dom.coverPreviewImg) {
          return;
        }
        if (file.type && file.type.startsWith('image/')) {
          const objectUrl = URL.createObjectURL(file);
          dom.coverPreviewImg.src = objectUrl;
          dom.coverPreviewWrapper.classList.remove('hidden');
        }
      });
    }

    if (dom.listContainer) {
      dom.listContainer.addEventListener('click', (e) => {
        const editBtn = e.target.closest('[data-edit-id]');
        if (editBtn) {
          startEditMode(Number(editBtn.getAttribute('data-edit-id')));
          return;
        }

        const deleteBtn = e.target.closest('[data-delete-id]');
        if (deleteBtn) {
          handleDelete(Number(deleteBtn.getAttribute('data-delete-id')));
        }
      });
    }

    if (dom.searchInput) {
      dom.searchInput.addEventListener('input', (e) => {
        state.search = e.target.value;
        clearTimeout(searchTimer);
        searchTimer = setTimeout(() => {
          loadStudioMedia(1);
        }, 300);
      });
    }

    if (dom.typeFilter) {
      dom.typeFilter.addEventListener('change', (e) => {
        state.type = e.target.value;
        loadStudioMedia(1);
      });
    }

    if (dom.retryBtn) {
      dom.retryBtn.addEventListener('click', () => {
        loadStudioMedia(state.currentPage);
      });
    }

    if (dom.prevPageBtn) {
      dom.prevPageBtn.addEventListener('click', () => {
        if (state.currentPage > 1) {
          loadStudioMedia(state.currentPage - 1);
        }
      });
    }

    if (dom.nextPageBtn) {
      dom.nextPageBtn.addEventListener('click', () => {
        const last = state.meta && state.meta.last_page ? state.meta.last_page : 1;
        if (state.currentPage < last) {
          loadStudioMedia(state.currentPage + 1);
        }
      });
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    const allowed = await enforceCreatorRouteGuard();
    if (!allowed) {
      return;
    }

    setupEventListeners();
    loadStudioMedia(1);
  });
})();
