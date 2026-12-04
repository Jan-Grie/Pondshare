<?php

namespace Database\Factories;

use App\Models\Role;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Hash;
use Illuminate\Support\Str;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\User>
 */
class UserFactory extends Factory
{
    /**
     * The current password being used by the factory.
     */
    protected static ?string $password;

    /**
     * Define the model's default state.
     *
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'name' => fake()->name(),
            'email' => fake()->unique()->safeEmail(),
            'email_verified_at' => now(),
            'password' => static::$password ??= Hash::make('password'),
            'remember_token' => Str::random(10),
            'two_factor_secret' => Str::random(10),
            'two_factor_recovery_codes' => Str::random(10),
            'two_factor_confirmed_at' => now(),

            // Diese fuenf standen hier nicht, obwohl die Spalten
            // Vorgabewerte in der Datenbank haben. Das genuegt nicht:
            // create() liest die Vorgaben nicht zurueck, das Modell im
            // Speicher trug also ueberall null — und actingAs() nimmt genau
            // dieses Modell. EnsureAccountIsActivated sah damit einen
            // inaktiven Nutzer und antwortete mit 403.
            'role_id' => Role::firstOrCreate(['name' => 'default_user'])->id,
            'active' => true,
            'must_change_password' => false,
            'locale' => 'en',
            'app_layout' => 'topnav',
            'quota_bytes' => null,
        ];
    }

    /** Ein Konto mit Verwaltungsrechten. */
    public function admin(): static
    {
        return $this->state(fn () => [
            'role_id' => Role::firstOrCreate(['name' => 'admin'])->id,
        ]);
    }

    /** Ein gesperrtes Konto. */
    public function inactive(): static
    {
        return $this->state(fn () => ['active' => false]);
    }

    /**
     * Indicate that the model's email address should be unverified.
     */
    public function unverified(): static
    {
        return $this->state(fn (array $attributes) => [
            'email_verified_at' => null,
        ]);
    }

    /**
     * Indicate that the model does not have two-factor authentication configured.
     */
    public function withoutTwoFactor(): static
    {
        return $this->state(fn (array $attributes) => [
            'two_factor_secret' => null,
            'two_factor_recovery_codes' => null,
            'two_factor_confirmed_at' => null,
        ]);
    }
}
