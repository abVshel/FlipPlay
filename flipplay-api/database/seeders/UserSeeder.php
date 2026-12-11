<?php

namespace Database\Seeders;

use App\Models\User;
use Illuminate\Database\Seeder;
use Illuminate\Support\Facades\Hash;

class UserSeeder extends Seeder
{
    /**
     * Run the database seeds.
     */
    public function run(): void
    {
        $users = [
            [
                'name' => 'Budi Santoso',
                'email' => 'budi@flipplay.local',
                'role' => 'user',
                'password' => Hash::make('password123'),
            ],
            [
                'name' => 'Siti Aminah',
                'email' => 'siti@flipplay.local',
                'role' => 'user',
                'password' => Hash::make('password123'),
            ],
            [
                'name' => 'Creator Studio FlipPlay',
                'email' => 'creator@flipplay.local',
                'role' => 'creator',
                'password' => Hash::make('password123'),
            ],
        ];

        foreach ($users as $userData) {
            User::create($userData);
        }
    }
}
