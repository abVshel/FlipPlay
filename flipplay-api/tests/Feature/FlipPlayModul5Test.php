<?php

namespace Tests\Feature;

use Database\Seeders\DatabaseSeeder;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class FlipPlayModul5Test extends TestCase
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

    private function createSampleImageUpload(string $filename = 'cover.png', int $extraPaddingBytes = 0): UploadedFile
    {
        $content = file_get_contents(storage_path('sample-cover.png'));

        if ($extraPaddingBytes > 0) {
            $content .= str_repeat("\0", $extraPaddingBytes);
        }

        return UploadedFile::fake()->createWithContent($filename, $content);
    }

    public function test_jwt_auth_register_login_me_and_logout_lifecycle(): void
    {
        // 1. Register user baru (default role: user)
        $registerResponse = $this->postJson('/api/auth/register', [
            'name' => 'Rina Oktaviani',
            'email' => 'rina@flipplay.local',
            'password' => 'password123',
        ]);
        $registerResponse->assertStatus(201)
            ->assertJsonPath('message', 'Registrasi pengguna berhasil')
            ->assertJsonPath('data.email', 'rina@flipplay.local')
            ->assertJsonPath('data.role', 'user');

        // 2. Login gagal dengan password salah (401)
        $this->postJson('/api/auth/login', [
            'email' => 'rina@flipplay.local',
            'password' => 'salah-banget',
        ])->assertStatus(401)
            ->assertJsonPath('message', 'Email atau password tidak valid');

        // 3. Login berhasil dengan user yang baru diregistrasi (200)
        $loginResponse = $this->postJson('/api/auth/login', [
            'email' => 'rina@flipplay.local',
            'password' => 'password123',
        ]);
        $loginResponse->assertStatus(200)
            ->assertJsonPath('message', 'Login berhasil')
            ->assertJsonPath('user.role', 'user')
            ->assertJsonStructure(['message', 'user', 'token', 'token_type']);

        $token = $loginResponse->json('token');
        $this->assertNotEmpty($token);

        // Reset guard & token cache in-process agar simulasi HTTP request berikutnya akurat
        $this->resetJwtState();

        // 4. Akses /api/auth/me tanpa token -> 401
        $this->getJson('/api/auth/me')
            ->assertStatus(401)
            ->assertJsonPath('message', 'Unauthenticated. Token diperlukan untuk mengakses endpoint ini');

        // 5. Akses /api/auth/me dengan token valid -> 200
        $this->withToken($token)
            ->getJson('/api/auth/me')
            ->assertStatus(200)
            ->assertJsonPath('data.email', 'rina@flipplay.local')
            ->assertJsonPath('data.role', 'user');

        // 6. Logout menginvalidasi token -> 200
        $this->withToken($token)
            ->postJson('/api/auth/logout')
            ->assertStatus(200)
            ->assertJsonPath('message', 'Berhasil keluar dari sistem');

        // 7. Token yang sudah logout tidak bisa dipakai lagi -> 401
        $this->resetJwtState();
        $this->withToken($token)
            ->getJson('/api/auth/me')
            ->assertStatus(401);
    }

    public function test_role_based_authorization_middleware_401_and_403(): void
    {
        // Tanpa token akses Creator Studio -> 401
        $this->postJson('/api/creator/media', [
            'title' => 'Unauthorized Media',
            'type' => 'Anime',
            'genre' => 'Action',
            'release_year' => 2025,
        ])->assertStatus(401);

        // Tanpa token akses protected user route -> 401
        $this->getJson('/api/users')->assertStatus(401);

        // Login sebagai user biasa (budi@flipplay.local)
        $userToken = $this->postJson('/api/auth/login', [
            'email' => 'budi@flipplay.local',
            'password' => 'password123',
        ])->assertStatus(200)
            ->assertJsonPath('user.role', 'user')
            ->json('token');

        $this->resetJwtState();

        // User biasa mencoba akses Creator Studio -> 403 Forbidden
        $this->withToken($userToken)
            ->postJson('/api/creator/media', [
                'title' => 'Forbidden Media',
                'type' => 'Anime',
                'genre' => 'Action',
                'release_year' => 2025,
            ])->assertStatus(403)
            ->assertJsonPath('message', 'Akses ditolak: fitur ini hanya dapat diakses oleh role creator');

        $this->withToken($userToken)
            ->getJson('/api/creator/media')
            ->assertStatus(403);
    }

    public function test_creator_studio_crud_with_file_upload_and_public_url(): void
    {
        Storage::fake('public');

        // Login sebagai creator
        $creatorToken = $this->postJson('/api/auth/login', [
            'email' => 'creator@flipplay.local',
            'password' => 'password123',
        ])->assertStatus(200)
            ->assertJsonPath('user.role', 'creator')
            ->json('token');

        $this->resetJwtState();

        // 1. Public catalog tetap dapat diakses tanpa token dan menghasilkan cover_url aset
        $this->getJson('/api/media/1')
            ->assertStatus(200)
            ->assertJsonPath('data.cover_image', 'assets/images/anime-cover.png')
            ->assertJsonPath('data.cover_url', url('assets/images/anime-cover.png'));

        // 2. Creator upload media baru + cover image (201)
        $initialFile = $this->createSampleImageUpload('suzume-cover.png');
        $createResponse = $this->withToken($creatorToken)->post('/api/creator/media', [
            'title' => 'Suzume no Tojimari',
            'type' => 'Anime',
            'genre' => 'Adventure, Fantasy',
            'release_year' => 2022,
            'rating' => 8.3,
            'synopsis' => 'Gadis SMA berkelana menutup pintu misterius penyebab gempa bumi.',
            'cover_image' => $initialFile,
        ], ['Accept' => 'application/json']);

        $createResponse->assertStatus(201)
            ->assertJsonPath('data.title', 'Suzume no Tojimari');

        $mediaId = $createResponse->json('data.id');
        $storedPath = $createResponse->json('data.cover_image');
        $coverUrl = $createResponse->json('data.cover_url');

        $this->assertStringStartsWith('covers/', $storedPath);
        $this->assertSame(asset('storage/' . $storedPath), $coverUrl);
        Storage::disk('public')->assertExists($storedPath);

        // 3. Creator update media dengan method spoofing POST + _method=PATCH dan file baru (200)
        $replacementFile = $this->createSampleImageUpload('suzume-new.png');
        $updateResponse = $this->withToken($creatorToken)->post("/api/creator/media/{$mediaId}", [
            '_method' => 'PATCH',
            'rating' => 8.9,
            'cover_image' => $replacementFile,
        ], ['Accept' => 'application/json']);

        $updateResponse->assertStatus(200)
            ->assertJsonPath('data.rating', 8.9);

        $newStoredPath = $updateResponse->json('data.cover_image');
        $this->assertNotSame($storedPath, $newStoredPath);
        Storage::disk('public')->assertMissing($storedPath);
        Storage::disk('public')->assertExists($newStoredPath);

        // 4. Creator update media langsung via POST (alias form-data tanpa _method) -> 200
        $this->withToken($creatorToken)->post("/api/creator/media/{$mediaId}", [
            'rating' => 9.1,
        ], ['Accept' => 'application/json'])
            ->assertStatus(200)
            ->assertJsonPath('data.rating', 9.1)
            ->assertJsonPath('data.cover_image', $newStoredPath);

        // 5. Creator hapus media -> file di storage ikut terhapus (200)
        $this->withToken($creatorToken)
            ->deleteJson("/api/creator/media/{$mediaId}")
            ->assertStatus(200)
            ->assertJsonPath('message', 'Media berhasil dihapus melalui Creator Studio');

        Storage::disk('public')->assertMissing($newStoredPath);
    }

    public function test_file_upload_validation_and_cors_headers(): void
    {
        Storage::fake('public');

        $creatorToken = $this->postJson('/api/auth/login', [
            'email' => 'creator@flipplay.local',
            'password' => 'password123',
        ])->assertStatus(200)->json('token');

        $this->resetJwtState();

        // 1. Upload file bukan gambar -> 422
        $nonImage = UploadedFile::fake()->create('malware.pdf', 100, 'application/pdf');
        $this->withToken($creatorToken)->post('/api/creator/media', [
            'title' => 'Media Gagal Tipe File',
            'type' => 'Anime',
            'genre' => 'Action',
            'release_year' => 2024,
            'cover_image' => $nonImage,
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['cover_image']);

        // 2. Upload gambar > 2MB -> 422
        $oversizedImage = $this->createSampleImageUpload('huge-cover.png', 2200 * 1024);
        $this->withToken($creatorToken)->post('/api/creator/media', [
            'title' => 'Media Gagal Ukuran File',
            'type' => 'Anime',
            'genre' => 'Action',
            'release_year' => 2024,
            'cover_image' => $oversizedImage,
        ], ['Accept' => 'application/json'])
            ->assertStatus(422)
            ->assertJsonValidationErrors(['cover_image']);

        // 3. Verifikasi header CORS untuk origin frontend lokal
        $corsResponse = $this->withHeaders([
            'Origin' => 'http://127.0.0.1:5500',
        ])->getJson('/api/media');

        $corsResponse->assertStatus(200)
            ->assertHeader('Access-Control-Allow-Origin', '*');
    }
}
