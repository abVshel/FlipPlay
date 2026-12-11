<?php

use App\Http\Controllers\Api\AuthController;
use App\Http\Controllers\Api\CreatorStudioController;
use App\Http\Controllers\Api\MediaController;
use App\Http\Controllers\Api\UserController;
use Illuminate\Support\Facades\Route;

/*
|--------------------------------------------------------------------------
| Public Routes (Tanpa Login)
|--------------------------------------------------------------------------
*/
Route::post('/auth/register', [AuthController::class, 'register'])->name('auth.register');
Route::post('/auth/login', [AuthController::class, 'login'])->name('auth.login');

Route::get('/media', [MediaController::class, 'index'])->name('media.index');
Route::get('/media/{media}', [MediaController::class, 'show'])->name('media.show');

/*
|--------------------------------------------------------------------------
| Protected Routes (Wajib Login — Semua Role)
|--------------------------------------------------------------------------
*/
Route::middleware('auth:api')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me'])->name('auth.me');
    Route::post('/auth/logout', [AuthController::class, 'logout'])->name('auth.logout');

    Route::get('/users', [UserController::class, 'index'])->name('users.index');
    Route::get('/users/{user}', [UserController::class, 'show'])->name('users.show');
    Route::post('/users/{user}/collection', [UserController::class, 'addToCollection'])->name('users.collection.add');
    Route::delete('/users/{user}/collection/{media}', [UserController::class, 'removeFromCollection'])->name('users.collection.remove');
});

/*
|--------------------------------------------------------------------------
| Protected Creator Studio Routes (Khusus Role Creator)
|--------------------------------------------------------------------------
*/
Route::middleware(['auth:api', 'role:creator'])->group(function () {
    Route::apiResource('creator/media', CreatorStudioController::class)
        ->parameters(['media' => 'media'])
        ->names('creator.media');

    // Alias POST untuk mendukung update file form-data di Postman tanpa kendala PATCH multipart
    Route::post('/creator/media/{media}', [CreatorStudioController::class, 'update'])
        ->name('creator.media.update.post');
});
