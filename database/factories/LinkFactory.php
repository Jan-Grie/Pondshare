<?php

namespace Database\Factories;

use App\Models\Link;
use App\Models\Pond;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\Link>
 */
class LinkFactory extends Factory
{
    protected $model = Link::class;

    public function definition(): array
    {
        return [
            'pond_id' => Pond::factory(),
            'name' => fake()->words(2, true),
            'token' => Str::random(32),
            'password_enabled' => false,
            'password_hash' => null,
            'expires_at' => null,
            'can_download' => true,
            'can_upload' => false,
            'download_count' => 0,
            'upload_count' => 0,
        ];
    }

    public function expired(): static
    {
        return $this->state(fn () => ['expires_at' => now()->subDay()]);
    }

    public function withPassword(string $passwort = 'geheim123'): static
    {
        return $this->state(fn () => [
            'password_enabled' => true,
            'password_hash' => Hash::make($passwort),
        ]);
    }

    public function uploadOnly(): static
    {
        return $this->state(fn () => [
            'can_download' => false,
            'can_upload' => true,
        ]);
    }

    public function both(): static
    {
        return $this->state(fn () => [
            'can_download' => true,
            'can_upload' => true,
        ]);
    }
}
