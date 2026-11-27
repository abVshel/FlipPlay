/**
 * FlipPlay — The Vibe Grid Controller
 * 
 * Modul JavaScript untuk mengambil data anime dari public API Tenrai (skema Jikan v4),
 * mengelola state pencarian real-time, dan memfilter konten berdasarkan "Aura".
 * 
 * Arsitektur:
 * 1. State Management
 * 2. Sanitasi HTML (XSS Protection)
 * 3. Aturan Aura Discovery (Explainable Metadata Rules)
 * 4. Fetch API dengan Error Handling & Caching
 * 5. Pipeline Filter (Search + Aura) menggunakan Array Methods (.filter, .map, .some)
 * 6. Dynamic Template Literals Rendering
 * 7. Event Listeners (input, click)
 */

(function () {
  'use strict';

  // ==========================================
  // 1. STATE MANAGEMENT
  // ==========================================
  const state = {
    items: [],           // Data mentah dari API
    filteredItems: [],   // Data hasil filter aktif
    searchQuery: '',     // Kata kunci pencarian
    activeAura: 'all',   // 'all' | 'high-energy' | 'melancholy' | 'binge-mode'
    isLoading: false,    // Status memuat
    error: null,         // Pesan error jika gagal
    usingBackup: false   // Indikator jika data cadangan digunakan
  };

  // Endpoint tunggal API Tenrai (Cloudflare Edge CDN Singapura, kompatibel skema Jikan v4)
  const TENRAI_API_URL = 'https://api.tenrai.org/v1/top/anime?limit=25';
  const API_TIMEOUT_MS = 7000;

  // ==========================================
  // 2. DATA CADANGAN (CURATED FALLBACK DATA)
  // Digunakan jika API Tenrai mengalami rate-limit (HTTP 429), offline, atau kendala jaringan
  // ==========================================
  const BACKUP_ANIME_DATA = [
    {
      mal_id: 5114,
      title: "Fullmetal Alchemist: Brotherhood",
      title_english: "Fullmetal Alchemist: Brotherhood",
      score: 9.10,
      year: 2009,
      episodes: 64,
      type: "TV",
      synopsis: "Setelah ritual transmutasi manusia gagal, dua bersaudara Edward dan Alphonse Elric berkelana mencari Batu Bertuah untuk memulihkan tubuh mereka.",
      images: {
        webp: {
          image_url: "assets/images/manga-fma.jpg",
          large_image_url: "assets/images/manga-fma.jpg"
        }
      },
      genres: [{ name: "Action" }, { name: "Adventure" }, { name: "Drama" }, { name: "Fantasy" }],
      themes: [{ name: "Military" }],
      url: "https://myanimelist.net/anime/5114"
    },
    {
      mal_id: 16498,
      title: "Attack on Titan (Shingeki no Kyojin)",
      title_english: "Attack on Titan",
      score: 8.55,
      year: 2013,
      episodes: 25,
      type: "TV",
      synopsis: "Umat manusia yang terkurung di balik tiga lapis dinding raksasa berjuang mempertahankan hidup dari serangan makhluk pemangsa berwujud Titan.",
      images: {
        webp: {
          image_url: "assets/images/manga-aot.jpg",
          large_image_url: "assets/images/manga-aot.jpg"
        }
      },
      genres: [{ name: "Action" }, { name: "Suspense" }, { name: "Drama" }],
      themes: [{ name: "Gore" }, { name: "Survival" }],
      url: "https://myanimelist.net/anime/16498"
    },
    {
      mal_id: 32281,
      title: "Your Name (Kimi no Na wa.)",
      title_english: "Your Name",
      score: 8.84,
      year: 2016,
      episodes: 1,
      type: "Movie",
      synopsis: "Mitsuha dan Taki bertukar tubuh secara misterius saat tidur dan membentuk ikatan batin melintasi ruang dan waktu sebelum komet jatuh.",
      images: {
        webp: {
          image_url: "assets/images/anime-cover.png",
          large_image_url: "assets/images/anime-cover.png"
        }
      },
      genres: [{ name: "Drama" }, { name: "Romance" }, { name: "Supernatural" }],
      themes: [],
      url: "https://myanimelist.net/anime/32281"
    },
    {
      mal_id: 28851,
      title: "A Silent Voice (Koe no Katachi)",
      title_english: "A Silent Voice",
      score: 8.93,
      year: 2016,
      episodes: 1,
      type: "Movie",
      synopsis: "Shouya Ishida berusaha menebus dosa masa lalunya setelah pernah merundung gadis tunarungu bernama Shouko Nishimiya di bangku sekolah dasar.",
      images: {
        webp: {
          image_url: "assets/images/anime-silent-voice.jpg",
          large_image_url: "assets/images/anime-silent-voice.jpg"
        }
      },
      genres: [{ name: "Drama" }, { name: "Award Winning" }],
      themes: [{ name: "Psychological" }, { name: "Romantic Subtext" }],
      url: "https://myanimelist.net/anime/28851"
    },
    {
      mal_id: 199,
      title: "Spirited Away (Sen to Chihiro no Kamikakushi)",
      title_english: "Spirited Away",
      score: 8.77,
      year: 2001,
      episodes: 1,
      type: "Movie",
      synopsis: "Chihiro tersesat di dunia roh pemandian mistis dan harus bekerja keras demi menyelamatkan kedua orang tuanya yang berubah menjadi babi.",
      images: {
        webp: {
          image_url: "assets/images/anime-spirited-away.png",
          large_image_url: "assets/images/anime-spirited-away.png"
        }
      },
      genres: [{ name: "Adventure" }, { name: "Award Winning" }, { name: "Supernatural" }],
      themes: [{ name: "Mythology" }],
      url: "https://myanimelist.net/anime/199"
    },
    {
      mal_id: 21,
      title: "One Piece",
      title_english: "One Piece",
      score: 8.72,
      year: 1999,
      episodes: 1100,
      type: "TV",
      synopsis: "Monkey D. Luffy bersama kru Bajak Laut Topi Jerami mengarungi samudera Grand Line demi menemukan harta karun legendaris One Piece.",
      images: {
        webp: {
          image_url: "assets/images/manga-cover.jpg",
          large_image_url: "assets/images/manga-cover.jpg"
        }
      },
      genres: [{ name: "Action" }, { name: "Adventure" }, { name: "Fantasy" }],
      themes: [],
      url: "https://myanimelist.net/anime/21"
    },
    {
      mal_id: 1535,
      title: "Death Note",
      title_english: "Death Note",
      score: 8.62,
      year: 2006,
      episodes: 37,
      type: "TV",
      synopsis: "Siswa jenius Light Yagami memanfaatkan buku kematian milik Shinigami untuk menciptakan dunia tanpa kejahatan, memicu duel otak dengan detektif L.",
      images: {
        webp: {
          image_url: "assets/images/manga-death-note.jpg",
          large_image_url: "assets/images/manga-death-note.jpg"
        }
      },
      genres: [{ name: "Supernatural" }, { name: "Suspense" }],
      themes: [{ name: "Psychological" }],
      url: "https://myanimelist.net/anime/1535"
    },
    {
      mal_id: 38000,
      title: "Demon Slayer: Kimetsu no Yaiba",
      title_english: "Demon Slayer",
      score: 8.48,
      year: 2019,
      episodes: 26,
      type: "TV",
      synopsis: "Tanjiro Kamado bergabung dengan Korps Pembasmi Iblis demi menyembuhkan adiknya, Nezuko, yang berubah menjadi iblis setelah keluarganya dibantai.",
      images: {
        webp: {
          image_url: "https://cdn.myanimelist.net/images/anime/1286/99889l.webp",
          large_image_url: "https://cdn.myanimelist.net/images/anime/1286/99889l.webp"
        }
      },
      genres: [{ name: "Action" }, { name: "Fantasy" }],
      themes: [{ name: "Historical" }],
      url: "https://myanimelist.net/anime/38000"
    },
    {
      mal_id: 9253,
      title: "Steins;Gate",
      title_english: "Steins;Gate",
      score: 9.07,
      year: 2011,
      episodes: 24,
      type: "TV",
      synopsis: "Rintaro Okabe tanpa sengaja menemukan mesin waktu melalui microwave telepon, menyeretnya ke dalam konspirasi global dan distopia waktu.",
      images: {
        webp: {
          image_url: "https://cdn.myanimelist.net/images/anime/1935/127974l.webp",
          large_image_url: "https://cdn.myanimelist.net/images/anime/1935/127974l.webp"
        }
      },
      genres: [{ name: "Drama" }, { name: "Sci-Fi" }, { name: "Suspense" }],
      themes: [{ name: "Psychological" }, { name: "Time Travel" }],
      url: "https://myanimelist.net/anime/9253"
    },
    {
      mal_id: 11061,
      title: "Hunter x Hunter (2011)",
      title_english: "Hunter x Hunter",
      score: 9.03,
      year: 2011,
      episodes: 148,
      type: "TV",
      synopsis: "Gon Freecss memulai petualangan berbahaya mengikuti Ujian Hunter demi mencari keberadaan ayahnya yang seorang Hunter legendaris.",
      images: {
        webp: {
          image_url: "https://cdn.myanimelist.net/images/anime/1337/99013l.webp",
          large_image_url: "https://cdn.myanimelist.net/images/anime/1337/99013l.webp"
        }
      },
      genres: [{ name: "Action" }, { name: "Adventure" }, { name: "Fantasy" }],
      themes: [],
      url: "https://myanimelist.net/anime/11061"
    },
    {
      mal_id: 48583,
      title: "Suzume (Suzume no Tojimari)",
      title_english: "Suzume",
      score: 8.32,
      year: 2022,
      episodes: 1,
      type: "Movie",
      synopsis: "Gadis SMA berusia 17 tahun mengembara melintasi Jepang untuk menutup pintu misterius yang menjadi portal penyebab bencana alam gempa bumi.",
      images: {
        webp: {
          image_url: "assets/images/anime-suzume.jpg",
          large_image_url: "assets/images/anime-suzume.jpg"
        }
      },
      genres: [{ name: "Adventure" }, { name: "Fantasy" }],
      themes: [{ name: "Mythology" }],
      url: "https://myanimelist.net/anime/48583"
    },
    {
      mal_id: 38826,
      title: "Weathering with You (Tenki no Ko)",
      title_english: "Weathering with You",
      score: 8.30,
      year: 2019,
      episodes: 1,
      type: "Movie",
      synopsis: "Kisah pemuda pelarian dan gadis ajaib bernama Hina yang memiliki kekuatan memanggil matahari di tengah hujan abadi Tokyo.",
      images: {
        webp: {
          image_url: "assets/images/anime-weathering.jpg",
          large_image_url: "assets/images/anime-weathering.jpg"
        }
      },
      genres: [{ name: "Drama" }, { name: "Fantasy" }, { name: "Romance" }],
      themes: [],
      url: "https://myanimelist.net/anime/38826"
    }
  ];

  // ==========================================
  // 3. SANITASI HTML (XSS DEFENSE)
  // ==========================================
  function escapeHTML(str) {
    if (str === null || str === undefined) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  // ==========================================
  // 4. ATURAN AURA DISCOVERY (EXPLAINABLE METADATA RULES)
  // Menentukan kecocokan aura berdasarkan genre, tema, skor, dan jumlah episode
  // ==========================================
  const AURA_RULES = {
    // ⚡ High Energy: Genre aksi, petualangan, shounen, olahraga berkecepatan tinggi
    'high-energy': {
      label: 'High Energy',
      icon: '⚡',
      badgeColor: 'bg-amber-500/20 text-amber-300 border-amber-500/40',
      description: 'Aksi dinamis, pertarungan epik, dan tempo cepat (Action, Adventure, Sports, Sci-Fi).',
      matches: function (item) {
        const targetGenres = ['Action', 'Adventure', 'Sports', 'Sci-Fi', 'Shounen', 'Supernatural', 'Comedy'];
        const allItemGenres = (item.genres || []).map(g => g.name);
        const allItemThemes = (item.themes || []).map(t => t.name);
        return allItemGenres.some(name => targetGenres.includes(name)) ||
               allItemThemes.some(name => targetGenres.includes(name));
      }
    },

    // 🌧️ Melancholy: Drama emosional, romansa, psikologis, atau reflektif
    'melancholy': {
      label: 'Melancholy',
      icon: '🌧️',
      badgeColor: 'bg-sky-500/20 text-sky-300 border-sky-500/40',
      description: 'Kisah mendalam, penuh emosi, romansa, dan refleksi hidup (Drama, Romance, Psychological, Slice of Life).',
      matches: function (item) {
        const targetGenres = ['Drama', 'Romance', 'Psychological', 'Slice of Life', 'Mystery', 'Suspense'];
        const allItemGenres = (item.genres || []).map(g => g.name);
        const allItemThemes = (item.themes || []).map(t => t.name);
        return allItemGenres.some(name => targetGenres.includes(name)) ||
               allItemThemes.some(name => targetGenres.includes(name));
      }
    },

    // 🍿 Binge Mode: Serial dengan skor tinggi (≥ 8.0) atau episode panjang cocok untuk maraton nonton
    'binge-mode': {
      label: 'Binge Mode',
      icon: '🍿',
      badgeColor: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
      description: 'Karya berating tinggi (skor ≥ 8.0) atau serial berseri yang memikat untuk ditonton maraton.',
      matches: function (item) {
        const score = typeof item.score === 'number' ? item.score : 0;
        const episodes = typeof item.episodes === 'number' ? item.episodes : 0;
        // Binge Mode cocok untuk series rating tinggi (>= 8.0) atau series berseri (>= 12 episode)
        return (score >= 8.2) || (episodes >= 12 && score >= 7.8);
      }
    }
  };

  /**
   * Menemukan semua aura yang cocok untuk satu item anime
   * Digunakan untuk menandai kartu dengan tag aura visual
   */
  function getMatchedAuras(item) {
    const matched = [];
    if (AURA_RULES['high-energy'].matches(item)) matched.push('high-energy');
    if (AURA_RULES['melancholy'].matches(item)) matched.push('melancholy');
    if (AURA_RULES['binge-mode'].matches(item)) matched.push('binge-mode');
    return matched;
  }

  // ==========================================
  // 5. FETCH API & NETWORK LOGIC
  // ==========================================
  async function fetchContent(useCache = true) {
    state.isLoading = true;
    state.error = null;
    state.usingBackup = false;
    updateUIStates();

    // 1. Cek cache in-memory / sessionStorage untuk menghindari repeated requests
    if (useCache) {
      try {
        const cached = sessionStorage.getItem('flipplay_vibe_cache');
        if (cached) {
          const parsed = JSON.parse(cached);
          if (Array.isArray(parsed) && parsed.length > 0) {
            console.log('[The Vibe Grid] Memuat dari cache sesi:', parsed.length, 'judul.');
            state.items = parsed;
            state.isLoading = false;
            applyFilters();
            return;
          }
        }
      } catch (cacheErr) {
        console.warn('[The Vibe Grid] Cache sesi tidak dapat dibaca:', cacheErr);
      }
    }

    // 2. Lakukan request ke API Tenrai
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), API_TIMEOUT_MS);

    try {
      console.log('[The Vibe Grid] Menghubungi API Tenrai:', TENRAI_API_URL);
      const response = await fetch(TENRAI_API_URL, {
        method: 'GET',
        headers: {
          'Accept': 'application/json'
        },
        signal: controller.signal
      });

      clearTimeout(timeoutId);

      if (!response.ok) {
        if (response.status === 429) {
          throw new Error('API Tenrai mencapai batas kuota request (HTTP 429). Silakan tunggu sejenak atau gunakan data cadangan.');
        }
        throw new Error(`Gagal memuat data dari API Tenrai (HTTP ${response.status}: ${response.statusText}).`);
      }

      const json = await response.json();

      if (!json || !Array.isArray(json.data) || json.data.length === 0) {
        throw new Error('Format data dari API Tenrai tidak valid atau kosong.');
      }

      console.log('[The Vibe Grid] Berhasil memuat data dari Tenrai:', json.data.length, 'judul.');
      state.items = json.data;
      state.usingBackup = false;

      // Simpan di sessionStorage agar tidak perlu request berulang saat refresh tab
      try {
        sessionStorage.setItem('flipplay_vibe_cache', JSON.stringify(json.data));
      } catch (storageErr) {
        console.warn('[The Vibe Grid] Gagal menyimpan ke cache:', storageErr);
      }

    } catch (err) {
      clearTimeout(timeoutId);
      console.error('[The Vibe Grid] Gagal menghubungi API Tenrai:', err);

      if (err.name === 'AbortError') {
        state.error = 'Koneksi ke API Tenrai melebihi batas waktu (timeout). Periksa jaringan internet atau gunakan data cadangan.';
      } else if (err.message) {
        state.error = err.message;
      } else {
        state.error = 'Terjadi kesalahan jaringan saat mengambil data dari API Tenrai.';
      }
    } finally {
      state.isLoading = false;
      applyFilters();
    }
  }

  /**
   * Mengaktifkan dataset cadangan (Curated Fallback)
   * Berguna jika API Tenrai sedang down, rate-limited, atau saat demo offline.
   */
  function loadBackupData() {
    console.log('[The Vibe Grid] Mengaktifkan dataset cadangan terkurasi.');
    state.items = BACKUP_ANIME_DATA;
    state.error = null;
    state.isLoading = false;
    state.usingBackup = true;
    applyFilters();
  }

  // ==========================================
  // 6. PIPELINE FILTER (SEARCH + AURA DISCOVERY)
  // Menggunakan Array Methods: .filter, .some, .map
  // ==========================================
  function applyFilters() {
    const query = state.searchQuery.trim().toLowerCase();
    const aura = state.activeAura;

    // Filter data menggunakan kombinasi pencarian kata kunci dan aturan aura
    state.filteredItems = state.items.filter(item => {
      // 1. Filter Pencarian Real-Time (Judul utama, judul bahasa Inggris, atau sinopsis)
      const titleMain = (item.title || '').toLowerCase();
      const titleEng = (item.title_english || '').toLowerCase();
      const titleJap = (item.title_japanese || '').toLowerCase();
      const synopsis = (item.synopsis || '').toLowerCase();

      const matchesSearch = query === '' || 
        titleMain.includes(query) || 
        titleEng.includes(query) || 
        titleJap.includes(query) || 
        synopsis.includes(query);

      // 2. Filter Aura Discovery
      let matchesAura = true;
      if (aura !== 'all' && AURA_RULES[aura]) {
        matchesAura = AURA_RULES[aura].matches(item);
      }

      return matchesSearch && matchesAura;
    });

    renderUI();
  }

  // ==========================================
  // 7. RENDERING DENGAN TEMPLATE LITERALS
  // ==========================================
  const dom = {
    gridContainer: document.getElementById('vibe-grid-container'),
    loadingState: document.getElementById('loading-state'),
    errorState: document.getElementById('error-state'),
    errorMessage: document.getElementById('error-message'),
    emptyState: document.getElementById('empty-state'),
    resultCount: document.getElementById('result-count'),
    searchInput: document.getElementById('search-input'),
    clearSearchBtn: document.getElementById('clear-search-btn'),
    auraButtons: document.querySelectorAll('[data-aura]'),
    retryBtn: document.getElementById('retry-btn'),
    backupBtn: document.getElementById('backup-btn'),
    resetFiltersBtn: document.getElementById('reset-filters-btn'),
    dataSourceBadge: document.getElementById('data-source-badge'),
    mobileMenuBtn: document.getElementById('mobile-menu-btn'),
    mobileMenu: document.getElementById('mobile-menu'),
    hamburgerIconOpen: document.getElementById('hamburger-icon-open'),
    hamburgerIconClose: document.getElementById('hamburger-icon-close')
  };

  /**
   * Menampilkan atau menyembunyikan status (loading, error, empty, grid)
   */
  function updateUIStates() {
    if (!dom.loadingState || !dom.errorState || !dom.emptyState || !dom.gridContainer) return;

    if (state.isLoading) {
      dom.loadingState.classList.remove('hidden');
      dom.errorState.classList.add('hidden');
      dom.emptyState.classList.add('hidden');
      dom.gridContainer.classList.add('hidden');
    } else if (state.error) {
      dom.loadingState.classList.add('hidden');
      dom.errorState.classList.remove('hidden');
      dom.emptyState.classList.add('hidden');
      dom.gridContainer.classList.add('hidden');
      if (dom.errorMessage) {
        dom.errorMessage.textContent = state.error;
      }
    } else {
      dom.loadingState.classList.add('hidden');
      dom.errorState.classList.add('hidden');
    }
  }

  /**
   * Render kartu HTML tunggal menggunakan Template Literals
   */
  function createCardHTML(item) {
    const title = escapeHTML(item.title || 'Judul Tidak Diketahui');
    const score = item.score ? Number(item.score).toFixed(1) : 'N/A';
    const year = item.year || (item.aired && item.aired.prop && item.aired.prop.from && item.aired.prop.from.year) || 'N/A';
    const episodes = item.episodes ? `${item.episodes} Ep` : (item.type || 'Anime');
    const synopsis = escapeHTML(item.synopsis || 'Sinopsis belum tersedia untuk judul ini.');
    const malUrl = item.url ? escapeHTML(item.url) : `https://myanimelist.net/anime/${item.mal_id}`;

    // Ambil URL poster
    let posterUrl = 'assets/images/anime-cover.png';
    if (item.images) {
      if (item.images.webp && item.images.webp.large_image_url) {
        posterUrl = item.images.webp.large_image_url;
      } else if (item.images.jpg && item.images.jpg.large_image_url) {
        posterUrl = item.images.jpg.large_image_url;
      } else if (item.images.webp && item.images.webp.image_url) {
        posterUrl = item.images.webp.image_url;
      } else if (item.images.jpg && item.images.jpg.image_url) {
        posterUrl = item.images.jpg.image_url;
      }
    }
    posterUrl = escapeHTML(posterUrl);

    // Ambil 2 genre pertama untuk badge
    const primaryGenres = (item.genres || []).slice(0, 2).map(g => escapeHTML(g.name));

    // Deteksi aura yang cocok berdasarkan metadata intrinsik anime
    const auras = getMatchedAuras(item);
    let auraBadgeHTML = '';
    if (auras.length > 0) {
      const firstAura = AURA_RULES[auras[0]];
      const multiAuraTitle = auras.length > 1 
        ? `Aura Klasifikasi: ${firstAura.label} (Cocok multi-aura: ${auras.map(a => AURA_RULES[a].label).join(', ')})`
        : `Aura Klasifikasi: ${firstAura.label}`;

      // Label ringkas pada kartu mobile agar tidak terpotong (misal: "Energy +2", "Melancholy", "Binge +1")
      // Pada layar sm ke atas, label penuh tetap tampil secara responsif
      const shortLabels = {
        'high-energy': '<span class="hidden sm:inline">High </span>Energy',
        'melancholy': 'Melancholy',
        'binge-mode': 'Binge<span class="hidden sm:inline"> Mode</span>'
      };
      const badgeDisplayLabel = shortLabels[auras[0]] || escapeHTML(firstAura.label);

      auraBadgeHTML = `
        <span 
          data-badge="aura"
          class="absolute top-1.5 sm:top-2 left-1.5 sm:left-2 px-1.5 sm:px-2 py-0.5 rounded-md text-[10px] sm:text-[11px] font-bold ${firstAura.badgeColor} shadow backdrop-blur-md inline-flex items-center gap-0.5 sm:gap-1 max-w-[85%] sm:max-w-[80%] truncate"
          title="${escapeHTML(multiAuraTitle)}"
          aria-label="${escapeHTML(multiAuraTitle)}"
        >
          <span class="shrink-0" aria-hidden="true">${firstAura.icon}</span>
          <span class="truncate">${badgeDisplayLabel}</span>
          ${auras.length > 1 ? `<span class="text-[9px] opacity-80 font-semibold ml-0.5 shrink-0" title="${escapeHTML(multiAuraTitle)}">+${auras.length - 1}</span>` : ''}
        </span>
      `;
    }

    return `
      <article class="group bg-slate-900/60 border border-slate-800 hover:border-indigo-500/50 hover:bg-slate-900/90 rounded-xl p-2.5 sm:p-3.5 md:p-4 flex flex-col justify-between transition-all duration-300 shadow-sm hover:shadow-lg hover:shadow-indigo-500/10">
        <div>
          <!-- Poster Container -->
          <div class="relative aspect-[3/4] w-full overflow-hidden rounded-lg bg-slate-950 mb-2 sm:mb-2.5 border border-slate-800/60">
            <img 
              src="${posterUrl}" 
              alt="Poster ${title}" 
              class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300 ease-out motion-reduce:transform-none" 
              loading="lazy"
              onerror="this.onerror=null; this.src='assets/images/anime-cover.png';"
            >
            ${auraBadgeHTML}
            <span data-badge="year" class="absolute bottom-1.5 sm:bottom-2 right-1.5 sm:right-2 px-1.5 py-0.5 rounded text-[9px] sm:text-[10px] font-semibold bg-slate-950/85 text-slate-300 border border-slate-700/60 backdrop-blur-sm">
              ${escapeHTML(year)}
            </span>
          </div>

          <!-- Judul Anime (Line Clamp 2) -->
          <h3 class="text-xs sm:text-sm font-semibold text-white tracking-tight line-clamp-2 min-h-[2rem] sm:min-h-[2.5rem] leading-snug group-hover:text-indigo-300 transition-colors" title="${title}">
            ${title}
          </h3>

          <!-- Sinopsis Singkat -->
          <p class="mt-1 text-[10px] sm:text-xs text-slate-400 leading-relaxed line-clamp-2" title="${synopsis}">
            ${synopsis}
          </p>

          <!-- Genre Tags -->
          <div class="mt-1.5 sm:mt-2 flex flex-wrap gap-1">
            ${primaryGenres.map(genre => `
              <span class="inline-block text-[9px] sm:text-[10px] px-1.5 py-0.5 rounded bg-slate-800/80 text-slate-300 border border-slate-700/50">
                ${genre}
              </span>
            `).join('')}
          </div>
        </div>

        <!-- Card Footer: Rating & Action -->
        <div class="mt-2.5 sm:mt-3 pt-2 sm:pt-2.5 border-t border-slate-800/80 flex items-center justify-between text-[10px] sm:text-xs text-slate-400">
          <div class="flex items-center gap-1 sm:gap-1.5 shrink-0">
            <span class="text-amber-400 text-xs sm:text-sm leading-none" aria-hidden="true">&#9733;</span>
            <span class="font-semibold text-slate-200">${score}</span>
            <span class="text-[9px] sm:text-[11px] text-slate-500">/10</span>
          </div>
          <div class="flex items-center gap-1.5 sm:gap-2 shrink-0">
            <span class="text-[9px] sm:text-[11px] text-slate-500 truncate max-w-[45px] sm:max-w-none">${escapeHTML(episodes)}</span>
            <a 
              href="${malUrl}" 
              target="_blank" 
              rel="noopener noreferrer" 
              class="text-indigo-400 hover:text-indigo-300 font-medium inline-flex items-center gap-0.5 text-[10px] sm:text-[11px] focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-400 rounded"
              title="Buka rincian di MyAnimeList"
            >
              Info <span aria-hidden="true">&rarr;</span>
            </a>
          </div>
        </div>
      </article>
    `;
  }

  /**
   * Merender keseluruhan grid dan memperbarui elemen status
   */
  function renderUI() {
    updateUIStates();

    if (state.isLoading || state.error) return;

    // Perbarui indikator sumber data
    if (dom.dataSourceBadge) {
      if (state.usingBackup) {
        dom.dataSourceBadge.textContent = 'Mode Cadangan (Offline)';
        dom.dataSourceBadge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-500/20 text-amber-300 border border-amber-500/30';
      } else {
        dom.dataSourceBadge.textContent = 'Live API · Tenrai';
        dom.dataSourceBadge.className = 'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-500/20 text-emerald-300 border border-emerald-500/30';
      }
    }

    // Perbarui teks jumlah hasil
    if (dom.resultCount) {
      const total = state.items.length;
      const count = state.filteredItems.length;
      if (state.activeAura !== 'all') {
        const auraObj = AURA_RULES[state.activeAura];
        const auraLabel = auraObj ? `${auraObj.icon} ${auraObj.label}` : state.activeAura;
        dom.resultCount.innerHTML = `Menampilkan <span class="text-white font-semibold">${count}</span> dari ${total} judul &bull; Filter Tampilan: <span class="text-indigo-300 font-semibold">${auraLabel}</span>`;
      } else {
        dom.resultCount.textContent = `Menampilkan ${count} dari ${total} judul (Semua Aura)`;
      }
    }

    // Periksa status kosong (empty state)
    if (state.filteredItems.length === 0) {
      if (dom.gridContainer) dom.gridContainer.classList.add('hidden');
      if (dom.emptyState) dom.emptyState.classList.remove('hidden');
      return;
    }

    // Tampilkan grid dan render kartu menggunakan .map()
    if (dom.emptyState) dom.emptyState.classList.add('hidden');
    if (dom.gridContainer) {
      dom.gridContainer.classList.remove('hidden');
      dom.gridContainer.innerHTML = state.filteredItems.map(createCardHTML).join('');
    }
  }

  // ==========================================
  // 8. EVENT HANDLING (input, click)
  // ==========================================
  function setupEventListeners() {
    // A. Event: 'input' pada Real-time Search
    if (dom.searchInput) {
      dom.searchInput.addEventListener('input', (e) => {
        state.searchQuery = e.target.value;
        if (dom.clearSearchBtn) {
          if (state.searchQuery.length > 0) {
            dom.clearSearchBtn.classList.remove('hidden');
          } else {
            dom.clearSearchBtn.classList.add('hidden');
          }
        }
        applyFilters();
      });
    }

    // B. Event: 'click' pada tombol hapus pencarian
    if (dom.clearSearchBtn && dom.searchInput) {
      dom.clearSearchBtn.addEventListener('click', () => {
        dom.searchInput.value = '';
        state.searchQuery = '';
        dom.clearSearchBtn.classList.add('hidden');
        dom.searchInput.focus();
        applyFilters();
      });
    }

    // C. Event: 'click' pada tombol-tombol Aura Filter
    if (dom.auraButtons) {
      dom.auraButtons.forEach(button => {
        button.addEventListener('click', () => {
          const aura = button.getAttribute('data-aura');
          state.activeAura = aura;

          // Perbarui gaya aktif tombol
          dom.auraButtons.forEach(btn => {
            const isActive = btn.getAttribute('data-aura') === aura;
            if (isActive) {
              btn.classList.add('bg-indigo-600', 'text-white', 'border-indigo-500', 'shadow-md', 'shadow-indigo-600/30');
              btn.classList.remove('bg-slate-900/80', 'text-slate-300', 'border-slate-800');
              btn.setAttribute('aria-pressed', 'true');
            } else {
              btn.classList.remove('bg-indigo-600', 'text-white', 'border-indigo-500', 'shadow-md', 'shadow-indigo-600/30');
              btn.classList.add('bg-slate-900/80', 'text-slate-300', 'border-slate-800');
              btn.setAttribute('aria-pressed', 'false');
            }
          });

          applyFilters();
        });
      });
    }

    // D. Event: 'click' pada tombol Coba Lagi (Retry Fetch)
    if (dom.retryBtn) {
      dom.retryBtn.addEventListener('click', () => {
        console.log('[The Vibe Grid] Mencoba ulang request API...');
        fetchContent(false); // bypass cache untuk mengambil data fresh
      });
    }

    // E. Event: 'click' pada tombol Muat Data Cadangan
    if (dom.backupBtn) {
      dom.backupBtn.addEventListener('click', () => {
        loadBackupData();
      });
    }

    // F. Event: 'click' pada tombol Reset Filter (dari Empty State)
    if (dom.resetFiltersBtn) {
      dom.resetFiltersBtn.addEventListener('click', () => {
        state.searchQuery = '';
        state.activeAura = 'all';
        if (dom.searchInput) dom.searchInput.value = '';
        if (dom.clearSearchBtn) dom.clearSearchBtn.classList.add('hidden');

        // Reset tampilan tombol aura
        if (dom.auraButtons) {
          dom.auraButtons.forEach(btn => {
            const isAll = btn.getAttribute('data-aura') === 'all';
            if (isAll) {
              btn.classList.add('bg-indigo-600', 'text-white', 'border-indigo-500', 'shadow-md', 'shadow-indigo-600/30');
              btn.classList.remove('bg-slate-900/80', 'text-slate-300', 'border-slate-800');
              btn.setAttribute('aria-pressed', 'true');
            } else {
              btn.classList.remove('bg-indigo-600', 'text-white', 'border-indigo-500', 'shadow-md', 'shadow-indigo-600/30');
              btn.classList.add('bg-slate-900/80', 'text-slate-300', 'border-slate-800');
              btn.setAttribute('aria-pressed', 'false');
            }
          });
        }

        applyFilters();
      });
    }

    // G. Event: Mobile Hamburger Navigation Toggle
    if (dom.mobileMenuBtn && dom.mobileMenu) {
      dom.mobileMenuBtn.addEventListener('click', () => {
        const isExpanded = dom.mobileMenuBtn.getAttribute('aria-expanded') === 'true';
        const newState = !isExpanded;
        dom.mobileMenuBtn.setAttribute('aria-expanded', String(newState));

        if (newState) {
          dom.mobileMenu.classList.remove('hidden');
          if (dom.hamburgerIconOpen) dom.hamburgerIconOpen.classList.add('hidden');
          if (dom.hamburgerIconClose) dom.hamburgerIconClose.classList.remove('hidden');
          dom.mobileMenuBtn.setAttribute('aria-label', 'Tutup menu navigasi');
        } else {
          dom.mobileMenu.classList.add('hidden');
          if (dom.hamburgerIconOpen) dom.hamburgerIconOpen.classList.remove('hidden');
          if (dom.hamburgerIconClose) dom.hamburgerIconClose.classList.add('hidden');
          dom.mobileMenuBtn.setAttribute('aria-label', 'Buka menu navigasi');
        }
      });

      // Menutup menu jika salah satu tautan diklik
      dom.mobileMenu.querySelectorAll('a').forEach(link => {
        link.addEventListener('click', () => {
          dom.mobileMenu.classList.add('hidden');
          dom.mobileMenuBtn.setAttribute('aria-expanded', 'false');
          dom.mobileMenuBtn.setAttribute('aria-label', 'Buka menu navigasi');
          if (dom.hamburgerIconOpen) dom.hamburgerIconOpen.classList.remove('hidden');
          if (dom.hamburgerIconClose) dom.hamburgerIconClose.classList.add('hidden');
        });
      });

      // Menutup menu jika menekan tombol Escape
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && dom.mobileMenuBtn.getAttribute('aria-expanded') === 'true') {
          dom.mobileMenu.classList.add('hidden');
          dom.mobileMenuBtn.setAttribute('aria-expanded', 'false');
          dom.mobileMenuBtn.setAttribute('aria-label', 'Buka menu navigasi');
          if (dom.hamburgerIconOpen) dom.hamburgerIconOpen.classList.remove('hidden');
          if (dom.hamburgerIconClose) dom.hamburgerIconClose.classList.add('hidden');
          dom.mobileMenuBtn.focus();
        }
      });
    }
  }

  // ==========================================
  // 9. INITIALIZATION
  // ==========================================
  function init() {
    setupEventListeners();
    fetchContent(true);
  }

  // Jalankan saat DOM siap
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }

})();
