<?php

namespace Tests\Feature\Http\Controllers\Servers;

use App\Enums\ServerAuthType;
use App\Exceptions\MetricsCollectionException;
use App\Models\Server;
use App\Models\SshKey;
use App\Models\Team;
use App\Services\Ssh\ConnectionTester;
use App\Services\Ssh\JumpHost;
use App\Services\Ssh\ServerMetricsCollector;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Mockery\MockInterface;
use Tests\TestCase;

class ServerJumpHostTest extends TestCase
{
    use LazilyRefreshDatabase;

    /**
     * @param  array<string, mixed>  $overrides
     * @return array<string, mixed>
     */
    private function payload(array $overrides = []): array
    {
        return [
            'name' => 'vm', 'host' => '10.0.0.5', 'port' => 22, 'username' => 'root',
            'auth_type' => 'password', 'password' => 'vm-secret',
            'use_jump_host' => true, 'jump_host' => 'pve.example.com', 'jump_port' => 22, 'jump_username' => 'jumper',
            'jump_auth_type' => 'password', 'jump_password' => 'jump-secret',
            ...$overrides,
        ];
    }

    private function createServer(Team $team): Server
    {
        $this->actingAs($team->owner)->post(route('servers.store'), $this->payload())->assertSessionHasNoErrors();
        $server = $team->servers()->firstOrFail();
        $server->forceFill(['ssh_host_fingerprint' => 'SHA256:vm', 'jump_host_fingerprint' => 'SHA256:pve'])->save();

        return $server;
    }

    public function test_the_jump_host_is_saved_with_its_password_encrypted(): void
    {
        $server = $this->createServer(Team::factory()->create());

        $this->assertSame('pve.example.com', $server->jump_host);
        $this->assertSame(ServerAuthType::Password, $server->jump_auth_type);
        $this->assertSame('jump-secret', $server->jump_password);
        $this->assertNotSame('jump-secret', $server->getRawOriginal('jump_password'));
        $this->assertArrayNotHasKey('jump_password', $server->toArray());
    }

    public function test_the_login_of_the_jump_host_is_required(): void
    {
        $team = Team::factory()->create();

        $this->actingAs($team->owner)
            ->post(route('servers.store'), $this->payload(['jump_host' => '', 'jump_username' => '', 'jump_password' => '']))
            ->assertSessionHasErrors(['jump_host', 'jump_username', 'jump_password']);
    }

    public function test_an_empty_password_keeps_the_stored_one_and_other_edits_keep_the_host_keys(): void
    {
        $team = Team::factory()->create();
        $server = $this->createServer($team);

        $this->actingAs($team->owner)
            ->put(route('servers.update', $server), $this->payload(['name' => 'renamed', 'password' => '', 'jump_password' => '']))
            ->assertSessionHasNoErrors();

        $server->refresh();
        $this->assertSame('jump-secret', $server->jump_password);
        $this->assertSame('SHA256:vm', $server->ssh_host_fingerprint);
        $this->assertSame('SHA256:pve', $server->jump_host_fingerprint);
    }

    public function test_another_jump_host_drops_both_host_keys_and_switching_it_off_clears_it(): void
    {
        $team = Team::factory()->create();
        $server = $this->createServer($team);

        $this->actingAs($team->owner)->put(route('servers.update', $server), $this->payload(['jump_host' => 'pve2.example.com']));

        $server->refresh();
        $this->assertNull($server->ssh_host_fingerprint);
        $this->assertNull($server->jump_host_fingerprint);

        $this->actingAs($team->owner)->put(route('servers.update', $server), $this->payload(['use_jump_host' => false]));

        $server->refresh();
        $this->assertNull($server->jump_host);
        $this->assertNull($server->jump_password);
        $this->assertFalse($server->usesJumpHost());
    }

    public function test_a_key_used_for_a_jump_host_cannot_be_deleted(): void
    {
        $team = Team::factory()->create();
        $key = SshKey::create([
            'team_id' => $team->id, 'name' => 'jump', 'algorithm' => 'ssh-ed25519', 'fingerprint' => 'SHA256:key',
            'public_key' => 'ssh-ed25519 AAAA', 'private_key' => 'private',
        ]);
        $this->actingAs($team->owner)
            ->post(route('servers.store'), $this->payload(['jump_auth_type' => 'key', 'jump_ssh_key_id' => $key->id]))
            ->assertSessionHasNoErrors();

        $this->actingAs($team->owner)->delete(route('ssh-keys.destroy', $key));

        $this->assertModelExists($key);
        $this->assertNull($team->servers()->firstOrFail()->jump_password);
    }

    public function test_the_connection_test_goes_through_the_jump_host_with_the_stored_secrets_and_pins(): void
    {
        $team = Team::factory()->create();
        $server = $this->createServer($team);

        $this->mock(ConnectionTester::class, fn (MockInterface $mock) => $mock->shouldReceive('test')->once()
            ->withArgs(fn (string $host, int $port, string $username, ?string $password, $key, ?string $pinned, ?JumpHost $jump) => $host === '10.0.0.5'
                && $password === 'vm-secret'
                && $pinned === 'SHA256:vm'
                && $jump?->host === 'pve.example.com'
                && $jump->credential() === 'jump-secret'
                && $jump->pinnedFingerprint === 'SHA256:pve')
            ->andReturn(['success' => true, 'message' => 'ok']));

        $this->actingAs($team->owner)
            ->postJson(route('servers.test-connection'), $this->payload(['password' => '', 'jump_password' => '', 'server_id' => $server->id]))
            ->assertOk()
            ->assertJson(['success' => true]);
    }

    public function test_a_jump_host_has_to_have_a_public_address(): void
    {
        $team = Team::factory()->create();
        $server = $this->createServer($team);
        $server->update(['jump_host' => '192.168.1.1']);

        $this->expectException(MetricsCollectionException::class);
        $this->expectExceptionMessage('Could not connect to the jump host 192.168.1.1 on port 22.');

        app(ServerMetricsCollector::class)->connect($server);
    }

    public function test_saving_from_a_step_of_the_wizard_stays_there(): void
    {
        $team = Team::factory()->create();
        $server = $this->createServer($team);

        $this->actingAs($team->owner)
            ->from(route('servers.edit', $server))
            ->put(route('servers.update', $server), $this->payload(['name' => 'renamed', 'stay' => true]))
            ->assertRedirect(route('servers.edit', $server));

        $this->assertSame('renamed', $server->fresh()->name);
    }
}
