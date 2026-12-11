<?php

namespace App\Http\Resources;

use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\JsonResource;

class MediaResource extends JsonResource
{
    /**
     * Transform the resource into an array.
     *
     * @return array<string, mixed>
     */
    public function toArray(Request $request): array
    {
        return [
            'id' => $this->id,
            'title' => $this->title,
            'type' => $this->type,
            'genre' => $this->genre,
            'release_year' => (int) $this->release_year,
            'rating' => (float) $this->rating,
            'synopsis' => $this->synopsis,
            'cover_image' => $this->cover_image,
            'cover_url' => $this->cover_image
                ? (str_starts_with($this->cover_image, 'http') || str_starts_with($this->cover_image, 'assets/')
                    ? url($this->cover_image)
                    : asset('storage/' . $this->cover_image))
                : null,
            'collected_by_users' => UserResource::collection($this->whenLoaded('users')),
            'created_at' => $this->created_at?->toISOString(),
            'updated_at' => $this->updated_at?->toISOString(),
        ];
    }
}
