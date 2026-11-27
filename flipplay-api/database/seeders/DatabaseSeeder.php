<?php

namespace Database\Seeders;

use App\Models\Media;
use App\Models\User;
use Illuminate\Database\Seeder;

class DatabaseSeeder extends Seeder
{
    /**
     * Seed the application's database.
     */
    public function run(): void
    {
        $this->call([
            UserSeeder::class,
            MediaSeeder::class,
        ]);

        // Hubungkan beberapa media ke koleksi awal User 1 dan User 2 menggunakan attach()
        $user1 = User::find(1);
        $user2 = User::find(2);

        $allMediaIds = Media::orderBy('id')->pluck('id')->toArray();

        if ($user1 && count($allMediaIds) >= 6) {
            // Budi Santoso (User 1) mengoleksi ID 1 (Frieren), ID 3 (Goblin), dan ID 5 (Attack on Titan)
            $user1->media()->attach([$allMediaIds[0], $allMediaIds[2], $allMediaIds[4]]);
        }

        if ($user2 && count($allMediaIds) >= 8) {
            // Siti Aminah (User 2) mengoleksi ID 2 (A Silent Voice), ID 4 (The Glory), ID 7 (KonoSuba), dan ID 8 (Spice and Wolf)
            $user2->media()->attach([$allMediaIds[1], $allMediaIds[3], $allMediaIds[6], $allMediaIds[7]]);
        }
    }
}
