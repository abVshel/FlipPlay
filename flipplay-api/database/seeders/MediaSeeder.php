<?php

namespace Database\Seeders;

use App\Models\Media;
use Illuminate\Database\Seeder;

class MediaSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $catalog = [
            [
                'title' => "Frieren: Beyond Journey's End",
                'type' => 'Anime',
                'genre' => 'Adventure, Fantasy, Drama',
                'release_year' => 2023,
                'rating' => 9.3,
                'synopsis' => 'Penyihir elf bernama Frieren memulai perjalanan baru untuk memahami arti kehidupan dan ikatan manusia setelah kelompok pahlawannya mengalahkan Raja Iblis.',
                'cover_image' => 'assets/images/anime-cover.png',
            ],
            [
                'title' => 'A Silent Voice',
                'type' => 'Anime',
                'genre' => 'Drama, Romance',
                'release_year' => 2016,
                'rating' => 8.9,
                'synopsis' => 'Perjalanan penebusan dosa seorang remaja bernama Shouya Ishida yang berusaha memperbaiki hubungan dengan gadis tunarungu bernama Shouko Nishimiya.',
                'cover_image' => 'assets/images/anime-silent-voice.jpg',
            ],
            [
                'title' => 'Goblin',
                'type' => 'Drama',
                'genre' => 'Fantasy, Romance, Melodrama',
                'release_year' => 2016,
                'rating' => 8.8,
                'synopsis' => 'Jenderal abadi terkutuk mencari pengantin manusia yang ditakdirkan untuk mencabut pedang kutukan dari dadanya.',
                'cover_image' => 'assets/images/drama-goblin.jpg',
            ],
            [
                'title' => 'The Glory',
                'type' => 'Drama',
                'genre' => 'Thriller, Drama, Mystery',
                'release_year' => 2022,
                'rating' => 8.9,
                'synopsis' => 'Seorang wanita mendedikasikan hidupnya merancang rencana balas dendam matang terhadap para perundung masa SMA-nya.',
                'cover_image' => 'assets/images/drama-the-glory.jpg',
            ],
            [
                'title' => 'Attack on Titan',
                'type' => 'Manga',
                'genre' => 'Action, Dark Fantasy, Post-Apocalyptic',
                'release_year' => 2009,
                'rating' => 8.5,
                'synopsis' => 'Sisa peradaban manusia bertahan hidup di balik dinding raksasa dari serbuan makhluk pemangsa berwujud Titan.',
                'cover_image' => 'assets/images/manga-aot.jpg',
            ],
            [
                'title' => 'Fullmetal Alchemist',
                'type' => 'Manga',
                'genre' => 'Action, Adventure, Fantasy',
                'release_year' => 2001,
                'rating' => 9.0,
                'synopsis' => 'Dua bersaudara ahli alkimia berkelana mencari Batu Bertuah demi memulihkan raga mereka pasca-ritual transmutasi terlarang.',
                'cover_image' => 'assets/images/manga-fma.jpg',
            ],
            [
                'title' => 'KonoSuba',
                'type' => 'Light Novel',
                'genre' => 'Adventure, Comedy, Isekai',
                'release_year' => 2013,
                'rating' => 8.4,
                'synopsis' => 'Pemuda reinkarnasi membentuk kelompok petualang komedi penuh kesialan bersama dewi air yang eksentrik di dunia fantasi.',
                'cover_image' => 'assets/images/ln-konosuba.jpg',
            ],
            [
                'title' => 'Spice and Wolf',
                'type' => 'Light Novel',
                'genre' => 'Adventure, Fantasy, Romance',
                'release_year' => 2006,
                'rating' => 8.8,
                'synopsis' => 'Pedagang keliling Kraft Lawrence dan dewi serigala penjelmaan panen Holo mengadakan perjalanan dagang penuh intrik ekonomi.',
                'cover_image' => 'assets/images/ln-spice-and-wolf.jpg',
            ],
            [
                'title' => 'One Piece',
                'type' => 'Manga',
                'genre' => 'Action, Adventure, Fantasy',
                'release_year' => 1999,
                'rating' => 9.2,
                'synopsis' => 'Monkey D. Luffy bersama kru Bajak Laut Topi Jerami mengarungi Grand Line demi menemukan harta karun legendaris One Piece.',
                'cover_image' => 'assets/images/manga-cover.jpg',
            ],
            [
                'title' => 'Crash Landing on You',
                'type' => 'Drama',
                'genre' => 'Romance, Drama, Comedy',
                'release_year' => 2019,
                'rating' => 9.0,
                'synopsis' => 'Pewaris konglomerat Korea Selatan mendarat darurat di Korea Utara dan dilindungi oleh perwira militer berdedikasi.',
                'cover_image' => 'assets/images/drama-poster.png',
            ],
            [
                'title' => 'Spirited Away',
                'type' => 'Anime',
                'genre' => 'Fantasy, Adventure',
                'release_year' => 2001,
                'rating' => 8.8,
                'synopsis' => 'Petualangan Chihiro di pemandian roh mistis demi menyelamatkan kedua orang tuanya yang berubah menjadi babi.',
                'cover_image' => 'assets/images/anime-spirited-away.png',
            ],
            [
                'title' => 'Vincenzo',
                'type' => 'Drama',
                'genre' => 'Action, Thriller, Drama',
                'release_year' => 2021,
                'rating' => 8.9,
                'synopsis' => 'Pengacara mafia berdarah Korea-Italia menggunakan taktik kriminal untuk menumbangkan konglomerat korup.',
                'cover_image' => 'assets/images/drama-vincenzo.jpg',
            ],
        ];

        foreach ($catalog as $item) {
            Media::create($item);
        }
    }
}
