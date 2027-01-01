/**
 * FlipPlay — Controller Katalog Halaman Utama (index.html)
 * Mengintegrasikan GET /api/media, carousel Trends Now, dan koleksi pribadi pengguna.
 */

(function () {
  'use strict';

  const state = {
    items: [],
    trendsItems: [],
    heroItem: null,
    mediaById: new Map(),
    meta: null,
    currentPage: 1,
    search: '',
    type: '',
    sortBy: 'latest',
    activeTrendGenre: 'all',
    activeDetailId: null,
    isLoading: false,
    userId: null,
    userCollectionItems: [],
    collectionIds: new Set(),
    pendingCollectionIds: new Set(),
    latestFetchSeq: 0,
    latestNavSearchSeq: 0,
    navSearchOpen: false,
  };

  let navSearchDebounceTimer = null;

  const dom = {
    grid: document.getElementById('api-catalog-grid'),
    loading: document.getElementById('api-catalog-loading'),
    errorBox: document.getElementById('api-catalog-error'),
    errorMessage: document.getElementById('api-catalog-error-message'),
    retryBtn: document.getElementById('api-catalog-retry-btn'),
    emptyBox: document.getElementById('api-catalog-empty'),
    collectionEmptyBox: document.getElementById('api-catalog-collection-empty'),
    collectionExploreBtn: document.getElementById('collection-explore-btn'),
    resetFilterBtn: document.getElementById('api-catalog-reset-btn'),
    activeSearchChip: document.getElementById('catalog-active-search-chip'),
    activeSearchQuery: document.getElementById('catalog-active-search-query'),
    typeButtons: document.querySelectorAll('[data-catalog-type]'),
    sortSelect: document.getElementById('catalog-sort-select'),
    catalogHeading: document.getElementById('api-catalog-heading'),
    resultSummary: document.getElementById('api-catalog-summary'),
    pagination: document.getElementById('api-catalog-pagination'),
    prevPageBtn: document.getElementById('catalog-prev-page'),
    nextPageBtn: document.getElementById('catalog-next-page'),
    pageIndicator: document.getElementById('catalog-page-indicator'),
    toast: document.getElementById('catalog-toast'),
    trendsTrack: document.getElementById('trends-track'),
    trendsPrev: document.getElementById('trends-prev'),
    trendsNext: document.getElementById('trends-next'),
    trendGenreBtns: document.querySelectorAll('[data-trend-genre]'),
    heroBackdrop: document.getElementById('hero-backdrop'),
    heroRating: document.getElementById('hero-rating'),
    heroYear: document.getElementById('hero-year'),
    heroGenre: document.getElementById('hero-genre'),
    heroTitle: document.getElementById('hero-title'),
    heroSynopsis: document.getElementById('hero-synopsis'),
    heroWatchBtn: document.getElementById('hero-watch-btn'),
    heroAddBtn: document.getElementById('hero-add-btn'),
    detailModal: document.getElementById('media-detail-modal'),
    detailModalClose: document.getElementById('detail-modal-close'),
    detailPoster: document.getElementById('detail-poster'),
    detailType: document.getElementById('detail-type'),
    detailYear: document.getElementById('detail-year'),
    detailRating: document.getElementById('detail-rating'),
    detailTitle: document.getElementById('detail-title'),
    detailGenre: document.getElementById('detail-genre'),
    detailSynopsis: document.getElementById('detail-synopsis'),
    detailCollectionBtn: document.getElementById('detail-collection-btn'),
    navSearchWrapper: document.getElementById('nav-search-wrapper'),
    navSearchBox: document.getElementById('nav-search-box'),
    navSearchToggle: document.getElementById('nav-search-toggle'),
    navSearchInput: document.getElementById('nav-search-input'),
    navSearchClose: document.getElementById('nav-search-close'),
    navSearchDropdown: document.getElementById('nav-search-dropdown'),
    navSearchLoading: document.getElementById('nav-search-loading'),
    navSearchEmpty: document.getElementById('nav-search-empty'),
    navSearchResults: document.getElementById('nav-search-results'),
    navSearchViewAll: document.getElementById('nav-search-view-all'),
    navHomeLinks: document.querySelectorAll('[data-nav-home]'),
    navFilterLinks: document.querySelectorAll('[data-nav-filter]'),
  };

  const ACTIVE_PILL_CLASSES = 'px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer bg-[#E50914] text-white border border-[#E50914]';
  const INACTIVE_PILL_CLASSES = 'px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer bg-[#141417] text-zinc-300 border border-white/[0.08] hover:border-white/25 hover:text-white';

  /**
   * Memuat profil & daftar koleksi pengguna yang sedang login agar tombol koleksi sinkron.
   */
  async function loadUserCollectionState() {
    const token = localStorage.getItem('token');
    if (!token) {
      state.userId = null;
      state.userCollectionItems = [];
      state.collectionIds.clear();
      renderNavigation();
      return;
    }

    try {
      const response = await apiFetch('/auth/me');
      const user = (response && (response.data || response.user)) || null;
      if (user) {
        state.userId = user.id;
        localStorage.setItem('userId', String(user.id));
        localStorage.setItem('userRole', user.role || 'user');
        localStorage.setItem('userName', user.name || 'Pengguna');
        renderNavigation();

        const userCollection = Array.isArray(user.collection) ? user.collection : [];
        state.userCollectionItems = userCollection;
        registerMediaItems(userCollection);
        state.collectionIds = new Set(userCollection.map((item) => item.id));
      }
    } catch (err) {
      // Penanganan 401 ditangani otomatis oleh apiFetch; abaikan error jaringan di sini
    }
  }

  /**
   * Mengatur tampilan loading, error, empty, collection-empty, atau grid katalog.
   */
  function setCatalogViewState(mode, errorMsg = '') {
    if (dom.loading) dom.loading.classList.toggle('hidden', mode !== 'loading');
    if (dom.errorBox) dom.errorBox.classList.toggle('hidden', mode !== 'error');
    if (dom.emptyBox) dom.emptyBox.classList.toggle('hidden', mode !== 'empty');
    if (dom.collectionEmptyBox) dom.collectionEmptyBox.classList.toggle('hidden', mode !== 'collection-empty');
    if (dom.grid) dom.grid.classList.toggle('hidden', mode !== 'grid');

    if (mode === 'error' && dom.errorMessage) {
      dom.errorMessage.textContent = errorMsg;
    }
  }

  /**
   * Mengambil daftar media dari GET /api/media dengan proteksi out-of-order response.
   */
  async function fetchCatalog(page = 1) {
    if (state.type === '__collection__') {
      renderCatalog();
      return;
    }

    const fetchSeq = ++state.latestFetchSeq;
    state.isLoading = true;
    state.currentPage = page;
    setCatalogViewState('loading');

    const params = new URLSearchParams();
    params.set('page', String(page));
    params.set('per_page', '12');
    if (state.search.trim() !== '') {
      params.set('search', state.search.trim());
    }
    if (state.type !== '') {
      params.set('type', state.type);
    }

    try {
      const response = await apiFetch(`/media?${params.toString()}`);
      if (fetchSeq !== state.latestFetchSeq) {
        return;
      }
      state.items = Array.isArray(response && response.data) ? response.data : [];
      state.meta = response && response.meta ? response.meta : null;
      registerMediaItems(state.items);
      renderCatalog();
    } catch (err) {
      if (fetchSeq !== state.latestFetchSeq) {
        return;
      }
      const errMsg = (err && err.isNetworkError)
        ? err.message
        : 'Gagal memuat daftar tayangan. Periksa koneksi server lalu coba lagi.';
      setCatalogViewState('error', errMsg);
      showToast(errMsg, 'error');
      if (dom.pagination) dom.pagination.classList.add('hidden');
      if (dom.resultSummary) dom.resultSummary.textContent = '';
    } finally {
      if (fetchSeq === state.latestFetchSeq) {
        state.isLoading = false;
      }
    }
  }

  /**
   * Membuat markup HTML kartu poster 2:3 secara aman menggunakan escapeHtml().
   * @param {Record<string, any>} item
   * @returns {string}
   */
  function createMediaCardHTML(item) {
    const title = escapeHtml(item.title || 'Tanpa Judul');
    const type = escapeHtml(item.type || 'Media');
    const year = escapeHtml(item.release_year || '-');
    const rating = item.rating !== null && item.rating !== undefined
      ? Number(item.rating).toFixed(1)
      : '0.0';
    const fallbackCover = escapeHtml(getFallbackCoverPath(item.cover_image));
    const coverUrl = escapeHtml(item.cover_url || fallbackCover);

    const isLoggedIn = Boolean(localStorage.getItem('token') && state.userId);
    const inCollection = state.collectionIds.has(item.id);
    const isPending = state.pendingCollectionIds.has(item.id);

    const plusIconSvg = '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14M5 12h14"/></svg>';
    const checkIconSvg = '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>';
    const starIconSvg = '<svg class="w-3 h-3 text-amber-400 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 5.88 6.49.94-4.7 4.58 1.11 6.46L12 17.3l-5.8 3.06 1.11-6.46-4.7-4.58 6.49-.94L12 2.5z"/></svg>';

    const collectionButtonHTML = isLoggedIn
      ? `
        <button
          type="button"
          data-collection-toggle="${item.id}"
          data-in-collection="${inCollection ? 'true' : 'false'}"
          aria-label="${inCollection ? 'Hapus dari koleksi' : 'Simpan ke koleksi'}"
          title="${inCollection ? 'Hapus dari koleksi' : 'Simpan ke koleksi'}"
          ${isPending ? 'disabled' : ''}
          class="absolute bottom-2.5 right-2.5 z-10 w-8 h-8 rounded-full inline-flex items-center justify-center transition-all duration-200 cursor-pointer shadow-lg disabled:opacity-50 disabled:cursor-not-allowed ${
            inCollection
              ? 'bg-emerald-600/90 text-white border border-emerald-400/50 backdrop-blur-sm hover:bg-[#E50914] hover:border-[#E50914]'
              : 'bg-black/70 text-white border border-white/15 backdrop-blur-sm hover:bg-[#E50914] hover:border-[#E50914]'
          }"
        >
          ${inCollection ? checkIconSvg : plusIconSvg}
        </button>
      `
      : '';

    return `
      <article data-open-detail-id="${item.id}" class="group flex flex-col cursor-pointer">
        <div class="relative aspect-[2/3] w-full overflow-hidden rounded-lg bg-[#141417] border border-white/[0.06] group-hover:border-white/20 mb-2.5 transition-colors duration-200">
          <img
            src="${coverUrl}"
            alt="Poster ${title}"
            class="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300 ease-out"
            loading="lazy"
            onerror="this.onerror=null; this.src='${fallbackCover}';"
          >
          <div class="absolute inset-0 bg-gradient-to-t from-[#0B0B0D]/85 via-[#0B0B0D]/20 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"></div>
          <div class="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0 transition-all duration-200 pointer-events-none">
            <span class="w-10 h-10 rounded-full bg-[#E50914]/90 text-white inline-flex items-center justify-center shadow-lg">
              <svg class="w-4 h-4 ml-0.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M7 5.25v13.5L18.5 12 7 5.25z"/>
              </svg>
            </span>
          </div>
          <span class="absolute top-2 left-2 px-2 py-0.5 rounded-full text-[10px] font-medium bg-[#0B0B0D]/80 text-zinc-200 border border-white/10 backdrop-blur-sm">
            ${type}
          </span>
          ${collectionButtonHTML}
        </div>
        <h3 class="text-xs sm:text-sm font-medium text-white truncate group-hover:text-[#FF1A25] transition-colors" title="${title}">
          ${title}
        </h3>
        <div class="mt-1 flex items-center justify-between text-[11px] text-zinc-400">
          <span>${year}</span>
          <span class="inline-flex items-center gap-1 font-medium text-zinc-200">
            ${starIconSvg}
            <span>${escapeHtml(rating)}</span>
          </span>
        </div>
      </article>
    `;
  }

  /**
   * Menyimpan seluruh objek media yang telah dimuat ke lookup map untuk Modal Detail.
   * @param {Record<string, any>[]} items
   */
  function registerMediaItems(items) {
    if (!Array.isArray(items)) {
      return;
    }
    items.forEach((item) => {
      if (item && item.id !== undefined && item.id !== null) {
        state.mediaById.set(Number(item.id), item);
      }
    });
  }

  /**
   * Mengurutkan daftar katalog yang sedang tampil sesuai dropdown Sort.
   * @param {Record<string, any>[]} items
   * @returns {Record<string, any>[]}
   */
  function getSortedCatalogItems(items) {
    const list = [...items];
    if (state.sortBy === 'rating') {
      list.sort((a, b) => (Number(b.rating || 0) - Number(a.rating || 0)) || (Number(b.id) - Number(a.id)));
    } else if (state.sortBy === 'title_asc') {
      list.sort((a, b) => String(a.title || '').localeCompare(String(b.title || ''), 'id', { sensitivity: 'base' }));
    } else {
      list.sort((a, b) => (Number(b.release_year || 0) - Number(a.release_year || 0)) || (Number(b.id) - Number(a.id)));
    }
    return list;
  }

  /**
   * Merender grid media dan kontrol pagination (termasuk mode tab Koleksi Saya).
   */
  function renderCatalog() {
    if (state.type === '__collection__') {
      const query = state.search.trim().toLowerCase();
      const filteredCollection = query === ''
        ? state.userCollectionItems
        : state.userCollectionItems.filter((item) =>
            String(item.title || '').toLowerCase().includes(query)
          );

      if (dom.resultSummary) {
        dom.resultSummary.textContent = `${filteredCollection.length} judul di koleksimu`;
      }
      if (dom.pagination) dom.pagination.classList.add('hidden');

      if (state.userCollectionItems.length === 0) {
        setCatalogViewState('collection-empty');
        return;
      }

      if (filteredCollection.length === 0) {
        setCatalogViewState('empty');
        return;
      }

      const sortedCollection = getSortedCatalogItems(filteredCollection);
      if (dom.grid) {
        dom.grid.innerHTML = sortedCollection.map(createMediaCardHTML).join('');
      }
      setCatalogViewState('grid');
      return;
    }

    if (dom.resultSummary) {
      const total = state.meta && typeof state.meta.total === 'number' ? state.meta.total : state.items.length;
      dom.resultSummary.textContent = `${total} judul tersedia`;
    }

    if (state.items.length === 0) {
      setCatalogViewState('empty');
      if (dom.pagination) dom.pagination.classList.add('hidden');
      return;
    }

    const sortedItems = getSortedCatalogItems(state.items);

    if (dom.grid) {
      dom.grid.innerHTML = sortedItems.map(createMediaCardHTML).join('');
    }
    setCatalogViewState('grid');

    if (dom.pagination && state.meta) {
      const current = state.meta.current_page || 1;
      const last = state.meta.last_page || 1;
      dom.pagination.classList.toggle('hidden', last <= 1);
      if (dom.pageIndicator) {
        dom.pageIndicator.textContent = `Halaman ${current} / ${last}`;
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
   * Memperbarui tombol koleksi di dalam Modal Detail agar selalu sinkron dengan state.
   */
  function syncDetailModalCollectionBtn() {
    if (!dom.detailCollectionBtn || state.activeDetailId === null) {
      return;
    }

    const mediaId = state.activeDetailId;
    const isLoggedIn = Boolean(localStorage.getItem('token') && state.userId);
    const inCollection = state.collectionIds.has(mediaId);
    const isPending = state.pendingCollectionIds.has(mediaId);

    const plusSvg = '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14M5 12h14"/></svg>';
    const checkSvg = '<svg class="w-4 h-4 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>';

    dom.detailCollectionBtn.disabled = isPending;

    if (!isLoggedIn) {
      dom.detailCollectionBtn.className = 'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-colors cursor-pointer bg-[#E50914] hover:bg-[#FF1A25] text-white';
      dom.detailCollectionBtn.innerHTML = `${plusSvg}<span>Masuk untuk Simpan</span>`;
      return;
    }

    if (isPending) {
      dom.detailCollectionBtn.innerHTML = '<span>Memproses...</span>';
      return;
    }

    if (inCollection) {
      dom.detailCollectionBtn.className = 'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-colors cursor-pointer border bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-[#E50914]/15 hover:text-[#FF4D56] hover:border-[#E50914]/40';
      dom.detailCollectionBtn.innerHTML = `${checkSvg}<span>Di Koleksi</span>`;
    } else {
      dom.detailCollectionBtn.className = 'inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-full text-xs sm:text-sm font-semibold transition-colors cursor-pointer bg-[#E50914] hover:bg-[#FF1A25] text-white';
      dom.detailCollectionBtn.innerHTML = `${plusSvg}<span>Koleksi</span>`;
    }
  }

  /**
   * Membuka Modal Detail Media berdasarkan ID media atau objek media.
   * @param {number | Record<string, any>} mediaOrId
   */
  function openMediaDetail(mediaOrId) {
    if (!dom.detailModal) {
      return;
    }

    const item = typeof mediaOrId === 'object' && mediaOrId !== null
      ? mediaOrId
      : state.mediaById.get(Number(mediaOrId));

    if (!item) {
      return;
    }

    state.activeDetailId = item.id ? Number(item.id) : null;

    const fallbackCover = getFallbackCoverPath(item.cover_image);
    const coverUrl = item.cover_url || fallbackCover;

    if (dom.detailPoster) {
      dom.detailPoster.onerror = () => {
        dom.detailPoster.onerror = null;
        dom.detailPoster.src = fallbackCover;
      };
      dom.detailPoster.src = coverUrl;
      dom.detailPoster.alt = `Poster ${item.title || ''}`;
    }

    if (dom.detailType) dom.detailType.textContent = item.type || 'Media';
    if (dom.detailYear) dom.detailYear.textContent = String(item.release_year || '-');
    if (dom.detailRating) {
      dom.detailRating.textContent = item.rating !== null && item.rating !== undefined
        ? Number(item.rating).toFixed(1)
        : '0.0';
    }
    if (dom.detailTitle) dom.detailTitle.textContent = item.title || 'Tanpa Judul';
    if (dom.detailGenre) dom.detailGenre.textContent = item.genre || '-';
    if (dom.detailSynopsis) {
      dom.detailSynopsis.textContent = item.synopsis || 'Sinopsis belum tersedia.';
    }

    if (dom.detailCollectionBtn) {
      dom.detailCollectionBtn.classList.toggle('hidden', state.activeDetailId === null);
    }
    syncDetailModalCollectionBtn();

    dom.detailModal.classList.remove('hidden');
    document.body.classList.add('overflow-hidden');
  }

  /**
   * Menutup Modal Detail Media.
   */
  function closeMediaDetail() {
    if (!dom.detailModal) {
      return;
    }
    dom.detailModal.classList.add('hidden');
    document.body.classList.remove('overflow-hidden');
    state.activeDetailId = null;
  }

  /**
   * Membuat kartu poster 2:3 untuk carousel Trends Now dari data asli database.
   * @param {Record<string, any>} item
   * @returns {string}
   */
  function createTrendCardHTML(item) {
    const title = escapeHtml(item.title || 'Tanpa Judul');
    const year = escapeHtml(item.release_year || '-');
    const rating = item.rating !== null && item.rating !== undefined
      ? Number(item.rating).toFixed(1)
      : '0.0';
    const genres = escapeHtml(item.genre || '');
    const fallbackCover = escapeHtml(getFallbackCoverPath(item.cover_image));
    const coverUrl = escapeHtml(item.cover_url || fallbackCover);

    return `
      <button
        type="button"
        data-open-detail-id="${item.id}"
        data-card-genres="${genres}"
        class="group w-36 sm:w-44 shrink-0 flex flex-col text-left cursor-pointer focus:outline-none"
      >
        <div class="relative aspect-[2/3] w-full rounded-lg overflow-hidden bg-[#141417] border border-white/[0.06] group-hover:border-white/20 mb-2 transition-colors duration-200">
          <img
            src="${coverUrl}"
            alt="${title}"
            class="w-full h-full object-cover group-hover:scale-[1.04] transition-transform duration-300 ease-out"
            loading="lazy"
            onerror="this.onerror=null; this.src='${fallbackCover}';"
          >
          <div class="absolute inset-0 bg-gradient-to-t from-[#0B0B0D]/80 via-transparent to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 pointer-events-none"></div>
          <div class="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 translate-y-1 group-hover:translate-y-0 transition-all duration-200 pointer-events-none">
            <span class="w-9 h-9 rounded-full bg-[#E50914]/90 text-white inline-flex items-center justify-center shadow-lg">
              <svg class="w-4 h-4 ml-0.5" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <path d="M7 5.25v13.5L18.5 12 7 5.25z"/>
              </svg>
            </span>
          </div>
        </div>
        <h3 class="text-xs sm:text-sm font-medium text-white truncate w-full group-hover:text-[#FF1A25] transition-colors">${title}</h3>
        <div class="mt-1 flex items-center justify-between w-full text-[11px] text-zinc-400">
          <span>${year}</span>
          <span class="inline-flex items-center gap-1 text-zinc-200 font-medium">
            <svg class="w-3 h-3 text-amber-400" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 5.88 6.49.94-4.7 4.58 1.11 6.46L12 17.3l-5.8 3.06 1.11-6.46-4.7-4.58 6.49-.94L12 2.5z"/></svg>
            ${escapeHtml(rating)}
          </span>
        </div>
      </button>
    `;
  }

  /**
   * Merender carousel Trends Now berdasarkan data API & filter genre aktif.
   */
  function renderTrendsCarousel() {
    if (!dom.trendsTrack) {
      return;
    }

    const filtered = state.activeTrendGenre === 'all'
      ? state.trendsItems
      : state.trendsItems.filter((item) =>
          String(item.genre || '').toLowerCase().includes(state.activeTrendGenre.toLowerCase())
        );

    if (filtered.length === 0) {
      dom.trendsTrack.innerHTML = '<div class="py-8 text-xs text-zinc-400">Belum ada judul untuk genre ini.</div>';
      return;
    }

    dom.trendsTrack.innerHTML = filtered.map(createTrendCardHTML).join('');
  }

  /**
   * Memuat data asli dari GET /api/media untuk mengisi carousel Trends Now.
   */
  /**
   * Menyelaraskan tampilan tombol + ADD LIST pada Hero Banner dengan status koleksi user.
   */
  function syncHeroAddBtn() {
    if (!dom.heroAddBtn) {
      return;
    }

    const item = state.heroItem;
    const plusIcon = '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14M5 12h14"/></svg>';
    const checkIcon = '<svg class="w-4 h-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>';

    if (!item || item.id === null || item.id === undefined) {
      dom.heroAddBtn.disabled = false;
      dom.heroAddBtn.className = 'inline-flex items-center gap-2 px-7 py-3 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white text-xs sm:text-sm font-semibold tracking-wider uppercase border border-white/15 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:opacity-50';
      dom.heroAddBtn.innerHTML = `${plusIcon}<span>ADD LIST</span>`;
      return;
    }

    const isLoggedIn = Boolean(localStorage.getItem('token') && state.userId);
    const inCollection = isLoggedIn && state.collectionIds.has(item.id);
    const isPending = state.pendingCollectionIds.has(item.id);

    dom.heroAddBtn.disabled = isPending;
    if (isPending) {
      dom.heroAddBtn.textContent = 'Memproses...';
      return;
    }

    if (inCollection) {
      dom.heroAddBtn.className = 'inline-flex items-center gap-2 px-7 py-3 rounded-full bg-emerald-500/20 hover:bg-emerald-500/30 text-emerald-300 text-xs sm:text-sm font-semibold tracking-wider uppercase border border-emerald-500/40 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400/50 disabled:opacity-50';
      dom.heroAddBtn.innerHTML = `${checkIcon}<span>IN LIST</span>`;
    } else {
      dom.heroAddBtn.className = 'inline-flex items-center gap-2 px-7 py-3 rounded-full bg-white/[0.08] hover:bg-white/[0.15] text-white text-xs sm:text-sm font-semibold tracking-wider uppercase border border-white/15 transition-colors cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-white/40 disabled:opacity-50';
      dom.heroAddBtn.innerHTML = `${plusIcon}<span>ADD LIST</span>`;
    }
  }

  /**
   * Memperbarui Hero Banner secara dinamis agar selalu sinkron dengan data media dari API.
   * @param {object} item
   */
  function renderHeroBanner(item) {
    if (!item) {
      return;
    }

    state.heroItem = item;
    const fallbackCover = getFallbackCoverPath(item.cover_image);
    const coverUrl = item.cover_url || fallbackCover;
    const rating = item.rating !== null && item.rating !== undefined
      ? Number(item.rating).toFixed(1)
      : '0.0';
    const metaParts = [item.type, item.genre].filter(Boolean);

    if (dom.heroBackdrop) {
      dom.heroBackdrop.onerror = () => {
        if (dom.heroBackdrop.getAttribute('data-fallback-applied') !== 'true') {
          dom.heroBackdrop.setAttribute('data-fallback-applied', 'true');
          dom.heroBackdrop.src = fallbackCover;
        } else {
          dom.heroBackdrop.onerror = null;
          dom.heroBackdrop.src = './assets/svg/bg-pattern.svg';
        }
      };
      dom.heroBackdrop.removeAttribute('data-fallback-applied');
      dom.heroBackdrop.src = coverUrl;
      dom.heroBackdrop.alt = item.title || '';
    }
    if (dom.heroRating) dom.heroRating.textContent = rating;
    if (dom.heroYear) dom.heroYear.textContent = String(item.release_year || '-');
    if (dom.heroGenre) dom.heroGenre.textContent = metaParts.join(' · ') || '-';
    if (dom.heroTitle) dom.heroTitle.textContent = item.title || 'Tanpa Judul';
    if (dom.heroSynopsis) {
      dom.heroSynopsis.textContent = item.synopsis || 'Sinopsis belum tersedia untuk judul ini.';
    }

    syncHeroAddBtn();
  }

  async function fetchTrendsMedia() {
    try {
      const response = await apiFetch('/media?page=1');
      const items = Array.isArray(response && response.data) ? response.data : [];
      state.trendsItems = items;
      registerMediaItems(items);
      if (items.length > 0) {
        renderHeroBanner(items[0]);
      }
      renderTrendsCarousel();
    } catch (err) {
      if (dom.trendsTrack) {
        dom.trendsTrack.innerHTML = '<div class="py-8 text-xs text-zinc-500">Gagal memuat daftar Trends Now.</div>';
      }
    }
  }

  /**
   * Menambah atau menghapus media dari koleksi pribadi pengguna dengan proteksi double-click.
   * @param {number} mediaId
   * @param {boolean} isInCollection
   * @param {HTMLButtonElement} btn
   */
  async function toggleCollection(mediaId, isInCollection, btn) {
    if (!state.userId || state.pendingCollectionIds.has(mediaId)) {
      return;
    }

    state.pendingCollectionIds.add(mediaId);
    btn.disabled = true;
    if (!btn.hasAttribute('data-collection-toggle')) {
      btn.textContent = 'Memproses...';
    }

    const mediaObj = state.mediaById.get(mediaId);
    const mediaTitle = (mediaObj && mediaObj.title) ? mediaObj.title : 'Media';

    try {
      if (isInCollection) {
        await apiFetch(`/users/${state.userId}/collection/${mediaId}`, {
          method: 'DELETE',
        });
        state.collectionIds.delete(mediaId);
        state.userCollectionItems = state.userCollectionItems.filter((item) => item.id !== mediaId);
        showToast(`${mediaTitle} dihapus dari koleksi`, 'info');
      } else {
        await apiFetch(`/users/${state.userId}/collection`, {
          method: 'POST',
          body: JSON.stringify({ media_id: mediaId }),
        });
        state.collectionIds.add(mediaId);
        if (mediaObj && !state.userCollectionItems.some((item) => item.id === mediaId)) {
          state.userCollectionItems.unshift(mediaObj);
        }
        showToast(`${mediaTitle} berhasil disimpan ke koleksi`, 'success');
      }
    } catch (err) {
      showToast(err.message || 'Gagal memperbarui koleksi.', 'error');
    } finally {
      state.pendingCollectionIds.delete(mediaId);
      renderCatalog();
      syncDetailModalCollectionBtn();
      syncHeroAddBtn();
    }
  }

  /**
   * Menyelaraskan highlight link aktif pada navbar (Home vs Koleksi) untuk desktop & mobile.
   * @param {string} selectedType
   */
  function syncNavbarActiveLinks(selectedType) {
    const isCollectionActive = selectedType === '__collection__';
    const isHomeActive = !isCollectionActive;

    dom.navHomeLinks.forEach((link) => {
      const isMobile = link.classList.contains('block');
      if (isMobile) {
        link.className = isHomeActive
          ? 'block px-3 py-2 text-white font-semibold bg-white/[0.06] rounded-lg'
          : 'block px-3 py-2 text-zinc-300 hover:text-white hover:bg-white/[0.06] rounded-lg';
      } else {
        link.className = isHomeActive
          ? 'text-white font-semibold hover:text-[#FF1A25] transition-colors'
          : 'text-zinc-300 hover:text-white transition-colors';
      }
      link.setAttribute('aria-current', isHomeActive ? 'page' : 'false');
    });

    dom.navFilterLinks.forEach((link) => {
      const isMobile = link.classList.contains('block');
      if (isMobile) {
        link.className = isCollectionActive
          ? 'block px-3 py-2 text-[#FF4D56] font-semibold bg-[#E50914]/10 rounded-lg'
          : 'block px-3 py-2 text-zinc-300 hover:text-white hover:bg-white/[0.06] rounded-lg';
      } else {
        link.className = isCollectionActive
          ? 'text-[#FF4D56] font-semibold transition-colors'
          : 'text-zinc-300 hover:text-white transition-colors';
      }
      link.setAttribute('aria-current', isCollectionActive ? 'page' : 'false');
    });
  }

  /**
   * Mengatur tombol aktif filter tipe pada katalog utama.
   * @param {string} selectedType
   */
  function activateCatalogType(selectedType) {
    state.type = selectedType;
    dom.typeButtons.forEach((btn) => {
      const isActive = (btn.getAttribute('data-catalog-type') || '') === selectedType;
      btn.setAttribute('aria-pressed', String(isActive));
      btn.className = isActive ? ACTIVE_PILL_CLASSES : INACTIVE_PILL_CLASSES;
    });
    if (dom.catalogHeading) {
      dom.catalogHeading.textContent = selectedType === '__collection__' ? 'Koleksi Saya' : 'Katalog';
    }
    syncNavbarActiveLinks(selectedType);
    syncActiveSearchChip();
    fetchCatalog(1);
  }

  /**
   * Mengatur interaksi horizontal carousel "Trends Now" dan filter genre-nya.
   */
  function setupTrendsCarousel() {
    if (dom.trendsTrack) {
      const scrollStep = () => Math.max(260, Math.floor(dom.trendsTrack.clientWidth * 0.72));

      if (dom.trendsPrev) {
        dom.trendsPrev.addEventListener('click', () => {
          dom.trendsTrack.scrollBy({ left: -scrollStep(), behavior: 'smooth' });
        });
      }

      if (dom.trendsNext) {
        dom.trendsNext.addEventListener('click', () => {
          dom.trendsTrack.scrollBy({ left: scrollStep(), behavior: 'smooth' });
        });
      }
    }

    if (dom.trendGenreBtns.length && dom.trendsTrack) {
      dom.trendGenreBtns.forEach((btn) => {
        btn.addEventListener('click', () => {
          const selectedGenre = btn.getAttribute('data-trend-genre') || 'all';
          state.activeTrendGenre = selectedGenre;

          dom.trendGenreBtns.forEach((other) => {
            const isActive = (other.getAttribute('data-trend-genre') || 'all') === selectedGenre;
            other.setAttribute('aria-pressed', String(isActive));
            other.className = isActive ? ACTIVE_PILL_CLASSES : INACTIVE_PILL_CLASSES;
          });

          renderTrendsCarousel();
          dom.trendsTrack.scrollTo({ left: 0, behavior: 'smooth' });
        });
      });
    }

    if (dom.trendsTrack) {
      dom.trendsTrack.addEventListener('click', (e) => {
        const card = e.target.closest('[data-open-detail-id]');
        if (!card) {
          return;
        }
        openMediaDetail(Number(card.getAttribute('data-open-detail-id')));
      });
    }
  }

  /**
   * Mengatur event listener untuk Modal Detail Media dan tombol Hero WATCH.
   */
  function setupDetailModal() {
    if (dom.detailModalClose) {
      dom.detailModalClose.addEventListener('click', closeMediaDetail);
    }

    if (dom.detailModal) {
      dom.detailModal.addEventListener('click', (e) => {
        if (e.target === dom.detailModal) {
          closeMediaDetail();
        }
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && dom.detailModal && !dom.detailModal.classList.contains('hidden')) {
        closeMediaDetail();
      }
    });

    if (dom.detailCollectionBtn) {
      dom.detailCollectionBtn.addEventListener('click', () => {
        if (state.activeDetailId === null) {
          return;
        }
        const isLoggedIn = Boolean(localStorage.getItem('token') && state.userId);
        if (!isLoggedIn) {
          window.location.href = 'login.html';
          return;
        }
        const inCollection = state.collectionIds.has(state.activeDetailId);
        toggleCollection(state.activeDetailId, inCollection, dom.detailCollectionBtn);
      });
    }

    if (dom.heroWatchBtn) {
      dom.heroWatchBtn.addEventListener('click', () => {
        const featured = state.heroItem || state.trendsItems[0] || state.items[0];
        if (featured) {
          openMediaDetail(featured);
        }
      });
    }

    if (dom.heroAddBtn) {
      dom.heroAddBtn.addEventListener('click', () => {
        const featured = state.heroItem || state.trendsItems[0] || state.items[0];
        if (!featured || featured.id === null || featured.id === undefined) {
          const catalogSection = document.getElementById('api-catalog');
          if (catalogSection) {
            catalogSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
          return;
        }
        const isLoggedIn = Boolean(localStorage.getItem('token') && state.userId);
        if (!isLoggedIn) {
          window.location.href = 'login.html';
          return;
        }
        const inCollection = state.collectionIds.has(featured.id);
        toggleCollection(featured.id, inCollection, dom.heroAddBtn);
      });
    }
  }

  /**
   * Menampilkan atau menyembunyikan chip reset pencarian di area filter kategori.
   */
  function syncActiveSearchChip() {
    if (!dom.activeSearchChip || !dom.activeSearchQuery) {
      return;
    }
    const query = state.search.trim();
    if (query.length > 0) {
      dom.activeSearchQuery.textContent = query;
      dom.activeSearchChip.classList.remove('hidden');
      dom.activeSearchChip.classList.add('inline-flex');
    } else {
      dom.activeSearchQuery.textContent = '';
      dom.activeSearchChip.classList.add('hidden');
      dom.activeSearchChip.classList.remove('inline-flex');
    }
  }

  /**
   * Mengatur Expandable Search Bar + Live Search Dropdown di Navbar.
   */
  function setupNavbarExpandableSearch() {
    if (!dom.navSearchWrapper || !dom.navSearchBox || !dom.navSearchToggle || !dom.navSearchInput) {
      return;
    }

    const openSearchBar = () => {
      state.navSearchOpen = true;
      dom.navSearchToggle.setAttribute('aria-expanded', 'true');
      dom.navSearchBox.classList.remove('w-9', 'border-transparent', 'bg-transparent');
      dom.navSearchBox.classList.add('w-64', 'lg:w-72', 'border-white/15', 'bg-[#141417]/95');
      dom.navSearchInput.classList.remove('w-0', 'opacity-0');
      dom.navSearchInput.classList.add('w-full', 'opacity-100', 'pr-1');
      if (dom.navSearchClose) dom.navSearchClose.classList.remove('hidden');
      setTimeout(() => dom.navSearchInput.focus(), 60);
    };

    const hideDropdown = () => {
      if (dom.navSearchDropdown) dom.navSearchDropdown.classList.add('hidden');
    };

    const closeSearchBar = () => {
      state.navSearchOpen = false;
      dom.navSearchToggle.setAttribute('aria-expanded', 'false');
      dom.navSearchBox.classList.add('w-9', 'border-transparent', 'bg-transparent');
      dom.navSearchBox.classList.remove('w-64', 'lg:w-72', 'border-white/15', 'bg-[#141417]/95');
      dom.navSearchInput.classList.add('w-0', 'opacity-0');
      dom.navSearchInput.classList.remove('w-full', 'opacity-100', 'pr-1');
      if (dom.navSearchClose) dom.navSearchClose.classList.add('hidden');
      hideDropdown();
    };

    const applySearchToCatalog = (query) => {
      const cleaned = query.trim();
      state.search = cleaned;
      syncActiveSearchChip();
      hideDropdown();
      fetchCatalog(1);
      const catalogSection = document.getElementById('api-catalog');
      if (catalogSection) {
        catalogSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }
    };

    const renderNavDropdown = (items) => {
      if (!dom.navSearchResults || !dom.navSearchEmpty || !dom.navSearchViewAll) {
        return;
      }

      if (items.length === 0) {
        dom.navSearchResults.innerHTML = '';
        dom.navSearchEmpty.textContent = 'Tidak ditemukan';
        dom.navSearchEmpty.classList.remove('hidden');
        dom.navSearchViewAll.classList.add('hidden');
        return;
      }

      dom.navSearchEmpty.classList.add('hidden');
      const starSvg = '<svg class="w-3 h-3 text-amber-400 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 5.88 6.49.94-4.7 4.58 1.11 6.46L12 17.3l-5.8 3.06 1.11-6.46-4.7-4.58 6.49-.94L12 2.5z"/></svg>';

      dom.navSearchResults.innerHTML = items.slice(0, 6).map((item) => {
        const title = escapeHtml(item.title || 'Tanpa Judul');
        const year = escapeHtml(item.release_year || '-');
        const type = escapeHtml(item.type || '-');
        const rating = item.rating !== null && item.rating !== undefined
          ? Number(item.rating).toFixed(1)
          : '0.0';
        const fallbackCover = escapeHtml(getFallbackCoverPath(item.cover_image));
        const coverUrl = escapeHtml(item.cover_url || fallbackCover);

        return `
          <button
            type="button"
            role="option"
            data-nav-result-title="${title}"
            class="w-full flex items-center gap-3 px-3.5 py-2.5 text-left hover:bg-white/[0.06] transition-colors cursor-pointer"
          >
            <div class="w-9 aspect-[2/3] rounded overflow-hidden bg-[#0B0B0D] border border-white/[0.06] shrink-0">
              <img
                src="${coverUrl}"
                alt="${title}"
                class="w-full h-full object-cover"
                onerror="this.onerror=null; this.src='${fallbackCover}';"
              >
            </div>
            <div class="min-w-0 flex-1">
              <p class="text-xs sm:text-sm font-medium text-white truncate">${title}</p>
              <div class="mt-0.5 flex items-center gap-2 text-[11px] text-zinc-400">
                <span>${year}</span>
                <span>&middot;</span>
                <span class="text-zinc-300">${type}</span>
                <span>&middot;</span>
                <span class="inline-flex items-center gap-1 text-zinc-200 font-medium">${starSvg}<span>${escapeHtml(rating)}</span></span>
              </div>
            </div>
          </button>
        `;
      }).join('');

      dom.navSearchViewAll.classList.remove('hidden');
    };

    const runNavLiveSearch = async (query) => {
      const trimmed = query.trim();
      if (trimmed === '') {
        hideDropdown();
        return;
      }

      const seq = ++state.latestNavSearchSeq;
      if (dom.navSearchDropdown) dom.navSearchDropdown.classList.remove('hidden');
      if (dom.navSearchLoading) dom.navSearchLoading.classList.remove('hidden');
      if (dom.navSearchEmpty) dom.navSearchEmpty.classList.add('hidden');
      if (dom.navSearchResults) dom.navSearchResults.innerHTML = '';
      if (dom.navSearchViewAll) dom.navSearchViewAll.classList.add('hidden');

      try {
        const res = await apiFetch(`/media?search=${encodeURIComponent(trimmed)}`);
        if (seq !== state.latestNavSearchSeq) {
          return;
        }
        const items = Array.isArray(res && res.data) ? res.data : [];
        if (dom.navSearchLoading) dom.navSearchLoading.classList.add('hidden');
        renderNavDropdown(items);
      } catch (err) {
        if (seq !== state.latestNavSearchSeq) {
          return;
        }
        if (dom.navSearchLoading) dom.navSearchLoading.classList.add('hidden');
        if (dom.navSearchEmpty) {
          dom.navSearchEmpty.textContent = 'Gagal memuat hasil pencarian';
          dom.navSearchEmpty.classList.remove('hidden');
        }
      }
    };

    dom.navSearchToggle.addEventListener('click', () => {
      if (!state.navSearchOpen) {
        openSearchBar();
      } else if (dom.navSearchInput.value.trim() !== '') {
        applySearchToCatalog(dom.navSearchInput.value);
      } else {
        closeSearchBar();
      }
    });

    if (dom.navSearchClose) {
      dom.navSearchClose.addEventListener('click', () => {
        if (dom.navSearchInput.value.trim() !== '') {
          dom.navSearchInput.value = '';
          hideDropdown();
          dom.navSearchInput.focus();
        } else {
          closeSearchBar();
        }
      });
    }

    dom.navSearchInput.addEventListener('input', (e) => {
      const value = e.target.value;
      clearTimeout(navSearchDebounceTimer);
      if (value.trim() === '') {
        hideDropdown();
        return;
      }
      navSearchDebounceTimer = setTimeout(() => {
        runNavLiveSearch(value);
      }, 300);
    });

    dom.navSearchInput.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        dom.navSearchInput.value = '';
        closeSearchBar();
      } else if (e.key === 'Enter') {
        e.preventDefault();
        applySearchToCatalog(dom.navSearchInput.value);
      }
    });

    if (dom.navSearchResults) {
      dom.navSearchResults.addEventListener('click', (e) => {
        const option = e.target.closest('[data-nav-result-title]');
        if (!option) {
          return;
        }
        const selectedTitle = option.getAttribute('data-nav-result-title') || '';
        dom.navSearchInput.value = selectedTitle;
        applySearchToCatalog(selectedTitle);
      });
    }

    if (dom.navSearchViewAll) {
      dom.navSearchViewAll.addEventListener('click', () => {
        applySearchToCatalog(dom.navSearchInput.value);
      });
    }

    document.addEventListener('click', (e) => {
      if (!dom.navSearchWrapper.contains(e.target)) {
        hideDropdown();
        if (state.navSearchOpen && dom.navSearchInput.value.trim() === '') {
          closeSearchBar();
        }
      }
    });
  }

  /**
   * Memasang seluruh event listener interaksi pada index.html.
   */
  function setupEventListeners() {
    setupTrendsCarousel();
    setupDetailModal();
    setupNavbarExpandableSearch();

    dom.navHomeLinks.forEach((link) => {
      link.addEventListener('click', () => {
        if (state.type !== '') {
          activateCatalogType('');
        } else {
          syncNavbarActiveLinks('');
        }
      });
    });

    dom.navFilterLinks.forEach((link) => {
      link.addEventListener('click', (e) => {
        e.preventDefault();
        const filterType = link.getAttribute('data-nav-filter') || '';
        activateCatalogType(filterType);
        const catalogSection = document.getElementById('api-catalog');
        if (catalogSection) {
          catalogSection.scrollIntoView({ behavior: 'smooth', block: 'start' });
        }
      });
    });

    if (dom.activeSearchChip) {
      dom.activeSearchChip.addEventListener('click', () => {
        state.search = '';
        if (dom.navSearchInput) dom.navSearchInput.value = '';
        syncActiveSearchChip();
        fetchCatalog(1);
      });
    }

    dom.typeButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        const selectedType = btn.getAttribute('data-catalog-type') || '';
        activateCatalogType(selectedType);
      });
    });

    if (dom.retryBtn) {
      dom.retryBtn.addEventListener('click', () => {
        fetchCatalog(state.currentPage);
      });
    }

    if (dom.collectionExploreBtn) {
      dom.collectionExploreBtn.addEventListener('click', () => {
        activateCatalogType('');
      });
    }

    if (dom.resetFilterBtn) {
      dom.resetFilterBtn.addEventListener('click', () => {
        state.search = '';
        state.sortBy = 'latest';
        if (dom.navSearchInput) dom.navSearchInput.value = '';
        if (dom.sortSelect) dom.sortSelect.value = 'latest';
        syncActiveSearchChip();
        activateCatalogType('');
      });
    }

    if (dom.sortSelect) {
      dom.sortSelect.addEventListener('change', (e) => {
        state.sortBy = e.target.value || 'latest';
        renderCatalog();
      });
    }

    if (dom.prevPageBtn) {
      dom.prevPageBtn.addEventListener('click', () => {
        if (state.currentPage > 1 && !state.isLoading) {
          fetchCatalog(state.currentPage - 1);
        }
      });
    }

    if (dom.nextPageBtn) {
      dom.nextPageBtn.addEventListener('click', () => {
        const last = state.meta && state.meta.last_page ? state.meta.last_page : 1;
        if (state.currentPage < last && !state.isLoading) {
          fetchCatalog(state.currentPage + 1);
        }
      });
    }

    if (dom.grid) {
      dom.grid.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-collection-toggle]');
        if (btn) {
          e.stopPropagation();
          const mediaId = Number(btn.getAttribute('data-collection-toggle'));
          const isInCollection = btn.getAttribute('data-in-collection') === 'true';
          toggleCollection(mediaId, isInCollection, btn);
          return;
        }

        const card = e.target.closest('[data-open-detail-id]');
        if (card) {
          openMediaDetail(Number(card.getAttribute('data-open-detail-id')));
        }
      });
    }

    // Sinkronkan ulang navigasi & status koleksi saat akun berubah di tab lain atau BFCache restore
    window.addEventListener('flipplay:auth-changed', async () => {
      await loadUserCollectionState();
      renderCatalog();
      syncDetailModalCollectionBtn();
      syncHeroAddBtn();
    });

    window.addEventListener('pageshow', async (event) => {
      if (event.persisted) {
        renderNavigation();
        await loadUserCollectionState();
        renderCatalog();
        syncDetailModalCollectionBtn();
        syncHeroAddBtn();
      }
    });
  }

  /**
   * Menjalankan Cinematic Splash Screen Intro 1x per sesi tab (~1.3 detik)
   * secara non-blocking agar proses fetch katalog tetap berjalan di background.
   */
  function initSplashScreen() {
    const splash = document.getElementById('flipplay-splash');
    if (!splash) {
      return;
    }

    let alreadySeen = false;
    try {
      alreadySeen = sessionStorage.getItem('flipplay_splash_seen') === 'true';
    } catch (err) {
      alreadySeen = false;
    }

    const prefersReducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (alreadySeen || prefersReducedMotion) {
      splash.remove();
      return;
    }

    try {
      sessionStorage.setItem('flipplay_splash_seen', 'true');
    } catch (err) {
      // Abaikan jika sessionStorage tidak tersedia
    }

    // Frame 1: Ikon play muncul di tengah
    requestAnimationFrame(() => {
      splash.classList.add('splash-enter');
    });

    // ~320ms: Ikon bergeser ke kiri sambil memunculkan tulisan FLIPPLAY
    setTimeout(() => {
      splash.classList.add('splash-reveal');
    }, 320);

    // ~940ms: Splash screen mulai memudar halus (360ms -> selesai ~1300ms)
    setTimeout(() => {
      splash.classList.add('splash-fade-out');
    }, 940);

    // ~1320ms: Hapus splash screen dari DOM agar tidak menghalangi klik
    setTimeout(() => {
      if (splash.parentNode) {
        splash.remove();
      }
    }, 1320);
  }

  document.addEventListener('DOMContentLoaded', async () => {
    initSplashScreen();
    setupEventListeners();
    await loadUserCollectionState();
    fetchTrendsMedia();
    fetchCatalog(1);
  });
})();
