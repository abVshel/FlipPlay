<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;

class Media extends Model
{
    use HasFactory;

    protected $table = 'media';

    protected $fillable = [
        'title',
        'type',
        'genre',
        'release_year',
        'rating',
        'synopsis',
        'cover_image',
    ];

    protected $casts = [
        'release_year' => 'integer',
        'rating' => 'float',
    ];

    /**
     * Users who have added this media to their personal collection.
     */
    public function users(): BelongsToMany
    {
        return $this->belongsToMany(User::class)->withTimestamps();
    }

    /**
     * Scope a query to filter media by title keyword (case-insensitive).
     */
    public function scopeSearchTitle(Builder $query, ?string $keyword): Builder
    {
        if ($keyword !== null && trim($keyword) !== '') {
            $normalized = mb_strtolower(trim($keyword), 'UTF-8');

            return $query->whereRaw('LOWER(title) LIKE ?', ['%' . $normalized . '%']);
        }

        return $query;
    }

    /**
     * Scope a query to filter media by type (Anime, Drama, Manga, Light Novel).
     */
    public function scopeByType(Builder $query, ?string $type): Builder
    {
        if ($type !== null && trim($type) !== '') {
            return $query->where('type', trim($type));
        }

        return $query;
    }
}
