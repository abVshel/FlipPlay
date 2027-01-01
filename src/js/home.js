/**
 * FlipPlay — Controller Katalog Halaman Utama (index.html)
 * Mengintegrasikan GET /api/media, carousel Trends Now, dan koleksi pribadi pengguna.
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
    pendingCollectionIds: new Set(),
    latestFetchSeq: 0,
    latestNavSearchSeq: 0,
    navSearchOpen: false,
  };

  let searchDebounceTimer = null;
  let navSearchDebounceTimer = null;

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
    trendsTrack: document.getElementById('trends-track'),
    trendsPrev: document.getElementById('trends-prev'),
    trendsNext: document.getElementById('trends-next'),
    trendGenreBtns: document.querySelectorAll('[data-trend-genre]'),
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
    navFilterLinks: document.querySelectorAll('[data-nav-filter]'),
  };

  const ACTIVE_PILL_CLASSES = 'px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer bg-[#E50914] text-white border border-[#E50914]';
  const INACTIVE_PILL_CLASSES = 'px-4 py-1.5 rounded-full text-xs font-medium transition-colors cursor-pointer bg-[#141417] text-zinc-300 border border-white/[0.08] hover:border-white/25 hover:text-white';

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
      dom.toast.className = 'rounded-xl border border-[#E50914]/40 bg-[#E50914]/15 px-4 py-2.5 text-xs sm:text-sm text-red-200';
    } else {
      dom.toast.className = 'rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-xs sm:text-sm text-emerald-300';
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

        state.collectionIds = new Set(
          Array.isArray(user.collection) ? user.collection.map((item) => item.id) : []
        );

        if (dom.collectionBanner && dom.collectionCount) {
          dom.collectionCount.textContent = String(state.collectionIds.size);
          dom.collectionBanner.classList.remove('hidden');
        }
      }
    } catch (err) {
      // Penanganan 401 ditangani otomatis oleh apiFetch; abaikan error jaringan di sini
    }
  }

  /**
   * Mengatur tampilan loading, error, empty, atau grid katalog.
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
   * Mengambil daftar media dari GET /api/media dengan proteksi out-of-order response.
   */
  async function fetchCatalog(page = 1) {
    const fetchSeq = ++state.latestFetchSeq;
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
      if (fetchSeq !== state.latestFetchSeq) {
        return;
      }
      state.items = Array.isArray(response && response.data) ? response.data : [];
      state.meta = response && response.meta ? response.meta : null;
      renderCatalog();
    } catch (err) {
      if (fetchSeq !== state.latestFetchSeq) {
        return;
      }
      setCatalogViewState(
        'error',
        (err && err.isNetworkError)
          ? err.message
          : 'Gagal memuat daftar tayangan. Periksa koneksi server lalu coba lagi.'
      );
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

    const plusIconSvg = '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M12 5v14M5 12h14"/></svg>';
    const checkIconSvg = '<svg class="w-3.5 h-3.5 shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" aria-hidden="true"><path stroke-linecap="round" stroke-linejoin="round" d="M5 13l4 4L19 7"/></svg>';
    const starIconSvg = '<svg class="w-3 h-3 text-amber-400 shrink-0" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 5.88 6.49.94-4.7 4.58 1.11 6.46L12 17.3l-5.8 3.06 1.11-6.46-4.7-4.58 6.49-.94L12 2.5z"/></svg>';

    const collectionButtonHTML = isLoggedIn
      ? `
        <button
          type="button"
          data-collection-toggle="${item.id}"
          data-in-collection="${inCollection ? 'true' : 'false'}"
          ${isPending ? 'disabled' : ''}
          class="mt-2 w-full inline-flex items-center justify-center gap-1.5 px-2.5 py-1.5 rounded-full text-[11px] font-medium transition-colors cursor-pointer disabled:opacity-50 disabled:cursor-not-allowed border ${
            inCollection
              ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/35 hover:bg-[#E50914]/15 hover:text-[#FF4D56] hover:border-[#E50914]/40'
              : 'bg-[#141417] text-zinc-200 border-white/10 hover:bg-[#E50914] hover:text-white hover:border-[#E50914]'
          }"
        >
          ${isPending ? '<span>Memproses...</span>' : `${inCollection ? checkIconSvg : plusIconSvg}<span>${inCollection ? 'Di Koleksi' : 'Koleksi'}</span>`}
        </button>
      `
      : '';

    return `
      <article class="group flex flex-col">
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
        ${collectionButtonHTML}
      </article>
    `;
  }

  /**
   * Merender grid media dan kontrol pagination.
   */
  function renderCatalog() {
    if (dom.resultSummary) {
      const total = state.meta && typeof state.meta.total === 'number' ? state.meta.total : state.items.length;
      dom.resultSummary.textContent = `${total} judul tersedia`;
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
    btn.textContent = 'Memproses...';

    try {
      if (isInCollection) {
        const res = await apiFetch(`/users/${state.userId}/collection/${mediaId}`, {
          method: 'DELETE',
        });
        state.collectionIds.delete(mediaId);
        showToast((res && res.message) || 'Dihapus dari koleksi.');
      } else {
        const res = await apiFetch(`/users/${state.userId}/collection`, {
          method: 'POST',
          body: JSON.stringify({ media_id: mediaId }),
        });
        state.collectionIds.add(mediaId);
        showToast((res && res.message) || 'Ditambahkan ke koleksi.');
      }

      if (dom.collectionCount) {
        dom.collectionCount.textContent = String(state.collectionIds.size);
      }
    } catch (err) {
      showToast(err.message || 'Gagal memperbarui koleksi.', 'error');
    } finally {
      state.pendingCollectionIds.delete(mediaId);
      renderCatalog();
    }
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

          dom.trendGenreBtns.forEach((other) => {
            const isActive = (other.getAttribute('data-trend-genre') || 'all') === selectedGenre;
            other.setAttribute('aria-pressed', String(isActive));
            other.className = isActive ? ACTIVE_PILL_CLASSES : INACTIVE_PILL_CLASSES;
          });

          dom.trendsTrack.querySelectorAll('[data-card-genres]').forEach((card) => {
            const genres = (card.getAttribute('data-card-genres') || '').toLowerCase();
            const visible = selectedGenre === 'all' || genres.includes(selectedGenre.toLowerCase());
            card.classList.toggle('hidden', !visible);
          });

          dom.trendsTrack.scrollTo({ left: 0, behavior: 'smooth' });
        });
      });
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
      if (dom.searchInput) dom.searchInput.value = cleaned;
      if (dom.clearSearchBtn) dom.clearSearchBtn.classList.toggle('hidden', cleaned.length === 0);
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
    setupNavbarExpandableSearch();

    dom.navFilterLinks.forEach((link) => {
      link.addEventListener('click', () => {
        const filterType = link.getAttribute('data-nav-filter') || '';
        activateCatalogType(filterType);
      });
    });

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
        activateCatalogType(selectedType);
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
        if (dom.searchInput) dom.searchInput.value = '';
        if (dom.clearSearchBtn) dom.clearSearchBtn.classList.add('hidden');
        activateCatalogType('');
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
        if (!btn) {
          return;
        }
        const mediaId = Number(btn.getAttribute('data-collection-toggle'));
        const isInCollection = btn.getAttribute('data-in-collection') === 'true';
        toggleCollection(mediaId, isInCollection, btn);
      });
    }

    // Sinkronkan ulang navigasi & status koleksi saat akun berubah di tab lain atau BFCache restore
    window.addEventListener('flipplay:auth-changed', async () => {
      await loadUserCollectionState();
      renderCatalog();
    });

    window.addEventListener('pageshow', async (event) => {
      if (event.persisted) {
        renderNavigation();
        await loadUserCollectionState();
        renderCatalog();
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
    fetchCatalog(1);
  });
})();
