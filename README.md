# FlipPlay — Platform Streaming & Digital Reading

**FlipPlay** adalah aplikasi web hiburan digital yang menggabungkan pengalaman *video streaming* (Anime & Drama) dan *digital reading* (Manga & Light Novel), lengkap dengan integrasi backend REST API berbasis Laravel, autentikasi JWT, otorisasi berbasis *role*, *Creator Studio* CRUD, serta unggah sampul ke *public storage*.

---

## Teknologi yang Digunakan

- **Frontend:** HTML5, Tailwind CSS v4 (`@tailwindcss/cli`), Vanilla JavaScript (ES6+), Fetch API (`apiFetch`), Google Fonts (`Poppins`).
- **Backend API:** PHP 8.x, Laravel (`flipplay-api/`), Eloquent ORM, Form Request Validation, API Resources, `tymon/jwt-auth` (JWT Authentication), Laravel CORS & Public Storage.
- **Database:** MySQL / MariaDB (`flipplay_db`).
- **Prototype PHP OOP (Modul 3):** PHP 8 CLI OOP murni (`demo-modul-3/`).

---

## Struktur Folder Proyek

```text
FlipPlay/
├── assets/
│   └── images/                  # Aset gambar poster lokal FlipPlay
├── demo-modul-3/                # Prototype CLI PHP OOP (Modul 3)
├── flipplay-api/                # Backend REST API Laravel (Modul 4 & 5)
│   ├── app/
│   ├── config/
│   ├── database/
│   ├── routes/api.php
│   ├── .env.example
│   └── FlipPlay_Modul5.postman_collection.json
├── src/
│   ├── js/
│   │   ├── config.js            # Konfigurasi terpusat API_BASE_URL
│   │   ├── api.js               # Wrapper apiFetch, JWT helper, XSS escape, & navigasi dinamis
│   │   ├── auth.js              # Controller login.html & register.html
│   │   ├── home.js              # Controller katalog API & koleksi user di index.html
│   │   └── creator.js           # Route guard & CRUD Creator Studio (creator-studio.html)
│   ├── main.css                 # Entry Tailwind CSS v4
│   ├── output.css               # Hasil kompilasi CSS Tailwind
│   └── vibe-grid.js             # Controller halaman The Vibe Grid
├── index.html                   # Halaman utama & katalog live API
├── login.html                   # Halaman login JWT
├── register.html                # Halaman registrasi akun (user / creator)
├── creator-studio.html          # Halaman Creator Studio CRUD + Upload Cover
├── vibe-grid.html               # Halaman discovery The Vibe Grid
├── API.md                       # Dokumentasi lengkap seluruh endpoint REST API
├── package.json                 # Script build Tailwind CSS
└── README.md                    # Panduan proyek FlipPlay
```

---

## Langkah Instalasi & Menjalankan Backend (`flipplay-api/`)

Pastikan **PHP >= 8.3**, **Composer**, dan layanan **MySQL** (Laragon/XAMPP) sudah aktif.

1. Masuk ke direktori backend dan instal dependensi:
   ```powershell
   cd flipplay-api
   composer install
   ```
2. Salin file environment dan buat database `flipplay_db` di MySQL:
   ```powershell
   copy .env.example .env
   ```
   Sesuaikan konfigurasi database di `.env` bila perlu (`DB_DATABASE=flipplay_db`, `DB_USERNAME=root`, `DB_PASSWORD=`).
3. Generate *application key* dan *JWT secret*:
   ```powershell
   php artisan key:generate
   php artisan jwt:secret
   ```
4. Jalankan migrasi & seeder database serta buat *symbolic link* storage publik:
   ```powershell
   php artisan migrate:fresh --seed
   php artisan storage:link
   ```
5. Jalankan server API lokal:
   ```powershell
   php artisan serve
   ```
   Backend API akan aktif di `http://127.0.0.1:8000`.

---

## Cara Menjalankan Frontend

1. (Opsional jika memodifikasi class Tailwind) Kompilasi ulang CSS dari root proyek:
   ```powershell
   npm install
   npm run build
   ```
2. Sesuaikan URL backend jika berbeda melalui `src/js/config.js` (default: `http://127.0.0.1:8000/api`).
3. Jalankan server statis pada root direktori `FlipPlay/` menggunakan salah satu cara berikut:
   - **VS Code Live Server** (buka `index.html`, lalu klik *Go Live* di port `5500`), atau
   - **Node (`serve`):**
     ```powershell
     npx serve . -l 5500
     ```
   - **Python:**
     ```powershell
     python -m http.server 5500
     ```
4. Buka browser dan akses `http://127.0.0.1:5500/index.html` (atau `http://localhost:5500/index.html`).

---

## Akun Demo (Hasil Seeder)

| Role | Nama | Email | Password | Akses |
| :--- | :--- | :--- | :--- | :--- |
| `creator` | Creator Studio FlipPlay | `creator@flipplay.local` | `password123` | Katalog, Koleksi Pribadi, & **Creator Studio** (`/creator/media`) |
| `user` | Budi Santoso | `budi@flipplay.local` | `password123` | Katalog & Koleksi Pribadi (ditolak di Creator Studio / `403`) |
| `user` | Siti Aminah | `siti@flipplay.local` | `password123` | Katalog & Koleksi Pribadi |

---

## Dokumentasi & Koleksi Pengujian

- **Dokumentasi Endpoint API:** [API.md](API.md)
- **Koleksi Postman Siap Impor (Modul 5):** [flipplay-api/FlipPlay_Modul5.postman_collection.json](flipplay-api/FlipPlay_Modul5.postman_collection.json)
