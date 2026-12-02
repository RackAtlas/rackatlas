<?php

namespace Tests\Feature;

use App\Enums\ServerAuthType;
use App\Enums\ServerType;
use App\Enums\TeamRole;
use App\Models\Server;
use App\Models\Team;
use App\Models\User;
use App\Services\Redis\RedisConnector;
use App\Services\Redis\RedisKeyBrowser;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class RedisKeysTest extends TestCase
{
    use LazilyRefreshDatabase;

    private function redisServer(Team $team): Server
    {
        return $team->servers()->create([
            'type' => ServerType::Redis->value,
            'name' => 'Cache 1',
            'host' => '8.8.8.8',
            'port' => 6379,
            'auth_type' => ServerAuthType::Password->value,
        ]);
    }

    /**
     * Replaces the browser with one that keeps the keys in memory and records what was written.
     *
     * @param  array<string, array<string, mixed>>  $store
     */
    private function fakeBrowser(array $store = []): object
    {
        $fake = new class(new RedisConnector) extends RedisKeyBrowser
        {
            /** @var array<string, array<string, mixed>> */
            public array $store = [];

            /** @var array<int, array<string, mixed>> */
            public array $writes = [];

            public ?string $lastSearch = null;

            public ?int $lastDatabase = null;

            public function scan(Server $server, ?string $search, ?string $type, ?string $cursor, int $database = 0): array
            {
                $this->lastSearch = $search;
                $this->lastDatabase = $database;

                return [
                    'keys' => array_values(array_map(fn (array $item) => ['key' => $item['key'], 'type' => $item['type'], 'ttl' => $item['ttl']], $this->store)),
                    'cursor' => null,
                    'cluster' => false,
                    'skipped' => 0,
                    'database' => $database,
                    'databases' => [['database' => 0, 'keys' => count($this->store)]],
                    'total' => count($this->store),
                ];
            }

            public function exists(Server $server, string $key, int $database = 0): bool
            {
                return isset($this->store[$key]);
            }

            public function read(Server $server, string $key, int $database = 0): ?array
            {
                return $this->store[$key] ?? null;
            }

            public function write(Server $server, string $key, string $type, string|array $value, ?int $ttl, int $database = 0): void
            {
                $this->writes[] = compact('key', 'type', 'value', 'ttl', 'database');
                $this->store[$key] = ['key' => $key, 'type' => $type, 'ttl' => $ttl, 'size' => 1, 'editable' => true, 'truncated' => false, 'binary' => false, 'value' => $value];
            }

            public function delete(Server $server, string $key, int $database = 0): bool
            {
                $existed = isset($this->store[$key]);
                unset($this->store[$key]);

                return $existed;
            }

            public function deleteMany(Server $server, array $keys, int $database = 0): int
            {
                return count(array_filter($keys, fn (string $key) => $this->delete($server, $key, $database)));
            }

            public function expire(Server $server, string $key, ?int $ttl, int $database = 0): bool
            {
                if (! isset($this->store[$key])) {
                    return false;
                }

                $this->store[$key]['ttl'] = $ttl;

                return true;
            }

            public function rename(Server $server, string $key, string $newKey, int $database = 0): void
            {
                if (isset($this->store[$newKey])) {
                    throw new \RuntimeException('A key with this name already exists.');
                }

                $this->store[$newKey] = ['key' => $newKey] + $this->store[$key];
                unset($this->store[$key]);
            }
        };

        $fake->store = $store;
        $this->app->instance(RedisKeyBrowser::class, $fake);

        return $fake;
    }

    /**
     * @return array<string, mixed>
     */
    private function stored(string $key, string $value = 'hello'): array
    {
        return ['key' => $key, 'type' => 'string', 'ttl' => null, 'size' => strlen($value), 'editable' => true, 'truncated' => false, 'binary' => false, 'value' => $value];
    }

    public function test_the_keys_of_a_redis_server_are_listed(): void
    {
        $team = Team::factory()->create();
        $server = $this->redisServer($team);
        $fake = $this->fakeBrowser(['user:1' => $this->stored('user:1')]);

        $this->actingAs($team->owner)
            ->getJson(route('redis.keys.index', [$server, 'search' => 'user']))
            ->assertOk()
            ->assertJsonPath('success', true)
            ->assertJsonPath('keys.0.key', 'user:1')
            ->assertJsonPath('cursor', null);

        $this->assertSame('user', $fake->lastSearch);
    }

    public function test_a_key_is_shown_with_its_value(): void
    {
        $team = Team::factory()->create();
        $server = $this->redisServer($team);
        $this->fakeBrowser(['user:1' => $this->stored('user:1', 'Anna')]);

        $this->actingAs($team->owner)
            ->getJson(route('redis.key.show', [$server, 'key' => 'user:1']))
            ->assertOk()
            ->assertJsonPath('key.value', 'Anna');

        $this->actingAs($team->owner)
            ->getJson(route('redis.key.show', [$server, 'key' => 'missing']))
            ->assertNotFound();
    }

    public function test_a_key_is_created_changed_and_deleted(): void
    {
        $team = Team::factory()->create();
        $server = $this->redisServer($team);
        $fake = $this->fakeBrowser();
        $owner = $this->actingAs($team->owner);

        $owner->postJson(route('redis.key.store', $server), ['key' => 'session:1', 'type' => 'hash', 'ttl' => 60, 'value' => [['field' => 'a', 'value' => '1']]])
            ->assertOk()
            ->assertJsonPath('key.type', 'hash');

        $owner->postJson(route('redis.key.store', $server), ['key' => 'session:1', 'type' => 'string', 'value' => 'x'])
            ->assertStatus(422)
            ->assertJsonPath('success', false);

        $owner->putJson(route('redis.key.update', $server), ['key' => 'session:1', 'type' => 'zset', 'ttl' => null, 'value' => [['member' => 'a', 'score' => '1.5']]])
            ->assertOk()
            ->assertJsonPath('key.type', 'zset');

        $owner->putJson(route('redis.key.update', $server), ['key' => 'gone', 'type' => 'string', 'value' => 'x'])
            ->assertNotFound();

        $owner->deleteJson(route('redis.key.destroy', $server), ['key' => 'session:1'])
            ->assertOk()
            ->assertJsonPath('deleted', true);

        $this->assertCount(2, $fake->writes);
        $this->assertSame(60, $fake->writes[0]['ttl']);
        $this->assertSame([], $fake->store);
    }

    public function test_a_value_keeps_its_spaces_and_an_empty_string_stays_a_string(): void
    {
        $team = Team::factory()->create();
        $server = $this->redisServer($team);
        $fake = $this->fakeBrowser();

        $this->actingAs($team->owner)
            ->postJson(route('redis.key.store', $server), ['key' => 'padded', 'type' => 'string', 'value' => "  text\n"])
            ->assertOk();
        $this->actingAs($team->owner)
            ->postJson(route('redis.key.store', $server), ['key' => 'empty', 'type' => 'string', 'value' => ''])
            ->assertOk();

        $this->assertSame("  text\n", $fake->writes[0]['value']);
        $this->assertSame('', $fake->writes[1]['value']);
    }

    public function test_the_value_has_to_fit_the_type(): void
    {
        $team = Team::factory()->create();
        $server = $this->redisServer($team);
        $this->fakeBrowser();

        $this->actingAs($team->owner)
            ->postJson(route('redis.key.store', $server), ['key' => 'a', 'type' => 'bogus', 'value' => 'x'])
            ->assertJsonValidationErrors('type');
        $this->actingAs($team->owner)
            ->postJson(route('redis.key.store', $server), ['key' => 'a', 'type' => 'list', 'value' => []])
            ->assertJsonValidationErrors('value');
        $this->actingAs($team->owner)
            ->postJson(route('redis.key.store', $server), ['key' => 'a', 'type' => 'zset', 'value' => [['member' => 'm', 'score' => 'high']]])
            ->assertJsonValidationErrors('value.0.score');
        $this->actingAs($team->owner)
            ->postJson(route('redis.key.store', $server), ['key' => 'a', 'type' => 'string', 'value' => 'x', 'ttl' => 0])
            ->assertJsonValidationErrors('ttl');
    }

    public function test_a_member_who_may_only_look_cannot_change_keys(): void
    {
        $team = Team::factory()->create();
        $server = $this->redisServer($team);
        $this->fakeBrowser(['user:1' => $this->stored('user:1')]);

        $member = User::factory()->create();
        $team->members()->attach($member->id, ['role' => TeamRole::Member->value, 'permissions' => json_encode(['redis' => 'view'])]);

        $this->actingAs($member)->getJson(route('redis.keys.index', $server))->assertOk();
        $this->actingAs($member)->postJson(route('redis.key.store', $server), ['key' => 'a', 'type' => 'string', 'value' => 'x'])->assertForbidden();
        $this->actingAs($member)->putJson(route('redis.key.update', $server), ['key' => 'user:1', 'type' => 'string', 'value' => 'x'])->assertForbidden();
        $this->actingAs($member)->deleteJson(route('redis.key.destroy', $server), ['key' => 'user:1'])->assertForbidden();
    }

    public function test_a_member_without_redis_cannot_even_look(): void
    {
        $team = Team::factory()->create();
        $server = $this->redisServer($team);
        $this->fakeBrowser();

        $member = User::factory()->create();
        $team->members()->attach($member->id, ['role' => TeamRole::Member->value, 'permissions' => json_encode(['redis' => 'none'])]);

        $this->actingAs($member)->getJson(route('redis.keys.index', $server))->assertForbidden();
    }

    public function test_the_keys_of_another_team_and_of_other_servers_are_closed(): void
    {
        $team = Team::factory()->create();
        $other = Team::factory()->create();
        $this->fakeBrowser();

        $this->actingAs($team->owner)
            ->getJson(route('redis.keys.index', $this->redisServer($other)))
            ->assertForbidden();

        $machine = $team->servers()->create(['name' => 'Web', 'host' => '8.8.4.4', 'port' => 22, 'auth_type' => ServerAuthType::Agent->value]);

        $this->actingAs($team->owner)
            ->getJson(route('redis.keys.index', $machine))
            ->assertNotFound();
    }

    public function test_a_failing_connection_is_reported_as_a_message(): void
    {
        $team = Team::factory()->create();
        $server = $this->redisServer($team);

        $this->app->instance(RedisKeyBrowser::class, new class(new RedisConnector) extends RedisKeyBrowser
        {
            public function scan(Server $server, ?string $search, ?string $type, ?string $cursor, int $database = 0): array
            {
                throw new \RuntimeException('WRONGPASS invalid username-password pair');
            }
        });

        $this->actingAs($team->owner)
            ->getJson(route('redis.keys.index', $server))
            ->assertUnprocessable()
            ->assertJsonPath('success', false)
            ->assertJsonPath('message', __('Authentication failed. Check the username and password.'));
    }

    public function test_the_search_is_turned_into_a_pattern(): void
    {
        $this->assertSame('*', RedisKeyBrowser::pattern(null));
        $this->assertSame('*', RedisKeyBrowser::pattern('  '));
        $this->assertSame('*user*', RedisKeyBrowser::pattern('user'));
        $this->assertSame('user:*', RedisKeyBrowser::pattern('user:*'));
        $this->assertSame('a?c', RedisKeyBrowser::pattern('a?c'));
    }

    public function test_the_slot_of_a_key_follows_the_cluster_rules(): void
    {
        $this->assertSame(12182, RedisKeyBrowser::slot('foo'));
        $this->assertSame(RedisKeyBrowser::slot('{user1000}.following'), RedisKeyBrowser::slot('{user1000}.followers'));
        $this->assertSame(RedisKeyBrowser::slot('user1000'), RedisKeyBrowser::slot('{user1000}.followers'));
    }

    public function test_the_chosen_database_is_used_for_listing_and_saving(): void
    {
        $team = Team::factory()->create();
        $server = $this->redisServer($team);
        $fake = $this->fakeBrowser();

        $this->actingAs($team->owner)
            ->getJson(route('redis.keys.index', [$server, 'database' => 2]))
            ->assertOk()
            ->assertJsonPath('database', 2);

        $this->actingAs($team->owner)
            ->postJson(route('redis.key.store', $server), ['key' => 'a', 'type' => 'string', 'value' => 'x', 'database' => 2])
            ->assertOk();

        $this->assertSame(2, $fake->lastDatabase);
        $this->assertSame(2, $fake->writes[0]['database']);
    }

    public function test_a_database_number_out_of_range_is_rejected(): void
    {
        $team = Team::factory()->create();
        $server = $this->redisServer($team);
        $this->fakeBrowser();

        $this->actingAs($team->owner)
            ->getJson(route('redis.keys.index', [$server, 'database' => 9999]))
            ->assertUnprocessable();
    }

    public function test_the_key_browser_page_opens_for_a_redis_server(): void
    {
        $team = Team::factory()->create();
        $server = $this->redisServer($team);
        $this->redisServer($team)->update(['name' => 'Cache 2']);

        $this->actingAs($team->owner)
            ->get(route('redis.show', [$server, 'db' => 3]))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('redis/keys')
                ->where('server.id', $server->id)
                ->has('servers', 2)
                ->where('database', 3)
                ->where('canManage', true)
                ->where('limits.items', RedisKeyBrowser::MAX_ITEMS));

        $machine = $team->servers()->create(['name' => 'Web', 'host' => '8.8.4.4', 'port' => 22, 'auth_type' => ServerAuthType::Agent->value]);

        $this->actingAs($team->owner)->get(route('redis.show', $machine))->assertNotFound();
        $this->actingAs(Team::factory()->create()->owner)->get(route('redis.show', $server))->assertForbidden();
    }

    public function test_a_key_is_renamed_and_a_taken_name_is_refused(): void
    {
        $team = Team::factory()->create();
        $server = $this->redisServer($team);
        $fake = $this->fakeBrowser(['old' => $this->stored('old'), 'taken' => $this->stored('taken')]);

        $this->actingAs($team->owner)
            ->postJson(route('redis.key.rename', $server), ['key' => 'old', 'new_key' => 'new name '])
            ->assertOk()
            ->assertJsonPath('key.key', 'new name ');

        $this->actingAs($team->owner)
            ->postJson(route('redis.key.rename', $server), ['key' => 'new name ', 'new_key' => 'taken'])
            ->assertUnprocessable()
            ->assertJsonPath('message', 'A key with this name already exists.');

        $this->assertSame(['taken', 'new name '], array_keys($fake->store));
    }

    public function test_only_the_time_to_live_is_changed(): void
    {
        $team = Team::factory()->create();
        $server = $this->redisServer($team);
        $fake = $this->fakeBrowser(['session' => $this->stored('session')]);

        $this->actingAs($team->owner)
            ->putJson(route('redis.key.ttl', $server), ['key' => 'session', 'ttl' => 3600])
            ->assertOk()
            ->assertJsonPath('key.ttl', 3600);

        $this->actingAs($team->owner)
            ->putJson(route('redis.key.ttl', $server), ['key' => 'session', 'ttl' => null])
            ->assertOk()
            ->assertJsonPath('key.ttl', null);

        $this->actingAs($team->owner)
            ->putJson(route('redis.key.ttl', $server), ['key' => 'gone', 'ttl' => 60])
            ->assertNotFound();

        $this->assertSame([], $fake->writes);
    }

    public function test_many_keys_are_deleted_at_once_only_by_editors(): void
    {
        $team = Team::factory()->create();
        $server = $this->redisServer($team);
        $fake = $this->fakeBrowser(['a' => $this->stored('a'), 'b' => $this->stored('b'), 'c' => $this->stored('c')]);

        $viewer = User::factory()->create();
        $team->members()->attach($viewer->id, ['role' => TeamRole::Member->value, 'permissions' => json_encode(['redis' => 'view'])]);

        $this->actingAs($viewer)->postJson(route('redis.keys.destroy', $server), ['keys' => ['a']])->assertForbidden();

        $this->actingAs($team->owner)
            ->postJson(route('redis.keys.destroy', $server), ['keys' => ['a', 'b', 'missing']])
            ->assertOk()
            ->assertJsonPath('deleted', 2);

        $this->actingAs($team->owner)
            ->postJson(route('redis.keys.destroy', $server), ['keys' => array_fill(0, RedisKeyBrowser::MAX_BULK + 1, 'x')])
            ->assertJsonValidationErrors('keys');

        $this->assertSame(['c'], array_keys($fake->store));
    }
}
