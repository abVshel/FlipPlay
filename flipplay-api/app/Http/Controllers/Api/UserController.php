<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\CollectionRequest;
use App\Http\Resources\UserResource;
use App\Models\Media;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Resources\Json\AnonymousResourceCollection;

class UserController extends Controller
{
    /**
     * Display a listing of users along with their collection counts.
     */
    public function index(): AnonymousResourceCollection
    {
        $users = User::withCount('media')->get();

        return UserResource::collection($users);
    }

    /**
     * Display the specified user profile and their media collection.
     */
    public function show(User $user): UserResource
    {
        $user->load('media');

        return new UserResource($user);
    }

    /**
     * Add a media item to the user's personal collection (Many-to-Many attach).
     */
    public function addToCollection(CollectionRequest $request, User $user): JsonResponse
    {
        $mediaId = $request->validated('media_id');

        if ($user->media()->where('media_id', $mediaId)->exists()) {
            return response()->json([
                'message' => 'Media sudah ada di dalam koleksi pengguna',
            ], 409);
        }

        $user->media()->attach($mediaId);

        return response()->json([
            'message' => 'Media berhasil ditambahkan ke koleksi pengguna',
            'data' => new UserResource($user->load('media')),
        ], 201);
    }

    /**
     * Remove a media item from the user's personal collection (Many-to-Many detach).
     */
    public function removeFromCollection(User $user, Media $media): JsonResponse
    {
        if (! $user->media()->where('media_id', $media->id)->exists()) {
            return response()->json([
                'message' => 'Media tidak ditemukan di dalam koleksi pengguna',
            ], 404);
        }

        $user->media()->detach($media->id);

        return response()->json([
            'message' => 'Media berhasil dihapus dari koleksi pengguna',
        ], 200);
    }
}
