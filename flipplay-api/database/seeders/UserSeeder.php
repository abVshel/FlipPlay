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
                'email' => 'budi@flipplay.test',
                'password' => Hash::make('password123'),
            ],
            [
                'name' => 'Siti Aminah',
                'email' => 'siti@flipplay.test',
                'password' => Hash::make('password123'),
            ],
            [
                'name' => 'Andi Pratama',
                'email' => 'andi@flipplay.test',
                'password' => Hash::make('password123'),
            ],
        ];

        foreach ($users as $userData) {
            User::create($userData);
        }
    }
}
