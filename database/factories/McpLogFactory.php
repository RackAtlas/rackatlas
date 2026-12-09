<?php

namespace Database\Factories;

use App\Models\McpLog;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<McpLog>
 */
class McpLogFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'user_id' => User::factory(),
            'method' => 'tools/call',
            'tool' => 'list-servers',
            'arguments' => [],
            'failed' => false,
            'duration_ms' => fake()->numberBetween(5, 200),
            'ip' => fake()->ipv4(),
            'user_agent' => 'Claude-User',
        ];
    }

    public function failed(string $error = 'No server with this id that you may see.'): static
    {
        return $this->state(['failed' => true, 'error' => $error]);
    }
}
