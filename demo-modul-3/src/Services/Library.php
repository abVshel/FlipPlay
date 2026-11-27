<?php

namespace App\Services;

use App\Models\Media;

class Library
{
    private array $mediaList = [];

    public function addMedia(Media $media): void
    {
        $this->mediaList[] = $media;
    }

    public function listAllMedia(): void
    {
        echo "Daftar Katalog Media FlipPlay:" . PHP_EOL;

        if (empty($this->mediaList)) {
            echo "- Belum ada media di dalam katalog." . PHP_EOL;
            return;
        }

        foreach ($this->mediaList as $index => $media) {
            $number = $index + 1;
            echo "{$number}. " . $media->getInfo() . PHP_EOL;
        }
    }

    public function findMediaByTitle(string $title): ?Media
    {
        foreach ($this->mediaList as $media) {
            if (strtolower($media->getTitle()) === strtolower($title)) {
                return $media;
            }
        }

        return null;
    }

    public function showMediaDetail(string $title): void
    {
        $media = $this->findMediaByTitle($title);

        if ($media !== null) {
            echo "Media ditemukan:" . PHP_EOL;
            echo "- Judul : " . $media->getTitle() . PHP_EOL;
            echo "- Genre : " . $media->getGenre() . PHP_EOL;
            echo "- Tahun : " . $media->getYear() . PHP_EOL;
            echo "- Info  : " . $media->getInfo() . PHP_EOL;
        } else {
            echo "Media dengan judul \"{$title}\" tidak ditemukan di katalog." . PHP_EOL;
        }
    }
}
