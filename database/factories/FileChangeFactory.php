<?php

namespace Database\Factories;

use App\Models\FileChange;
use App\Models\ServerLog;
use App\Models\Team;
use Illuminate\Database\Eloquent\Factories\Factory;

/**
 * @extends Factory<FileChange>
 */
class FileChangeFactory extends Factory
{
    /**
     * @return array<string, mixed>
     */
    public function definition(): array
    {
        return [
            'server_id' => fn () => Team::factory()->create()->servers()->create([
                'name' => $this->faker->domainWord(), 'host' => '8.8.8.8', 'port' => 22, 'username' => 'root', 'auth_type' => 'agent',
            ])->id,
            'server_log_id' => fn (array $attributes) => ServerLog::query()->create([
                'server_id' => $attributes['server_id'],
                'level' => 'error',
                'source' => 'files',
                'message' => 'Files changed',
                'count' => 1,
                'occurred_at' => now(),
            ])->id,
            'kind' => 'added',
            'path' => '/var/www/'.$this->faker->unique()->word().'.php',
            'size' => $this->faker->numberBetween(1, 100000),
            'modified_at' => now(),
            'mode' => '644',
            'owner' => 'www-data',
            'group' => 'www-data',
            'sha256' => hash('sha256', $this->faker->word()),
            'detected_at' => now(),
        ];
    }
}
