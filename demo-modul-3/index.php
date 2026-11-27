<?php

require_once __DIR__ . '/src/Models/Media.php';
require_once __DIR__ . '/src/Models/Video.php';
require_once __DIR__ . '/src/Models/ReadingMaterial.php';
require_once __DIR__ . '/src/Models/User.php';
require_once __DIR__ . '/src/Services/Library.php';

use App\Models\Video;
use App\Models\ReadingMaterial;
use App\Models\User;
use App\Services\Library;

echo "==================================================" . PHP_EOL;
echo "       SIMULASI BACKEND ENGINE - FLIPPLAY         " . PHP_EOL;
echo "==================================================" . PHP_EOL . PHP_EOL;

// 1. Inisialisasi Library
$library = new Library();

// 2. Membuat beberapa objek media yang mewakili kategori FlipPlay
$anime = new Video("Your Name", "Anime - Romance, Supernatural", 2016, 106);
$drama = new Video("Crash Landing on You", "Drama - Romance, Comedy", 2019, 70);
$manga = new ReadingMaterial("One Piece", "Manga - Action, Adventure", 1997, 210);
$lightNovel = new ReadingMaterial("Sword Art Online", "Light Novel - Sci-Fi, Fantasy", 2009, 256);

// 3. Menambahkan media ke dalam Library
$library->addMedia($anime);
$library->addMedia($drama);
$library->addMedia($manga);
$library->addMedia($lightNovel);

// 4. Menampilkan seluruh media yang tersedia di Library
echo "[1] MENAMPILKAN SELURUH MEDIA DI LIBRARY" . PHP_EOL;
$library->listAllMedia();
echo PHP_EOL;

// 5 & 6. Mencari media berdasarkan judul dan menampilkan detail media
echo "[2] MENCARI MEDIA & MENAMPILKAN DETAIL MEDIA" . PHP_EOL;
echo "Mencari judul: \"Your Name\"" . PHP_EOL;
$library->showMediaDetail("Your Name");
echo PHP_EOL;

echo "Mencari judul: \"One Piece\"" . PHP_EOL;
$library->showMediaDetail("One Piece");
echo PHP_EOL;

echo "Mencari judul: \"Naruto\" (Simulasi tidak ditemukan)" . PHP_EOL;
$library->showMediaDetail("Naruto");
echo PHP_EOL;

// 7. Membuat objek User
$user = new User("Alif");

// 8. Menambahkan beberapa media ke koleksi User
$user->addMediaToCollection($anime);
$user->addMediaToCollection($manga);
$user->addMediaToCollection($lightNovel);

// 9. Menampilkan koleksi media milik pengguna
echo "[3] MENAMPILKAN KOLEKSI MEDIA PENGGUNA" . PHP_EOL;
$user->showCollection();
echo PHP_EOL;
echo "==================================================" . PHP_EOL;
