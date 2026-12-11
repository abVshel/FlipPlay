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
use Illuminate\Support\Facades\Storage;

class CreatorStudioController extends Controller
{
    /**
     * Display all media managed in Creator Studio (supports ?search=... and ?type=...).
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
     * Store a newly created media item with optional cover image upload.
     */
    public function store(StoreMediaRequest $request): JsonResponse
    {
        $data = $request->validated();

        if ($request->hasFile('cover_image')) {
            $data['cover_image'] = $request->file('cover_image')->store('covers', 'public');
        } else {
            unset($data['cover_image']);
        }

        $media = Media::create($data);

        return (new MediaResource($media))
            ->additional(['message' => 'Media berhasil ditambahkan melalui Creator Studio'])
            ->response()
            ->setStatusCode(201);
    }

    /**
     * Display the specified media detail for Creator Studio.
     */
    public function show(Media $media): MediaResource
    {
        $media->load('users');

        return new MediaResource($media);
    }

    /**
     * Update an existing media item and replace its cover image if a new file is uploaded.
     */
    public function update(UpdateMediaRequest $request, Media $media): MediaResource
    {
        $data = $request->validated();

        if ($request->hasFile('cover_image')) {
            $this->deleteStoredCoverIfExists($media->cover_image);
            $data['cover_image'] = $request->file('cover_image')->store('covers', 'public');
        } else {
            unset($data['cover_image']);
        }

        $media->update($data);

        return (new MediaResource($media->fresh()))
            ->additional(['message' => 'Media berhasil diperbarui melalui Creator Studio']);
    }

    /**
     * Delete the specified media item and remove its uploaded cover from public storage.
     */
    public function destroy(Media $media): JsonResponse
    {
        $this->deleteStoredCoverIfExists($media->cover_image);
        $media->delete();

        return response()->json([
            'message' => 'Media berhasil dihapus melalui Creator Studio',
        ], 200);
    }

    /**
     * Delete an uploaded cover file from public disk while ignoring static asset paths.
     */
    private function deleteStoredCoverIfExists(?string $coverImage): void
    {
        if (
            $coverImage
            && ! str_starts_with($coverImage, 'assets/')
            && ! str_starts_with($coverImage, 'http')
            && Storage::disk('public')->exists($coverImage)
        ) {
            Storage::disk('public')->delete($coverImage);
        }
    }
}
