<?php

namespace Tests\Feature;

use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class FlipPlayApiTest extends TestCase
{
    use RefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();
        $this->seed(DatabaseSeeder::class);
    }

    private function resetJwtState(): void
    {
        $this->app['auth']->forgetGuards();
        $this->app['tymon.jwt']->unsetToken();
    }

    private function createSampleImageUpload(string $filename = 'cover.png'): UploadedFile
    {
        $content = file_get_contents(storage_path('sample-cover.png'));

        return UploadedFile::fake()->createWithContent($filename, $content);
    }

    public function test_happy_path_and_failure_path_endpoints(): void
    {
        Storage::fake('public');

        // Login sebagai creator dan user biasa
        $creatorToken = $this->postJson('/api/auth/login', [
            'email' => 'creator@flipplay.local',
            'password' => 'password123',
        ])->assertStatus(200)->json('token');

        $this->resetJwtState();

        $userToken = $this->postJson('/api/auth/login', [
            'email' => 'budi@flipplay.local',
            'password' => 'password123',
        ])->assertStatus(200)->json('token');

        $this->resetJwtState();

        // 1. GET All Media (200 Public)
        $resAll = $this->getJson('/api/media');
        $resAll->assertStatus(200)
            ->assertJsonStructure(['data', 'links', 'meta']);

        // 2. GET Search Media (?search=Frieren) (200 Public)
        $resSearch = $this->getJson('/api/media?search=Frieren');
        $resSearch->assertStatus(200)
            ->assertJsonCount(1, 'data')
            ->assertJsonPath('data.0.title', "Frieren: Beyond Journey's End");

        // 3. POST Create Media via Creator Studio (201)
        $resCreate = $this->withToken($creatorToken)->post('/api/creator/media', [
            'title' => 'Your Name',
            'type' => 'Anime',
            'genre' => 'Romance, Supernatural, Drama',
            'release_year' => 2016,
            'rating' => 8.8,
            'synopsis' => 'Dua remaja bertukar tubuh secara misterius.',
            'cover_image' => $this->createSampleImageUpload('your-name.png'),
        ], ['Accept' => 'application/json']);
        $resCreate->assertStatus(201)
            ->assertJsonPath('data.title', 'Your Name');
        $createdId = $resCreate->json('data.id');

        // 4. GET Detail Media + Users (200 Public)
        $resDetail = $this->getJson('/api/media/1');
        $resDetail->assertStatus(200)
            ->assertJsonPath('data.id', 1)
            ->assertJsonStructure(['data' => ['id', 'title', 'cover_url', 'collected_by_users']]);

        // 5. PATCH Update Media via Creator Studio (200)
        $resUpdate = $this->withToken($creatorToken)->patchJson('/api/creator/media/1', [
            'rating' => 9.5,
        ]);
        $resUpdate->assertStatus(200)
            ->assertJsonPath('data.rating', 9.5);

        $this->resetJwtState();

        // 6. GET User & Collection (200 Protected)
        $resUser = $this->withToken($userToken)->getJson('/api/users/1');
        $resUser->assertStatus(200)
            ->assertJsonPath('data.name', 'Budi Santoso')
            ->assertJsonStructure(['data' => ['id', 'name', 'email', 'role', 'collection']]);

        // 7. POST Add Media to User Collection (201 Protected)
        $resAddCol = $this->withToken($userToken)->postJson('/api/users/1/collection', [
            'media_id' => 2,
        ]);
        $resAddCol->assertStatus(201)
            ->assertJsonPath('message', 'Media berhasil ditambahkan ke koleksi pengguna');

        // 8. FAILURE: POST Add Same Media Twice to Same User Collection (409)
        $resDuplicateCol = $this->withToken($userToken)->postJson('/api/users/1/collection', [
            'media_id' => 2,
        ]);
        $resDuplicateCol->assertStatus(409)
            ->assertJsonPath('message', 'Media sudah ada di dalam koleksi pengguna');

        // 9. DELETE Remove Media from User Collection (200 Protected)
        $resRemoveCol = $this->withToken($userToken)->deleteJson('/api/users/1/collection/2');
        $resRemoveCol->assertStatus(200)
            ->assertJsonPath('message', 'Media berhasil dihapus dari koleksi pengguna');

        $this->resetJwtState();

        // 10. DELETE Media via Creator Studio (200)
        $resDeleteMedia = $this->withToken($creatorToken)->deleteJson("/api/creator/media/{$createdId}");
        $resDeleteMedia->assertStatus(200)
            ->assertJsonPath('message', 'Media berhasil dihapus melalui Creator Studio');

        // 11. FAILURE: POST Media with Empty Title (422)
        $resEmptyTitle = $this->withToken($creatorToken)->postJson('/api/creator/media', [
            'title' => '',
            'type' => 'Anime',
            'genre' => 'Action',
            'release_year' => 2024,
        ]);
        $resEmptyTitle->assertStatus(422)
            ->assertJsonValidationErrors(['title']);

        // 12. FAILURE: POST Media with Duplicate Title (422)
        $resDupTitle = $this->withToken($creatorToken)->postJson('/api/creator/media', [
            'title' => "Frieren: Beyond Journey's End",
            'type' => 'Anime',
            'genre' => 'Adventure, Fantasy',
            'release_year' => 2023,
        ]);
        $resDupTitle->assertStatus(422)
            ->assertJsonValidationErrors(['title']);

        // 13. FAILURE: GET Media Non-Existent ID (404)
        $resNotFound = $this->getJson('/api/media/999');
        $resNotFound->assertStatus(404);
    }
}
