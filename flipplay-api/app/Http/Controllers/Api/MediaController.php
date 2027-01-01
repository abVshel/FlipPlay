<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Resources\MediaResource;
use App\Models\Media;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class MediaController extends Controller
{
    /**
     * Display a public listing of media catalog (supports ?search=... and ?type=...).
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $search = $request->query('search') ?? $request->query('q');
        $perPage = (int) $request->query('per_page', 12);
        $perPage = max(1, min($perPage, 50));

        $media = Media::query()
            ->with('users')
            ->searchTitle($search)
            ->byType($request->query('type'))
            ->latest('id')
            ->paginate($perPage);

        return MediaResource::collection($media);
    }

    /**
     * Display the specified public media detail with users who collected it.
     */
    public function show(Media $media): MediaResource
    {
        $media->load('users');

        return new MediaResource($media);
    }
}
