<?php

namespace App\Models;

class ReadingMaterial extends Media
{
    private int $pages;

    public function __construct(string $title, string $genre, int $year, int $pages)
    {
        parent::__construct($title, $genre, $year);
        $this->pages = $pages;
    }

    public function getPages(): int
    {
        return $this->pages;
    }

    public function getInfo(): string
    {
        return "[Bacaan] {$this->title} ({$this->year}) | Genre: {$this->genre} | Halaman: {$this->pages} hlm";
    }
}
