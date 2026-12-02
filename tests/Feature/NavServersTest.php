<?php

namespace Tests\Feature;

use App\Enums\ServerStatus;
use App\Enums\TeamRole;
use App\Models\Server;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class NavServersTest extends TestCase
{
    use LazilyRefreshDatabase;

    private function server(Team $team, string $name, array $attributes = []): Server
    {
        $server = $team->servers()->create([
            'name' => $name, 'host' => '10.0.0.1', 'port' => 22, 'username' => 'root',
            'auth_type' => $attributes['auth_type'] ?? 'password', 'has_docker' => $attributes['has_docker'] ?? false,
        ]);

        $server->forceFill(array_diff_key($attributes, ['auth_type' => 0, 'has_docker' => 0]))->save();

        return $server;
    }

    public function test_every_page_lists_the_servers_of_the_team_with_their_state(): void
    {
        $team = Team::factory()->create();
        $this->server($team, 'web', ['status' => ServerStatus::Online, 'has_docker' => true]);
        $this->server($team, 'db', ['status' => ServerStatus::Offline]);
        $this->server($team, 'api', ['status' => ServerStatus::Online, 'failed_units' => ['nginx.service']]);
        $this->server($team, 'agent-only', ['auth_type' => 'agent', 'status' => ServerStatus::Online]);
        $this->server(Team::factory()->create(), 'foreign');

        $this->actingAs($team->owner)->get(route('dashboard'))->assertInertia(fn ($page) => $page
            ->has('navServers', 4)
            ->where('navServers.0.name', 'agent-only')
            ->where('navServers.0.ssh', false)
            ->where('navServers.0.agent', true)
            ->where('navServers.1.name', 'api')
            ->where('navServers.1.level', 'warning')
            ->where('navServers.1.problems', 1)
            ->where('navServers.2.name', 'db')
            ->where('navServers.2.level', 'offline')
            ->where('navServers.3.name', 'web')
            ->where('navServers.3.level', 'ok')
            ->where('navServers.3.ssh', true)
            ->where('navServers.3.docker', true));
    }

    public function test_a_server_in_maintenance_is_marked_as_such(): void
    {
        $team = Team::factory()->create();
        $this->server($team, 'web', ['status' => ServerStatus::Offline, 'in_maintenance' => true]);

        $this->actingAs($team->owner)->get(route('dashboard'))->assertInertia(fn ($page) => $page
            ->where('navServers.0.level', 'maintenance'));
    }

    public function test_a_member_who_may_not_see_servers_gets_no_list(): void
    {
        $team = Team::factory()->create();
        $this->server($team, 'web');
        $member = User::factory()->create();
        $team->members()->attach($member->id, [
            'role' => TeamRole::Member->value,
            'permissions' => json_encode(['servers' => 'none']),
        ]);

        $this->actingAs($member)->get(route('dashboard'))->assertInertia(fn ($page) => $page
            ->has('navServers', 0));
    }
}
