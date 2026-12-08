<?php

namespace Database\Factories;

use App\Models\Pond;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\Pond>
 */
class PondFactory extends Factory
{
    protected $model = Pond::class;

    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'name' => fake()->words(2, true),
            'visibility' => Pond::VISIBILITY_PRIVATE,
            'team_permission' => 'write',
        ];
    }

    /** Open to the whole team, with write permission. */
    public function team(): static
    {
        return $this->state(fn () => [
            'visibility' => Pond::VISIBILITY_TEAM,
            'team_permission' => 'write',
        ]);
    }

    /** Open to the whole team, read-only. */
    public function teamReadOnly(): static
    {
        return $this->state(fn () => [
            'visibility' => Pond::VISIBILITY_TEAM,
            'team_permission' => 'read',
        ]);
    }
}
