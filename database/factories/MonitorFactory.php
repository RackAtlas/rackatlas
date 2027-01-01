<?php

namespace Database\Factories;

use App\Enums\MonitorType;
use App\Models\Monitor;
use App\Models\Team;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<Monitor>
 */
class MonitorFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'team_id' => Team::factory(),
            'name' => fake()->domainName(),
            'type' => MonitorType::Http,
            'target' => 'https://93.184.216.34',
        ];
    }
}
