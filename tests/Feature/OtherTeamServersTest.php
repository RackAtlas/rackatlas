<?php

namespace Tests\Feature;

use App\Models\Team;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class OtherTeamServersTest extends TestCase
{
    use LazilyRefreshDatabase;

    private function server(Team $team, string $name): void
    {
        $team->servers()->create([
            'name' => $name, 'host' => '10.0.0.1', 'port' => 22, 'username' => 'root', 'auth_type' => 'password',
        ]);
    }

    public function test_it_lists_the_servers_of_the_other_teams_of_the_user(): void
    {
        $current = Team::factory()->create(['name' => 'Alpha']);
        $other = Team::factory()->create(['name' => 'Beta', 'owner_id' => $current->owner_id]);
        $this->server($current, 'mine');
        $this->server($other, 'theirs');
        $this->server(Team::factory()->create(), 'foreign');

        $this->actingAs($current->owner)->getJson(route('other-team-servers'))
            ->assertOk()
            ->assertJsonCount(1, 'teams')
            ->assertJsonPath('teams.0.id', $other->id)
            ->assertJsonCount(1, 'teams.0.servers')
            ->assertJsonPath('teams.0.servers.0.name', 'theirs')
            ->assertJsonPath('teams.0.permissions.servers', 'edit');
    }

    public function test_switching_the_team_can_go_straight_to_a_page(): void
    {
        $team = Team::factory()->create();

        $this->actingAs($team->owner)
            ->put(route('current-team.update'), ['team_id' => $team->id, 'redirect' => '/app/logs?server=1'])
            ->assertRedirect('/app/logs?server=1');
    }

    public function test_switching_the_team_never_redirects_to_another_site(): void
    {
        $team = Team::factory()->create();

        $this->actingAs($team->owner)
            ->put(route('current-team.update'), ['team_id' => $team->id, 'redirect' => 'https://example.com/app'])
            ->assertSessionHasErrors('redirect');
    }
}
