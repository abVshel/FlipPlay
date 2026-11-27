<?php

namespace App\Models;

class Media
{
    protected string $title;
    protected string $genre;
    protected int $year;

    public function __construct(string $title, string $genre, int $year)
    {
        $this->title = $title;
        $this->genre = $genre;
        $this->year = $year;
    }

    public function getTitle(): string
    {
        return $this->title;
    }

    public function getGenre(): string
    {
        return $this->genre;
    }

    public function getYear(): int
    {
        return $this->year;
    }

    public function getInfo(): string
    {
        return "{$this->title} ({$this->year}) | Genre: {$this->genre}";
    }
}
