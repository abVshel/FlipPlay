<?php

namespace App\Models;

class User
{
    private string $name;
    private array $collection = [];

    public function __construct(string $name)
    {
        $this->name = $name;
    }

    public function getName(): string
    {
        return $this->name;
    }

    public function addMediaToCollection(Media $media): void
    {
        $this->collection[] = $media;
    }

    public function showCollection(): void
    {
        echo "Koleksi Media Pengguna: {$this->name}" . PHP_EOL;

        if (empty($this->collection)) {
            echo "- Koleksi masih kosong." . PHP_EOL;
            return;
        }

        foreach ($this->collection as $index => $media) {
            $number = $index + 1;
            echo "{$number}. " . $media->getInfo() . PHP_EOL;
        }
    }
}
