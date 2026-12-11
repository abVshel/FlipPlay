<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\LoginRequest;
use App\Http\Requests\RegisterRequest;
use App\Http\Resources\UserResource;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Support\Facades\Hash;

class AuthController extends Controller
{
    /**
     * Register a new user account.
     */
    public function register(RegisterRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $user = User::create([
            'name' => $validated['name'],
            'email' => $validated['email'],
            'password' => Hash::make($validated['password']),
            'role' => $request->input('role', 'user'),
        ]);

        return response()->json([
            'message' => 'Registrasi pengguna berhasil',
            'data' => new UserResource($user),
        ], 201);
    }

    /**
     * Authenticate user and issue a JWT token.
     */
    public function login(LoginRequest $request): JsonResponse
    {
        $credentials = $request->only('email', 'password');

        if (! $token = auth('api')->attempt($credentials)) {
            return response()->json([
                'message' => 'Email atau password tidak valid',
            ], 401);
        }

        return response()->json([
            'message' => 'Login berhasil',
            'user' => new UserResource(auth('api')->user()),
            'token' => $token,
            'token_type' => 'bearer',
        ], 200);
    }

    /**
     * Return the currently authenticated user profile with their media collection.
     */
    public function me(): UserResource
    {
        /** @var User $user */
        $user = auth('api')->user();

        return new UserResource($user->load('media'));
    }

    /**
     * Invalidate the current JWT token (logout).
     */
    public function logout(): JsonResponse
    {
        auth('api')->logout();

        return response()->json([
            'message' => 'Berhasil keluar dari sistem',
        ], 200);
    }
}
