<?php

namespace App\Models;

class Video extends Media
{
    private int $duration;

    public function __construct(string $title, string $genre, int $year, int $duration)
    {
        parent::__construct($title, $genre, $year);
        $this->duration = $duration;
    }

    public function getDuration(): int
    {
        return $this->duration;
    }

    public function getInfo(): string
    {
        return "[Video] {$this->title} ({$this->year}) | Genre: {$this->genre} | Durasi: {$this->duration} menit";
    }
}
