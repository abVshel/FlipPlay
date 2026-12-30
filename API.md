# FlipPlay REST API Documentation

Base URL lokal default: `http://127.0.0.1:8000/api`  
Koleksi Postman siap impor tersedia di [flipplay-api/FlipPlay_Modul5.postman_collection.json](flipplay-api/FlipPlay_Modul5.postman_collection.json).

> Seluruh endpoint terproteksi memerlukan header `Authorization: Bearer <JWT_TOKEN>` dan `Accept: application/json`.

---

## Daftar Endpoint (`php artisan route:list --path=api`)

| Method | Endpoint | Auth | Role | Deskripsi |
| :--- | :--- | :--- | :--- | :--- |
| `POST` | `/api/auth/register` | Publik | Semua | Mendaftarkan akun pengguna baru (`name`, `email`, `password`, opsional `role`: `user`/`creator`). |
| `POST` | `/api/auth/login` | Publik | Semua | Autentikasi email & password untuk mendapatkan token JWT serta profil pengguna. |
| `GET` / `HEAD` | `/api/auth/me` | Wajib (JWT) | `user`, `creator` | Mengambil profil pengguna yang sedang login beserta daftar koleksi medianya. |
| `POST` | `/api/auth/logout` | Wajib (JWT) | `user`, `creator` | Menginvalidasi (blacklist) token JWT yang sedang digunakan. |
| `GET` / `HEAD` | `/api/media` | Publik | Semua | Menampilkan katalog media publik dengan paginasi serta filter opsional `?search=` dan `?type=`. |
| `GET` / `HEAD` | `/api/media/{media}` | Publik | Semua | Menampilkan detail satu media publik beserta daftar pengguna yang mengoleksinya. |
| `GET` / `HEAD` | `/api/users` | Wajib (JWT) | `user`, `creator` | Menampilkan daftar seluruh pengguna beserta jumlah item dalam koleksi masing-masing. |
| `GET` / `HEAD` | `/api/users/{user}` | Wajib (JWT) | `user`, `creator` | Menampilkan detail profil pengguna dan daftar koleksi media pribadinya. |
| `POST` | `/api/users/{user}/collection` | Wajib (JWT) | `user`, `creator` | Menambahkan media (`media_id`) ke koleksi pribadi pengguna (Many-to-Many `attach`). |
| `DELETE` | `/api/users/{user}/collection/{media}` | Wajib (JWT) | `user`, `creator` | Menghapus media tertentu dari koleksi pribadi pengguna (Many-to-Many `detach`). |
| `GET` / `HEAD` | `/api/creator/media` | Wajib (JWT) | `creator` | Menampilkan daftar media di Creator Studio dengan paginasi, `?search=`, dan `?type=`. |
| `POST` | `/api/creator/media` | Wajib (JWT) | `creator` | Menambahkan media baru melalui Creator Studio (`multipart/form-data` untuk unggah `cover_image`). |
| `GET` / `HEAD` | `/api/creator/media/{media}` | Wajib (JWT) | `creator` | Menampilkan detail media tertentu di dalam Creator Studio. |
| `PUT` / `PATCH` | `/api/creator/media/{media}` | Wajib (JWT) | `creator` | Memperbarui data media melalui Creator Studio (JSON atau form-urlencoded). |
| `POST` | `/api/creator/media/{media}` | Wajib (JWT) | `creator` | Alias `POST` (mendukung `_method=PATCH` maupun langsung) untuk pembaruan data beserta unggah file `cover_image` via `multipart/form-data`. |
| `DELETE` | `/api/creator/media/{media}` | Wajib (JWT) | `creator` | Menghapus media dari katalog serta menghapus file `cover_image` yang tersimpan di `public` storage. |

---

## Ringkasan Kode Status HTTP

- `200 OK`: Permintaan berhasil (`GET`, `PATCH`/`POST` update, `DELETE`, `login`, `logout`).
- `201 Created`: Resource atau relasi koleksi berhasil dibuat (`register`, `creator/media` store, `collection` attach).
- `401 Unauthorized`: Token JWT tidak dikirim, tidak valid, kedaluwarsa, atau sudah di-logout.
- `403 Forbidden`: Pengguna terautentikasi namun tidak memiliki role `creator` saat mengakses `/api/creator/*`.
- `404 Not Found`: ID media/user atau item koleksi tidak ditemukan.
- `409 Conflict`: Media sudah terdaftar di dalam koleksi pengguna.
- `422 Unprocessable Content`: Kegagalan validasi input Form Request (misal judul kosong, duplikat, atau file bukan gambar / > 2MB).
