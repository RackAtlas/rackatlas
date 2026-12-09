<?php

namespace Tests\Feature;

use App\Enums\AlertType;
use App\Enums\ServerStatus;
use App\Enums\TeamRole;
use App\Models\ApiToken;
use App\Models\FcmToken;
use App\Models\NotificationPreference;
use App\Models\Server;
use App\Models\Team;
use App\Models\User;
use App\Notifications\Channels\FcmChannel;
use App\Notifications\ServerAlertNotification;
use Illuminate\Foundation\Testing\RefreshDatabase;
use Illuminate\Support\Carbon;
use Tests\TestCase;

class MobileSupportTest extends TestCase
{
    use RefreshDatabase;

    private function server(Team $team, string $name, ServerStatus $status): Server
    {
        $server = $team->servers()->create([
            'name' => $name, 'host' => '8.8.8.8', 'port' => 22, 'username' => 'root', 'auth_type' => 'agent',
        ]);
        $server->forceFill(['status' => $status])->save();

        return $server;
    }

    public function test_the_widget_endpoint_sums_up_the_team(): void
    {
        $team = Team::factory()->create();
        $this->server($team, 'ok', ServerStatus::Online);
        $slow = $this->server($team, 'slow', ServerStatus::Online);
        $down = $this->server($team, 'down', ServerStatus::Offline);
        $slow->alerts()->create(['type' => AlertType::Resource, 'key' => 'cpu', 'opened_at' => now()]);
        $down->alerts()->create(['type' => AlertType::Offline, 'key' => 'offline', 'opened_at' => now()]);
        [, $plain] = ApiToken::issue($team, $team->owner, 'Widget', [ApiToken::SCOPE_SERVERS]);

        $this->withToken($plain)->getJson('/api/v1/widget')
            ->assertOk()
            ->assertJsonPath('servers.total', 3)
            ->assertJsonPath('servers.online', 1)
            ->assertJsonPath('servers.problems', 1)
            ->assertJsonPath('servers.offline', 1)
            ->assertJsonPath('alerts.open', 2)
            ->assertJsonCount(2, 'alerts.items');
    }

    public function test_the_widget_endpoint_shows_mysql_and_redis(): void
    {
        $team = Team::factory()->create();
        $server = $this->server($team, 'db', ServerStatus::Online);
        $server->databaseMetrics()->create([
            'collected_at' => now(), 'uptime_seconds' => 10, 'threads_connected' => 40, 'threads_running' => 1, 'max_connections' => 100,
            'questions_total' => 1, 'queries_per_second' => '12.5', 'slow_queries_total' => 0, 'aborted_connects_total' => 0,
        ]);
        $server->redisMetrics()->create([
            'collected_at' => now(), 'port' => 6379, 'uptime_seconds' => 10, 'connected_clients' => 1, 'blocked_clients' => 0, 'max_clients' => 100,
            'used_memory' => 1048576, 'max_memory' => 4194304, 'used_memory_rss' => 1, 'commands_total' => 1, 'commands_per_second' => '300',
            'keyspace_hits_total' => 90, 'keyspace_misses_total' => 10, 'evicted_keys_total' => 0, 'rejected_connections_total' => 0,
            'keys_count' => 5, 'connected_replicas' => 0,
        ]);
        [, $plain] = ApiToken::issue($team, $team->owner, 'Widget', [ApiToken::SCOPE_SERVERS]);

        $this->withToken($plain)->getJson('/api/v1/widget')
            ->assertOk()
            ->assertJsonPath('database.count', 1)
            ->assertJsonPath('database.connections_percent', 40)
            ->assertJsonPath('database.queries_per_second', 12.5)
            ->assertJsonPath('redis.count', 1)
            ->assertJsonPath('redis.memory_percent', 25)
            ->assertJsonPath('redis.hit_rate', 90)
            ->assertJsonPath('redis.commands_per_second', 300);
    }

    public function test_the_widget_endpoint_needs_the_servers_scope(): void
    {
        $team = Team::factory()->create();
        [, $plain] = ApiToken::issue($team, $team->owner, 'Backups only', [ApiToken::SCOPE_BACKUPS]);

        $this->withToken($plain)->getJson('/api/v1/widget')->assertForbidden();
    }

    public function test_the_app_gets_a_widget_key_for_every_team_and_new_keys_replace_the_old_ones(): void
    {
        $team = Team::factory()->create();
        $user = $team->owner;
        $other = Team::factory()->create();
        $other->members()->attach($user->id, ['role' => TeamRole::Member->value]);

        $first = $this->actingAs($user)->withHeader('User-Agent', 'RackAtlasApp')
            ->postJson(route('widget-token.store'))->assertCreated()->assertJsonCount(2, 'teams');
        $second = $this->actingAs($user)->withHeader('User-Agent', 'RackAtlasApp')
            ->postJson(route('widget-token.store'))->assertCreated()->assertJsonCount(2, 'teams');

        $this->assertEqualsCanonicalizing([$team->id, $other->id], array_column($second->json('teams'), 'id'));
        $this->assertNull(ApiToken::findByPlainToken($first->json('teams.0.token')));
        $this->assertSame(1, $team->apiTokens()->where('name', 'Android widget')->count());
        $this->assertSame(1, $other->apiTokens()->where('name', 'Android widget')->count());
    }

    public function test_the_widget_endpoint_lists_the_servers_worst_first_with_their_usage(): void
    {
        $team = Team::factory()->create();
        $fine = $this->server($team, 'a-fine', ServerStatus::Online);
        $busy = $this->server($team, 'b-busy', ServerStatus::Online);
        $this->server($team, 'c-down', ServerStatus::Offline);
        $busy->alerts()->create(['type' => AlertType::Resource, 'key' => 'cpu', 'opened_at' => now()]);
        $metric = $fine->metrics()->create([
            'collected_at' => now(), 'cpu_percent' => '42.4', 'cpu_cores' => 4, 'load_1' => '0.5', 'load_5' => '0.5', 'load_15' => '0.5',
            'memory_total' => 1000, 'memory_used' => 250, 'swap_total' => 0, 'swap_used' => 0, 'uptime_seconds' => 10,
        ]);
        $metric->disks()->create(['device' => '/dev/sda1', 'mount' => '/', 'filesystem' => 'ext4', 'total_bytes' => 100 * 1024 ** 3, 'used_bytes' => 61 * 1024 ** 3]);
        [, $plain] = ApiToken::issue($team, $team->owner, 'Widget', [ApiToken::SCOPE_SERVERS]);

        $this->withToken($plain)->getJson('/api/v1/widget')
            ->assertOk()
            ->assertJsonPath('servers.items.0.name', 'c-down')
            ->assertJsonPath('servers.items.0.state', 'offline')
            ->assertJsonPath('servers.items.1.name', 'b-busy')
            ->assertJsonPath('servers.items.1.state', 'problem')
            ->assertJsonPath('servers.items.1.alert', 'resource')
            ->assertJsonPath('servers.items.2.state', 'ok')
            ->assertJsonPath('servers.items.2.cpu', 42)
            ->assertJsonPath('servers.items.2.ram', 25)
            ->assertJsonPath('servers.items.2.disk', 61);
    }

    public function test_each_phone_keeps_its_own_widget_keys(): void
    {
        $team = Team::factory()->create();
        $user = $team->owner;
        $app = fn () => $this->actingAs($user)->withHeader('User-Agent', 'RackAtlasApp');

        $phone = $app()->postJson(route('widget-token.store'), ['device' => 'aaaaaaaa-1111'])->assertCreated();
        $tablet = $app()->postJson(route('widget-token.store'), ['device' => 'bbbbbbbb-2222'])->assertCreated();
        $phoneAgain = $app()->postJson(route('widget-token.store'), ['device' => 'aaaaaaaa-1111'])->assertCreated();

        $this->assertNull(ApiToken::findByPlainToken($phone->json('teams.0.token')));
        $this->assertNotNull(ApiToken::findByPlainToken($tablet->json('teams.0.token')));
        $this->assertNotNull(ApiToken::findByPlainToken($phoneAgain->json('teams.0.token')));
        $this->assertSame(2, $team->apiTokens()->count());
    }

    public function test_a_widget_key_needs_a_plain_device_name(): void
    {
        $team = Team::factory()->create();

        $this->actingAs($team->owner)->withHeader('User-Agent', 'RackAtlasApp')
            ->postJson(route('widget-token.store'), ['device' => '../../etc'])
            ->assertUnprocessable();
    }

    public function test_a_team_without_access_to_servers_gets_no_widget_key(): void
    {
        $team = Team::factory()->create();
        $other = Team::factory()->create();
        $other->members()->attach($team->owner->id, [
            'role' => TeamRole::Member->value, 'permissions' => json_encode(['servers' => 'none']),
        ]);

        $this->actingAs($team->owner)->withHeader('User-Agent', 'RackAtlasApp')
            ->postJson(route('widget-token.store'))->assertCreated()->assertJsonCount(1, 'teams')
            ->assertJsonPath('teams.0.id', $team->id);
    }

    public function test_the_website_cannot_ask_for_a_widget_key(): void
    {
        $team = Team::factory()->create();

        $this->actingAs($team->owner)->postJson(route('widget-token.store'))->assertForbidden();
    }

    public function test_quiet_hours_cross_midnight_and_use_the_timezone_of_the_user(): void
    {
        $preference = new NotificationPreference([
            'quiet_hours_enabled' => true, 'quiet_from' => '22:00', 'quiet_until' => '07:00', 'timezone' => 'Europe/Bratislava',
        ]);

        // 21:30 UTC in November is 22:30 in Bratislava.
        $this->assertTrue($preference->inQuietHours(Carbon::parse('2026-11-21 21:30:00', 'UTC')));
        $this->assertFalse($preference->inQuietHours(Carbon::parse('2026-11-21 12:00:00', 'UTC')));

        $preference->quiet_hours_enabled = false;
        $this->assertFalse($preference->inQuietHours(Carbon::parse('2026-11-21 21:30:00', 'UTC')));
    }

    public function test_only_critical_alerts_are_pushed_in_the_quiet_hours(): void
    {
        openssl_pkey_export(openssl_pkey_new(['private_key_bits' => 2048]), $privateKey);
        config(['services.fcm.credentials_json' => json_encode([
            'project_id' => 'rackatlas-test',
            'client_email' => 'push@rackatlas-test.iam.gserviceaccount.com',
            'private_key' => $privateKey,
        ])]);

        $user = User::factory()->create();
        $user->fcmTokens()->create(['token' => 'abc', 'token_hash' => FcmToken::hashToken('abc')]);
        $user->notificationPreference()->create([
            ...array_fill_keys(NotificationPreference::FLAGS, true),
            'quiet_hours_enabled' => true, 'quiet_from' => '00:00', 'quiet_until' => '23:59', 'timezone' => 'UTC',
        ]);

        $outage = new ServerAlertNotification('web', AlertType::Offline, 'offline', []);
        $cpu = new ServerAlertNotification('web', AlertType::Resource, 'cpu', []);
        $recovered = new ServerAlertNotification('web', AlertType::Offline, 'offline', [], resolved: true);

        $this->assertContains(FcmChannel::class, $outage->via($user));
        $this->assertNotContains(FcmChannel::class, $cpu->via($user));
        $this->assertNotContains(FcmChannel::class, $recovered->via($user));
        $this->assertTrue($outage->toWebPush($user)['critical']);
        $this->assertFalse($cpu->toWebPush($user)['critical']);
    }

    public function test_a_quiet_alert_uses_the_quiet_channel_and_the_badge_counts_open_problems(): void
    {
        $channel = new FcmChannel;

        $loud = $channel->message('token', ['title' => 'x', 'critical' => true], 3);
        $quiet = $channel->message('token', ['title' => 'x', 'critical' => false], 3);

        $this->assertSame('alerts', $loud['android']['notification']['channel_id']);
        $this->assertSame('warnings', $quiet['android']['notification']['channel_id']);
        $this->assertSame('NORMAL', $quiet['android']['priority']);
        $this->assertSame(3, $quiet['android']['notification']['notification_count']);
    }

    public function test_the_quiet_hours_can_be_saved(): void
    {
        $user = User::factory()->create();
        $flags = array_fill_keys(NotificationPreference::FLAGS, true);

        $this->actingAs($user)->put(route('notifications.update'), [
            ...$flags,
            'quiet_hours_enabled' => true, 'quiet_from' => '23:00', 'quiet_until' => '06:30', 'timezone' => 'Europe/Prague',
        ])->assertSessionHasNoErrors();

        $this->assertSame('06:30', $user->fresh()->notificationPreference->quiet_until);
        $this->actingAs($user)->put(route('notifications.update'), [
            ...$flags, 'quiet_hours_enabled' => true, 'quiet_from' => '25:00', 'quiet_until' => '06:30',
        ])->assertSessionHasErrors('quiet_from');
    }

    public function test_a_widget_key_stops_working_when_its_owner_leaves_the_team_or_loses_access(): void
    {
        $team = Team::factory()->create();
        $leaving = User::factory()->create();
        $downgraded = User::factory()->create();
        $deleted = User::factory()->create();

        foreach ([$leaving, $downgraded, $deleted] as $member) {
            $team->members()->attach($member->id, ['role' => TeamRole::Member->value]);
        }

        [, $leavingKey] = ApiToken::issue($team, $leaving, ApiToken::WIDGET_NAME, [ApiToken::SCOPE_SERVERS]);
        [, $downgradedKey] = ApiToken::issue($team, $downgraded, ApiToken::WIDGET_NAME.' · abcd1234', [ApiToken::SCOPE_SERVERS]);
        [, $deletedKey] = ApiToken::issue($team, $deleted, ApiToken::WIDGET_NAME, [ApiToken::SCOPE_SERVERS]);

        foreach ([$leavingKey, $downgradedKey, $deletedKey] as $plain) {
            $this->withToken($plain)->getJson('/api/v1/widget')->assertOk();
        }

        $team->members()->detach($leaving->id);
        $team->members()->updateExistingPivot($downgraded->id, ['permissions' => json_encode(['servers' => 'none'])]);
        $deleted->delete();

        foreach ([$leavingKey, $downgradedKey, $deletedKey] as $plain) {
            $this->withToken($plain)->getJson('/api/v1/widget')->assertUnauthorized();
        }
    }

    public function test_a_team_key_keeps_working_after_its_creator_leaves(): void
    {
        $team = Team::factory()->create();
        $admin = User::factory()->create();
        $team->members()->attach($admin->id, ['role' => TeamRole::Admin->value]);
        [, $plain] = ApiToken::issue($team, $admin, 'Grafana', [ApiToken::SCOPE_SERVERS]);

        $team->members()->detach($admin->id);

        $this->withToken($plain)->getJson('/api/v1/widget')->assertOk();
    }
}
