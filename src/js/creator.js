/**
 * FlipPlay — Controller Creator Studio (creator-studio.html)
 * Melindungi halaman khusus role 'creator' (termasuk Anti-BFCache & anti-tampering)
 * serta menangani CRUD + Upload Cover dengan proteksi race condition.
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
    isSubmitting: false,
    isLoadingList: false,
    deletingIds: new Set(),
    latestListSeq: 0,
    listenersBound: false,
    initialBootComplete: false,
    isVerifyingGuard: false,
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
    coverDropzone: document.getElementById('cover-dropzone'),
    coverPlaceholder: document.getElementById('cover-placeholder'),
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
   * Menyembunyikan seluruh UI sensitif Creator Studio sebelum verifikasi guard tuntas.
   */
  function hideSensitiveStudioUI() {
    document.body.style.visibility = 'hidden';
    if (dom.studioContent) dom.studioContent.classList.add('hidden');
    if (dom.guardLoader) dom.guardLoader.classList.remove('hidden');
  }

  /**
   * Menampilkan kembali UI Creator Studio setelah server memverifikasi role === 'creator'.
   */
  function revealStudioUI() {
    if (dom.guardLoader) dom.guardLoader.classList.add('hidden');
    if (dom.studioContent) dom.studioContent.classList.remove('hidden');
    document.body.style.visibility = 'visible';
  }

  /**
   * Route Guard ketat: wajib login & wajib role 'creator', selalu diverifikasi ke /auth/me.
   * Menangani akses langsung URL, BFCache Back/Forward, dan manipulasi userRole di DevTools.
   * @returns {Promise<boolean>}
   */
  async function enforceCreatorRouteGuard() {
    if (state.isVerifyingGuard) {
      return false;
    }
    state.isVerifyingGuard = true;

    try {
      const token = localStorage.getItem('token');
      if (!token) {
        hideSensitiveStudioUI();
        clearAuthStorage();
        sessionStorage.setItem('auth_notice', 'Silakan login terlebih dahulu untuk mengakses Creator Studio.');
        sessionStorage.setItem('auth_notice_type', 'warning');
        replaceLocation('login.html');
        return false;
      }

      const storedRole = localStorage.getItem('userRole');
      if (storedRole !== 'creator') {
        hideSensitiveStudioUI();
        sessionStorage.setItem('auth_notice', 'Akses ditolak: Creator Studio hanya untuk role creator.');
        sessionStorage.setItem('auth_notice_type', 'warning');
        replaceLocation('login.html');
        return false;
      }

      const meResponse = await apiFetch('/auth/me');
      const user = (meResponse && (meResponse.data || meResponse.user)) || null;

      // Tangkap manipulasi localStorage.userRole di DevTools: role asli server wajib 'creator'
      if (!user || user.role !== 'creator') {
        hideSensitiveStudioUI();
        clearAuthStorage();
        sessionStorage.setItem('auth_notice', 'Akses ditolak: Creator Studio hanya untuk role creator.');
        sessionStorage.setItem('auth_notice_type', 'warning');
        replaceLocation('login.html');
        return false;
      }

      localStorage.setItem('userRole', user.role);
      localStorage.setItem('userName', user.name);
      localStorage.setItem('userId', String(user.id));
      renderNavigation();
      revealStudioUI();
      return true;
    } catch (err) {
      // Jika 401, apiFetch() sudah memanggil handleExpiredSession() & replace('login.html')
      if (err && err.isNetworkError) {
        revealStudioUI();
        setListState('error', err.message);
      }
      return false;
    } finally {
      state.isVerifyingGuard = false;
    }
  }

  /**
   * Menampilkan notifikasi hasil operasi.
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
      dom.toast.className = 'rounded-xl border border-[#E50914]/40 bg-[#E50914]/15 px-4 py-3 text-xs sm:text-sm text-red-200';
    } else {
      dom.toast.className = 'rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-3 text-xs sm:text-sm text-emerald-300';
    }

    clearTimeout(dom.toast._timer);
    dom.toast._timer = setTimeout(() => {
      dom.toast.classList.add('hidden');
    }, 4000);
  }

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

  function setCoverPreview(src, fallbackSrc = '') {
    if (!dom.coverPreviewWrapper || !dom.coverPreviewImg) {
      return;
    }
    if (src) {
      dom.coverPreviewImg.onerror = fallbackSrc
        ? () => {
            dom.coverPreviewImg.onerror = null;
            dom.coverPreviewImg.src = fallbackSrc;
          }
        : null;
      dom.coverPreviewImg.src = src;
      dom.coverPreviewWrapper.classList.remove('hidden');
      if (dom.coverPlaceholder) dom.coverPlaceholder.classList.add('hidden');
    } else {
      dom.coverPreviewImg.src = '';
      dom.coverPreviewWrapper.classList.add('hidden');
      if (dom.coverPlaceholder) dom.coverPlaceholder.classList.remove('hidden');
    }
  }

  /**
   * Mengatur tampilan loading/error/empty/list pada daftar konten Creator Studio.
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
   * Mengambil daftar media dari GET /api/creator/media dengan proteksi urutan response.
   */
  async function loadStudioMedia(page = 1) {
    const seq = ++state.latestListSeq;
    state.isLoadingList = true;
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
      if (seq !== state.latestListSeq) {
        return;
      }
      state.items = Array.isArray(response && response.data) ? response.data : [];
      state.meta = response && response.meta ? response.meta : null;
      renderMediaList();
    } catch (err) {
      if (seq !== state.latestListSeq) {
        return;
      }
      setListState('error', err.message || 'Gagal memuat daftar konten.');
      if (dom.pagination) dom.pagination.classList.add('hidden');
    } finally {
      if (seq === state.latestListSeq) {
        state.isLoadingList = false;
      }
    }
  }

  /**
   * Merender daftar konten Creator Studio dengan poster 2:3 & tombol ikon SVG.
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

    const starSvg = '<svg class="w-3.5 h-3.5 text-amber-400 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 5.88 6.49.94-4.7 4.58 1.11 6.46L12 17.3l-5.8 3.06 1.11-6.46-4.7-4.58 6.49-.94L12 2.5z"/></svg>';
    const editSvg = '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M16.862 4.487l1.687-1.688a1.875 1.875 0 112.652 2.652L10.582 16.07a4.5 4.5 0 01-1.897 1.13L6 18l.8-2.685a4.5 4.5 0 011.13-1.897l8.932-8.931z"/><path stroke-linecap="round" stroke-linejoin="round" d="M19.5 7.125L16.875 4.5"/></svg>';
    const trashSvg = '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M14.74 9l-.346 9m-4.788 0L9.26 9m9.968-3.21c.342.052.682.107 1.022.166m-1.022-.165L18.16 19.673a2.25 2.25 0 01-2.244 2.077H8.084a2.25 2.25 0 01-2.244-2.077L4.772 5.79m14.456 0a48.108 48.108 0 00-3.478-.397m-12 .562c.34-.059.68-.114 1.022-.165m0 0a48.11 48.11 0 013.478-.397m7.5 0v-.916c0-1.18-.91-2.164-2.09-2.201a51.964 51.964 0 00-3.32 0c-1.18.037-2.09 1.022-2.09 2.201v.916m7.5 0a48.667 48.667 0 00-7.5 0"/></svg>';

    if (dom.listContainer) {
      dom.listContainer.innerHTML = state.items.map((item) => {
        const title = escapeHtml(item.title || 'Tanpa Judul');
        const type = escapeHtml(item.type || '-');
        const genre = escapeHtml(item.genre || '-');
        const year = escapeHtml(item.release_year || '-');
        const rating = item.rating !== null && item.rating !== undefined
          ? Number(item.rating).toFixed(1)
          : '0.0';
        const synopsis = escapeHtml(item.synopsis || '');
        const fallbackCover = escapeHtml(getFallbackCoverPath(item.cover_image));
        const coverUrl = escapeHtml(item.cover_url || fallbackCover);
        const isDeleting = state.deletingIds.has(item.id);

        return `
          <article class="bg-[#141417] border border-white/[0.06] hover:border-white/[0.14] rounded-xl p-3.5 sm:p-4 flex flex-col sm:flex-row gap-4 justify-between items-start sm:items-center transition-colors">
            <div class="flex items-start gap-3.5 min-w-0 flex-1">
              <div class="w-16 sm:w-20 aspect-[2/3] rounded-lg overflow-hidden bg-[#0B0B0D] border border-white/[0.06] shrink-0">
                <img
                  src="${coverUrl}"
                  alt="Cover ${title}"
                  class="w-full h-full object-cover"
                  onerror="this.onerror=null; this.src='${fallbackCover}';"
                >
              </div>
              <div class="min-w-0 space-y-1.5">
                <div class="flex flex-wrap items-center gap-2">
                  <span class="px-2.5 py-0.5 rounded-full text-[10px] font-semibold bg-[#E50914]/15 text-[#FF4D56] border border-[#E50914]/30">
                    ${type}
                  </span>
                  <span class="text-xs text-zinc-400">${year}</span>
                  <span class="inline-flex items-center gap-1 text-xs text-zinc-200 font-medium">
                    ${starSvg}
                    <span>${escapeHtml(rating)}</span>
                  </span>
                </div>
                <h3 class="text-sm sm:text-base font-semibold text-white truncate" title="${title}">
                  ${title}
                </h3>
                <p class="text-xs text-zinc-400 truncate" title="${genre}">
                  ${genre}
                </p>
                ${synopsis ? `<p class="text-xs text-zinc-500 line-clamp-2 leading-relaxed">${synopsis}</p>` : ''}
              </div>
            </div>
            <div class="flex items-center gap-2 w-full sm:w-auto shrink-0 pt-2 sm:pt-0 border-t sm:border-t-0 border-white/[0.06]">
              <button
                type="button"
                data-edit-id="${item.id}"
                ${isDeleting ? 'disabled' : ''}
                class="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium bg-white/[0.06] hover:bg-white/[0.14] disabled:opacity-50 disabled:cursor-not-allowed text-zinc-100 border border-white/[0.08] transition-colors cursor-pointer"
              >
                ${editSvg}
                <span>Edit</span>
              </button>
              <button
                type="button"
                data-delete-id="${item.id}"
                ${isDeleting ? 'disabled' : ''}
                class="flex-1 sm:flex-none inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium bg-[#E50914]/10 hover:bg-[#E50914] disabled:opacity-50 disabled:cursor-not-allowed text-[#FF4D56] hover:text-white border border-[#E50914]/30 hover:border-[#E50914] transition-colors cursor-pointer"
              >
                ${isDeleting ? '<span>Menghapus...</span>' : `${trashSvg}<span>Hapus</span>`}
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
        dom.pageIndicator.textContent = `Halaman ${current} / ${last}`;
      }
      if (dom.prevPageBtn) dom.prevPageBtn.disabled = current <= 1;
      if (dom.nextPageBtn) dom.nextPageBtn.disabled = current >= last;
    }
  }

  /**
   * Mereset form ke mode Tambah Konten Baru.
   */
  function resetFormMode() {
    state.editingId = null;
    if (dom.form) {
      dom.form.reset();
      clearFieldErrors(dom.form);
    }
    clearFormError();
    if (dom.mediaIdInput) dom.mediaIdInput.value = '';
    if (dom.formHeading) dom.formHeading.textContent = 'Tambah Konten';
    if (dom.submitBtn) dom.submitBtn.textContent = 'Simpan Konten';
    if (dom.cancelEditBtn) dom.cancelEditBtn.classList.add('hidden');
    setCoverPreview('');
    if (dom.coverHint) {
      dom.coverHint.textContent = 'JPG, PNG, WEBP · Maks. 2MB';
    }
  }

  /**
   * Mengisi form untuk mode Edit Konten.
   * @param {number} id
   */
  function startEditMode(id) {
    if (state.isSubmitting) {
      return;
    }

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

    if (dom.formHeading) dom.formHeading.textContent = 'Edit Konten';
    if (dom.submitBtn) dom.submitBtn.textContent = 'Perbarui Konten';
    if (dom.cancelEditBtn) dom.cancelEditBtn.classList.remove('hidden');
    if (dom.coverHint) {
      dom.coverHint.textContent = 'Kosongkan jika tetap memakai cover lama.';
    }

    if (item.cover_url) {
      setCoverPreview(item.cover_url, getFallbackCoverPath(item.cover_image));
    } else {
      setCoverPreview('');
    }

    dom.form.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /**
   * Menangani submit Tambah (POST) dan Edit (POST + _method=PATCH) dengan proteksi double-submit.
   * @param {SubmitEvent} e
   */
  async function handleFormSubmit(e) {
    e.preventDefault();
    if (!dom.form || state.isSubmitting) {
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

    state.isSubmitting = true;
    const originalText = dom.submitBtn ? dom.submitBtn.textContent : 'Simpan Konten';
    if (dom.submitBtn) {
      dom.submitBtn.disabled = true;
      dom.submitBtn.textContent = 'Menyimpan...';
    }
    if (dom.cancelEditBtn) {
      dom.cancelEditBtn.disabled = true;
    }

    try {
      const endpoint = isEditing ? `/creator/media/${state.editingId}` : '/creator/media';
      const result = await apiFetch(endpoint, {
        method: 'POST',
        body: formData,
      });

      const successMessage = (result && result.message)
        ? result.message
        : (isEditing ? 'Konten berhasil diperbarui.' : 'Konten berhasil ditambahkan.');

      resetFormMode();
      showToast(successMessage, 'success');
      await loadStudioMedia(isEditing ? state.currentPage : 1);
    } catch (err) {
      if (err.status === 422 && err.body && err.body.errors) {
        showFieldErrors(dom.form, err.body.errors);
        showFormError('Periksa kembali kolom yang bertanda merah.');
      } else if (err.status === 403) {
        showFormError(err.message || 'Akses ditolak.');
      } else {
        showFormError(err.message || 'Terjadi kesalahan saat menyimpan konten.');
      }
    } finally {
      state.isSubmitting = false;
      if (dom.submitBtn) {
        dom.submitBtn.disabled = false;
        dom.submitBtn.textContent = state.editingId ? 'Perbarui Konten' : originalText;
      }
      if (dom.cancelEditBtn) {
        dom.cancelEditBtn.disabled = false;
      }
    }
  }

  /**
   * Menghapus konten setelah konfirmasi pengguna dengan proteksi double-click.
   * @param {number} id
   * @param {HTMLButtonElement | null} triggerBtn
   */
  async function handleDelete(id, triggerBtn = null) {
    if (state.deletingIds.has(id)) {
      return;
    }

    const item = state.items.find((entry) => entry.id === id);
    const title = item ? item.title : `ID ${id}`;

    if (!window.confirm(`Yakin ingin menghapus "${title}"?`)) {
      return;
    }

    state.deletingIds.add(id);
    if (triggerBtn) {
      triggerBtn.disabled = true;
      triggerBtn.textContent = 'Menghapus...';
    }

    try {
      const res = await apiFetch(`/creator/media/${id}`, {
        method: 'DELETE',
      });

      if (state.editingId === id) {
        resetFormMode();
      }

      showToast((res && res.message) || 'Konten berhasil dihapus.', 'success');
      await loadStudioMedia(state.currentPage);
    } catch (err) {
      showToast(err.message || 'Gagal menghapus konten.', 'error');
    } finally {
      state.deletingIds.delete(id);
      if (state.items.some((entry) => entry.id === id)) {
        renderMediaList();
      }
    }
  }

  /**
   * Menampilkan preview cover dari file yang dipilih atau di-drop.
   * @param {File | undefined} file
   */
  function previewSelectedFile(file) {
    if (!file) {
      return;
    }
    if (file.type && file.type.startsWith('image/')) {
      const objectUrl = URL.createObjectURL(file);
      setCoverPreview(objectUrl);
    }
  }

  /**
   * Memasang seluruh event listener di Creator Studio (hanya sekali).
   */
  function setupEventListeners() {
    if (state.listenersBound) {
      return;
    }
    state.listenersBound = true;

    if (dom.form) {
      dom.form.addEventListener('submit', handleFormSubmit);
    }

    if (dom.cancelEditBtn) {
      dom.cancelEditBtn.addEventListener('click', () => {
        if (!state.isSubmitting) {
          resetFormMode();
        }
      });
    }

    if (dom.coverInput) {
      dom.coverInput.addEventListener('change', () => {
        const file = dom.coverInput.files && dom.coverInput.files[0];
        previewSelectedFile(file);
      });
    }

    if (dom.coverDropzone && dom.coverInput) {
      ['dragenter', 'dragover'].forEach((evt) => {
        dom.coverDropzone.addEventListener(evt, (e) => {
          e.preventDefault();
          dom.coverDropzone.classList.add('border-[#E50914]', 'bg-[#E50914]/5');
        });
      });

      ['dragleave', 'drop'].forEach((evt) => {
        dom.coverDropzone.addEventListener(evt, (e) => {
          e.preventDefault();
          dom.coverDropzone.classList.remove('border-[#E50914]', 'bg-[#E50914]/5');
        });
      });

      dom.coverDropzone.addEventListener('drop', (e) => {
        const files = e.dataTransfer && e.dataTransfer.files;
        if (files && files.length > 0) {
          const dt = new DataTransfer();
          dt.items.add(files[0]);
          dom.coverInput.files = dt.files;
          previewSelectedFile(files[0]);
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
          handleDelete(Number(deleteBtn.getAttribute('data-delete-id')), deleteBtn);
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
        if (state.currentPage > 1 && !state.isLoadingList) {
          loadStudioMedia(state.currentPage - 1);
        }
      });
    }

    if (dom.nextPageBtn) {
      dom.nextPageBtn.addEventListener('click', () => {
        const last = state.meta && state.meta.last_page ? state.meta.last_page : 1;
        if (state.currentPage < last && !state.isLoadingList) {
          loadStudioMedia(state.currentPage + 1);
        }
      });
    }
  }

  /**
   * Anti-BFCache Protection:
   * Saat halaman dipulihkan dari Back/Forward Cache (event.persisted === true)
   * atau ditampilkan kembali, langsung sembunyikan konten dan verifikasi ulang sesi & role ke server.
   */
  window.addEventListener('pageshow', async (event) => {
    if (!event.persisted && !state.initialBootComplete) {
      return;
    }

    hideSensitiveStudioUI();
    const allowed = await enforceCreatorRouteGuard();
    if (allowed) {
      setupEventListeners();
      loadStudioMedia(state.currentPage);
    }
  });

  document.addEventListener('DOMContentLoaded', async () => {
    const allowed = await enforceCreatorRouteGuard();
    if (!allowed) {
      return;
    }

    state.initialBootComplete = true;
    setupEventListeners();
    loadStudioMedia(1);
  });
})();
