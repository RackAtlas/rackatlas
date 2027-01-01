<?php

namespace Database\Factories;

use App\Models\StatusPage;
use App\Models\Team;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<StatusPage>
 */
class StatusPageFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'team_id' => Team::factory(),
            'title' => fake()->company(),
            'slug' => fake()->unique()->slug(3),
            'is_published' => true,
        ];
    }
}
