<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\StoreMediaRequest;
use App\Http\Requests\UpdateMediaRequest;
use App\Http\Resources\MediaResource;
use App\Models\Media;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class MediaController extends Controller
{
    /**
     * Display a listing of media catalog (supports ?search=... and ?type=...).
     */
    public function index(Request $request): AnonymousResourceCollection
    {
        $media = Media::query()
            ->with('users')
            ->searchTitle($request->query('search'))
            ->byType($request->query('type'))
            ->latest('id')
            ->paginate(10);

        return MediaResource::collection($media);
    }

    /**
     * Store a newly created media in storage.
     */
    public function store(StoreMediaRequest $request): JsonResponse
    {
        $media = Media::create($request->validated());

        return (new MediaResource($media))
            ->additional(['message' => 'Media berhasil ditambahkan ke katalog FlipPlay'])
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Display the specified media with users who collected it.
     */
    public function show(Media $media): MediaResource
    {
        $media->load('users');

        return new MediaResource($media);
    }

    /**
     * Update the specified media in storage.
     */
    public function update(UpdateMediaRequest $request, Media $media): MediaResource
    {
        $media->update($request->validated());

        return (new MediaResource($media->fresh()))
            ->additional(['message' => 'Data media berhasil diperbarui']);
    }

    /**
     * Remove the specified media from storage.
     */
    public function destroy(Media $media): JsonResponse
    {
        $media->delete();

        return response()->json([
            'message' => 'Media berhasil dihapus dari katalog FlipPlay',
        ], 200);
    }
}
