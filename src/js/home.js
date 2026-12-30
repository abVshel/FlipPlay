/**
 * FlipPlay — Controller Katalog Dinamis Halaman Utama (index.html)
 * Mengintegrasikan GET /api/media dan manajemen koleksi pribadi pengguna (Many-to-Many).
 */

(function () {
  'use strict';

  const state = {
    items: [],
    meta: null,
    currentPage: 1,
    search: '',
    type: '',
    isLoading: false,
    userId: null,
    collectionIds: new Set(),
  };

  let searchDebounceTimer = null;

  const dom = {
    grid: document.getElementById('api-catalog-grid'),
    loading: document.getElementById('api-catalog-loading'),
    errorBox: document.getElementById('api-catalog-error'),
    errorMessage: document.getElementById('api-catalog-error-message'),
    retryBtn: document.getElementById('api-catalog-retry-btn'),
    emptyBox: document.getElementById('api-catalog-empty'),
    resetFilterBtn: document.getElementById('api-catalog-reset-btn'),
    searchInput: document.getElementById('catalog-search-input'),
    clearSearchBtn: document.getElementById('catalog-clear-search'),
    typeButtons: document.querySelectorAll('[data-catalog-type]'),
    resultSummary: document.getElementById('api-catalog-summary'),
    pagination: document.getElementById('api-catalog-pagination'),
    prevPageBtn: document.getElementById('catalog-prev-page'),
    nextPageBtn: document.getElementById('catalog-next-page'),
    pageIndicator: document.getElementById('catalog-page-indicator'),
    collectionBanner: document.getElementById('user-collection-banner'),
    collectionCount: document.getElementById('user-collection-count'),
    toast: document.getElementById('catalog-toast'),
  };

  /**
   * Menampilkan pesan toast singkat di katalog utama.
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
      dom.toast.className = 'rounded-xl border border-rose-500/40 bg-rose-500/15 px-4 py-2.5 text-xs sm:text-sm text-rose-200';
    } else {
      dom.toast.className = 'rounded-xl border border-emerald-500/40 bg-emerald-500/15 px-4 py-2.5 text-xs sm:text-sm text-emerald-200';
    }

    clearTimeout(dom.toast._hideTimer);
    dom.toast._hideTimer = setTimeout(() => {
      dom.toast.classList.add('hidden');
    }, 3500);
  }

  /**
   * Memuat profil & daftar koleksi pengguna yang sedang login agar tombol koleksi sinkron.
   */
  async function loadUserCollectionState() {
    const token = localStorage.getItem('token');
    if (!token) {
      state.userId = null;
      state.collectionIds.clear();
      if (dom.collectionBanner) {
        dom.collectionBanner.classList.add('hidden');
      }
      return;
    }

    try {
      const response = await apiFetch('/auth/me');
      const user = response && response.data ? response.data : null;
      if (user) {
        state.userId = user.id;
        localStorage.setItem('userId', String(user.id));
        localStorage.setItem('userRole', user.role || 'user');
        localStorage.setItem('userName', user.name || 'Pengguna');
        renderNavigation();

        state.collectionIds = new Set(
          Array.isArray(user.collection) ? user.collection.map((item) => item.id) : []
        );

        if (dom.collectionBanner && dom.collectionCount) {
          dom.collectionCount.textContent = String(state.collectionIds.size);
          dom.collectionBanner.classList.remove('hidden');
        }
      }
    } catch (err) {
      // Penanganan 401 ditangani otomatis oleh apiFetch
    }
  }

  /**
   * Mengatur tampilan loading, error, empty, atau grid katalog API.
   */
  function setCatalogViewState(mode, errorMsg = '') {
    if (dom.loading) dom.loading.classList.toggle('hidden', mode !== 'loading');
    if (dom.errorBox) dom.errorBox.classList.toggle('hidden', mode !== 'error');
    if (dom.emptyBox) dom.emptyBox.classList.toggle('hidden', mode !== 'empty');
    if (dom.grid) dom.grid.classList.toggle('hidden', mode !== 'grid');

    if (mode === 'error' && dom.errorMessage) {
      dom.errorMessage.textContent = errorMsg;
    }
  }

  /**
   * Mengambil daftar media publik dari GET /api/media.
   */
  async function fetchCatalog(page = 1) {
    state.isLoading = true;
    state.currentPage = page;
    setCatalogViewState('loading');

    const params = new URLSearchParams();
    params.set('page', String(page));
    if (state.search.trim() !== '') {
      params.set('search', state.search.trim());
    }
    if (state.type !== '') {
      params.set('type', state.type);
    }

    try {
      const response = await apiFetch(`/media?${params.toString()}`);
      state.items = Array.isArray(response && response.data) ? response.data : [];
      state.meta = response && response.meta ? response.meta : null;
      renderCatalog();
    } catch (err) {
      const friendlyMessage = err && err.message
        ? `${err.message}. Pastikan server Laravel berjalan di ${API_BASE_URL} dan CORS aktif.`
        : 'Gagal terhubung ke API FlipPlay.';
      setCatalogViewState('error', friendlyMessage);
      if (dom.pagination) dom.pagination.classList.add('hidden');
      if (dom.resultSummary) dom.resultSummary.textContent = 'Gagal memuat katalog dari API.';
    } finally {
      state.isLoading = false;
    }
  }

  /**
   * Membuat markup HTML kartu media secara aman menggunakan escapeHtml().
   * @param {Record<string, any>} item
   * @returns {string}
   */
  function createMediaCardHTML(item) {
    const title = escapeHtml(item.title || 'Tanpa Judul');
    const type = escapeHtml(item.type || 'Media');
    const genre = escapeHtml(item.genre || '-');
    const year = escapeHtml(item.release_year || '-');
    const rating = item.rating !== null && item.rating !== undefined
      ? Number(item.rating).toFixed(1)
      : '0.0';
    const synopsis = escapeHtml(item.synopsis || 'Sinopsis belum tersedia.');
    const fallbackCover = escapeHtml(getFallbackCoverPath(item.cover_image));
    const coverUrl = escapeHtml(item.cover_url || fallbackCover);

    const isLoggedIn = Boolean(localStorage.getItem('token') && state.userId);
    const inCollection = state.collectionIds.has(item.id);

    const collectionButtonHTML = isLoggedIn
      ? `
        <button
          type="button"
          data-collection-toggle="${item.id}"
          data-in-collection="${inCollection ? 'true' : 'false'}"
          class="mt-3 w-full px-3 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer border ${
            inCollection
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/40 hover:bg-rose-500/15 hover:text-rose-300 hover:border-rose-500/40'
              : 'bg-indigo-600/90 text-white border-indigo-500 hover:bg-indigo-500'
          }"
        >
          ${inCollection ? '✓ Di Koleksi (Hapus)' : '+ Simpan ke Koleksi'}
        </button>
      `
      : '';

    return `
      <article class="group bg-slate-900/60 border border-slate-800 hover:border-indigo-500/50 rounded-xl p-3 sm:p-4 flex flex-col justify-between transition-all hover:bg-slate-900/90 hover:shadow-lg hover:shadow-indigo-500/10">
        <div>
          <div class="relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-slate-950 mb-3 border border-slate-800/60">
            <img
              src="${coverUrl}"
              alt="Poster ${title}"
              class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ease-out"
              loading="lazy"
              onerror="this.onerror=null; this.src='${fallbackCover}';"
            >
            <span class="absolute top-2 left-2 px-2 py-0.5 rounded-md text-[10px] font-semibold bg-indigo-600/90 text-white shadow">
              ${type}
            </span>
            <span class="absolute bottom-2 right-2 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-slate-950/85 text-slate-300 border border-slate-700/60">
              ${year}
            </span>
          </div>
          <h3 class="text-sm font-semibold text-white tracking-tight line-clamp-1 group-hover:text-indigo-300 transition-colors" title="${title}">
            ${title}
          </h3>
          <p class="mt-0.5 text-[11px] text-indigo-300/90 line-clamp-1" title="${genre}">
            ${genre}
          </p>
          <p class="mt-1 text-xs text-slate-400 leading-relaxed line-clamp-2" title="${synopsis}">
            ${synopsis}
          </p>
        </div>
        <div class="mt-3 pt-2.5 border-t border-slate-800/80">
          <div class="flex items-center justify-between text-xs text-slate-400">
            <div class="flex items-center gap-1.5">
              <span class="text-amber-400 text-sm leading-none" aria-hidden="true">&#9733;</span>
              <span class="font-semibold text-slate-200">${escapeHtml(rating)}</span><span class="text-[11px] text-slate-500">/10</span>
            </div>
            <span class="text-[11px] text-slate-500">${year}</span>
          </div>
          ${collectionButtonHTML}
        </div>
      </article>
    `;
  }

  /**
   * Merender grid media dan kontrol pagination.
   */
  function renderCatalog() {
    if (dom.resultSummary) {
      const total = state.meta && typeof state.meta.total === 'number' ? state.meta.total : state.items.length;
      const filterSuffix = state.type ? ` · Kategori: ${state.type}` : '';
      const searchSuffix = state.search.trim() ? ` · Pencarian: "${state.search.trim()}"` : '';
      dom.resultSummary.textContent = `Menampilkan ${state.items.length} dari ${total} judul di database${filterSuffix}${searchSuffix}`;
    }

    if (state.items.length === 0) {
      setCatalogViewState('empty');
      if (dom.pagination) dom.pagination.classList.add('hidden');
      return;
    }

    if (dom.grid) {
      dom.grid.innerHTML = state.items.map(createMediaCardHTML).join('');
    }
    setCatalogViewState('grid');

    if (dom.pagination && state.meta) {
      const current = state.meta.current_page || 1;
      const last = state.meta.last_page || 1;
      dom.pagination.classList.toggle('hidden', last <= 1);
      if (dom.pageIndicator) {
        dom.pageIndicator.textContent = `Halaman ${current} dari ${last}`;
      }
      if (dom.prevPageBtn) {
        dom.prevPageBtn.disabled = current <= 1;
      }
      if (dom.nextPageBtn) {
        dom.nextPageBtn.disabled = current >= last;
      }
    }
  }

  /**
   * Menambah atau menghapus media dari koleksi pribadi pengguna yang sedang login.
   * @param {number} mediaId
   * @param {boolean} isInCollection
   * @param {HTMLButtonElement} btn
   */
  async function toggleCollection(mediaId, isInCollection, btn) {
    if (!state.userId) {
      return;
    }

    btn.disabled = true;
    btn.textContent = 'Memproses...';

    try {
      if (isInCollection) {
        const res = await apiFetch(`/users/${state.userId}/collection/${mediaId}`, {
          method: 'DELETE',
        });
        state.collectionIds.delete(mediaId);
        showToast((res && res.message) || 'Media dihapus dari koleksi.');
      } else {
        const res = await apiFetch(`/users/${state.userId}/collection`, {
          method: 'POST',
          body: JSON.stringify({ media_id: mediaId }),
        });
        state.collectionIds.add(mediaId);
        showToast((res && res.message) || 'Media ditambahkan ke koleksi.');
      }

      if (dom.collectionCount) {
        dom.collectionCount.textContent = String(state.collectionIds.size);
      }
      renderCatalog();
    } catch (err) {
      showToast(err.message || 'Gagal memperbarui koleksi pengguna.', 'error');
      renderCatalog();
    }
  }

  /**
   * Memasang seluruh event listener interaksi katalog pada index.html.
   */
  function setupEventListeners() {
    if (dom.searchInput) {
      dom.searchInput.addEventListener('input', (e) => {
        state.search = e.target.value;
        if (dom.clearSearchBtn) {
          dom.clearSearchBtn.classList.toggle('hidden', state.search.length === 0);
        }
        clearTimeout(searchDebounceTimer);
        searchDebounceTimer = setTimeout(() => {
          fetchCatalog(1);
        }, 300);
      });
    }

    if (dom.clearSearchBtn && dom.searchInput) {
      dom.clearSearchBtn.addEventListener('click', () => {
        dom.searchInput.value = '';
        state.search = '';
        dom.clearSearchBtn.classList.add('hidden');
        fetchCatalog(1);
      });
    }

    dom.typeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const selectedType = btn.getAttribute('data-catalog-type') || '';
        state.type = selectedType;

        dom.typeButtons.forEach((otherBtn) => {
          const isActive = (otherBtn.getAttribute('data-catalog-type') || '') === selectedType;
          otherBtn.setAttribute('aria-pressed', String(isActive));
          if (isActive) {
            otherBtn.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors bg-indigo-600 text-white border-indigo-500';
          } else {
            otherBtn.className = 'px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors bg-slate-900/80 text-slate-300 border-slate-800 hover:text-white hover:border-slate-700';
          }
        });

        fetchCatalog(1);
      });
    });

    if (dom.retryBtn) {
      dom.retryBtn.addEventListener('click', () => {
        fetchCatalog(state.currentPage);
      });
    }

    if (dom.resetFilterBtn) {
      dom.resetFilterBtn.addEventListener('click', () => {
        state.search = '';
        state.type = '';
        if (dom.searchInput) dom.searchInput.value = '';
        if (dom.clearSearchBtn) dom.clearSearchBtn.classList.add('hidden');
        dom.typeButtons.forEach((btn) => {
          const isAll = (btn.getAttribute('data-catalog-type') || '') === '';
          btn.setAttribute('aria-pressed', String(isAll));
          btn.className = isAll
            ? 'px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors bg-indigo-600 text-white border-indigo-500'
            : 'px-3 py-1.5 rounded-lg text-xs font-semibold border cursor-pointer transition-colors bg-slate-900/80 text-slate-300 border-slate-800 hover:text-white hover:border-slate-700';
        });
        fetchCatalog(1);
      });
    }

    if (dom.prevPageBtn) {
      dom.prevPageBtn.addEventListener('click', () => {
        if (state.currentPage > 1) {
          fetchCatalog(state.currentPage - 1);
        }
      });
    }

    if (dom.nextPageBtn) {
      dom.nextPageBtn.addEventListener('click', () => {
        const last = state.meta && state.meta.last_page ? state.meta.last_page : 1;
        if (state.currentPage < last) {
          fetchCatalog(state.currentPage + 1);
        }
      });
    }

    if (dom.grid) {
      dom.grid.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-collection-toggle]');
        if (!btn) {
          return;
        }
        const mediaId = Number(btn.getAttribute('data-collection-toggle'));
        const isInCollection = btn.getAttribute('data-in-collection') === 'true';
        toggleCollection(mediaId, isInCollection, btn);
      });
    }
  }

  document.addEventListener('DOMContentLoaded', async () => {
    setupEventListeners();
    await loadUserCollectionState();
    fetchCatalog(1);
  });
})();
