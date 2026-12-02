<?php

namespace Tests\Feature;

use App\Enums\ServerAuthType;
use App\Enums\ServerType;
use App\Models\Server;
use App\Models\Team;
use App\Services\Redis\RedisConnector;
use App\Services\Redis\RedisKeyBrowser;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Predis\Client;
use Predis\Command\CommandInterface;
use RuntimeException;
use Tests\TestCase;

/**
 * Runs the real key browser against Redis nodes simulated in memory, to check how it scans, picks the
 * database and routes the keys of a cluster.
 */
class RedisKeyBrowserTest extends TestCase
{
    use LazilyRefreshDatabase;

    /** @var array<int, string> Every connection opened, as host:port/database. */
    private array $connections = [];

    /**
     * @param  array<string, array<int, array<string, string>>>  $nodes  Keys (name => value) per host:port and database
     * @param  array<int, array<int, mixed>>|null  $slots  The answer to CLUSTER SLOTS, null for a single server
     */
    private function browser(array $nodes, ?array $slots = null): RedisKeyBrowser
    {
        $test = $this;

        $connector = new class($nodes, $slots, $test) extends RedisConnector
        {
            public function __construct(private array $nodes, private ?array $slots, private RedisKeyBrowserTest $test) {}

            public function connect(string $host, int $port, ?string $username, ?string $password, int $database = 0): Client
            {
                $this->test->opened("{$host}:{$port}/{$database}");
                $keys = $this->nodes["{$host}:{$port}"][$database] ?? null;

                if ($keys === null && ! isset($this->nodes["{$host}:{$port}"])) {
                    throw new RuntimeException("Connection refused {$host}:{$port}");
                }

                return new FakeRedisClient($keys ?? [], $this->slots, $this->nodes["{$host}:{$port}"]);
            }
        };

        return new RedisKeyBrowser($connector);
    }

    public function opened(string $connection): void
    {
        $this->connections[] = $connection;
    }

    private function redis(string $host = '8.8.8.8', int $port = 6379): Server
    {
        return Team::factory()->create()->servers()->create([
            'type' => ServerType::Redis->value, 'name' => 'cache', 'host' => $host, 'port' => $port,
            'auth_type' => ServerAuthType::Password->value,
        ]);
    }

    public function test_the_keys_of_another_database_are_listed_and_the_databases_with_keys_are_offered(): void
    {
        $browser = $this->browser(['8.8.8.8:6379' => [
            0 => ['a' => '1'],
            2 => ['session:1' => 'x', 'session:2' => 'y'],
        ]]);

        $page = $browser->scan($this->redis(), null, null, null, 2);

        $this->assertSame(['session:1', 'session:2'], array_column($page['keys'], 'key'));
        $this->assertSame(2, $page['database']);
        $this->assertSame(2, $page['total']);
        $this->assertSame([['database' => 0, 'keys' => 1], ['database' => 2, 'keys' => 2]], $page['databases']);
        $this->assertContains('8.8.8.8:6379/2', $this->connections);
    }

    public function test_a_key_is_read_and_deleted_in_the_chosen_database(): void
    {
        $browser = $this->browser(['8.8.8.8:6379' => [0 => [], 3 => ['token' => 'abc']]]);
        $server = $this->redis();

        $this->assertNull($browser->read($server, 'token'));
        $token = $browser->read($server, 'token', 3);
        $this->assertSame('abc', $token['value']);
        $this->assertSame(59, $token['memory']);
        $this->assertSame('embstr', $token['encoding']);
        $this->assertTrue($browser->delete($server, 'token', 3));
    }

    public function test_cluster_nodes_that_announce_internal_addresses_are_reached_through_the_public_host(): void
    {
        // Three masters on one machine, announcing 10.0.0.x; the app reaches the machine at 8.8.8.8.
        $slots = [
            [0, 5460, ['10.0.0.1', 7000, 'node-a']],
            [5461, 10922, ['10.0.0.2', 7001, 'node-b']],
            [10923, 16383, ['10.0.0.3', 7002, 'node-c']],
        ];
        $browser = $this->browser([
            '8.8.8.8:7000' => [0 => ['user:1' => 'a']],
            '8.8.8.8:7001' => [0 => ['user:2' => 'b']],
            '8.8.8.8:7002' => [0 => ['user:3' => 'c']],
        ], $slots);
        $server = $this->redis('8.8.8.8', 7000);

        $page = $browser->scan($server, null, null, null);

        $this->assertTrue($page['cluster']);
        $this->assertSame(3, $page['total']);
        $this->assertEqualsCanonicalizing(['user:1', 'user:2', 'user:3'], array_column($page['keys'], 'key'));
        $this->assertSame([], array_filter($this->connections, fn (string $c) => str_starts_with($c, '10.')));
    }

    public function test_a_cluster_node_added_to_the_team_is_reached_at_its_own_address(): void
    {
        $server = $this->redis('8.8.8.8', 7000);
        $other = $server->team->servers()->create([
            'type' => ServerType::Redis->value, 'name' => 'node b', 'host' => '1.1.1.1', 'port' => 6380,
            'auth_type' => ServerAuthType::Password->value,
        ]);
        $other->redisMetrics()->create(['port' => 6380, 'collected_at' => now(), 'cluster' => ['myself' => 'node-b']]);

        $browser = $this->browser([
            '8.8.8.8:7000' => [0 => []],
            '1.1.1.1:6380' => [0 => ['only-on-b' => 'x']],
        ], [
            [0, 8000, ['10.0.0.1', 7000, 'node-a']],
            [8001, 16383, ['10.0.0.2', 7001, 'node-b']],
        ]);

        $page = $browser->scan($server, null, null, null);

        $this->assertSame(['only-on-b'], array_column($page['keys'], 'key'));
        $this->assertContains('1.1.1.1:6380/0', $this->connections);
    }

    public function test_a_cluster_offers_only_the_database_zero(): void
    {
        $browser = $this->browser(['8.8.8.8:7000' => [0 => []]], [[0, 16383, ['', 7000, 'node-a']]]);

        $this->expectException(RuntimeException::class);

        $browser->scan($this->redis('8.8.8.8', 7000), null, null, null, 1);
    }
}

/**
 * A Redis node in memory that answers the few commands the key browser sends.
 */
class FakeRedisClient extends Client
{
    /**
     * @param  array<string, string>  $keys
     * @param  array<int, mixed>|null  $slots
     * @param  array<int, array<string, string>>  $databases
     */
    public function __construct(private array $keys, private ?array $slots, private array $databases) {}

    public function executeRaw(array $arguments, &$error = null)
    {
        $error = false;
        $command = strtoupper($arguments[0]);

        return match (true) {
            $command === 'INFO' && strtolower($arguments[1]) === 'cluster' => "# Cluster\r\ncluster_enabled:".($this->slots === null ? '0' : '1')."\r\n",
            $command === 'INFO' => "# Keyspace\r\n".implode('', array_map(
                fn (int $db, array $keys) => $keys === [] ? '' : "db{$db}:keys=".count($keys).",expires=0,avg_ttl=0\r\n",
                array_keys($this->databases),
                $this->databases,
            )),
            $command === 'CLUSTER' => $this->slots,
            $command === 'SCAN' => ['0', array_keys($this->keys)],
            $command === 'TYPE' => isset($this->keys[$arguments[1]]) ? 'string' : 'none',
            $command === 'PTTL' => -1,
            $command === 'STRLEN' => strlen($this->keys[$arguments[1]] ?? ''),
            $command === 'GET' => $this->keys[$arguments[1]] ?? null,
            $command === 'EXISTS' => (int) isset($this->keys[$arguments[1]]),
            $command === 'DBSIZE' => count($this->keys),
            $command === 'MEMORY' => isset($this->keys[$arguments[2]]) ? 56 + strlen($this->keys[$arguments[2]]) : null,
            $command === 'OBJECT' => isset($this->keys[$arguments[2]]) ? 'embstr' : null,
            $command === 'DEL' => (function () use ($arguments) {
                $existed = isset($this->keys[$arguments[1]]);
                unset($this->keys[$arguments[1]]);

                return (int) $existed;
            })(),
            default => throw new RuntimeException('Unexpected command '.$command),
        };
    }

    public function pipeline(...$arguments)
    {
        $answers = [];
        $collector = new class($answers, $this)
        {
            public function __construct(private array &$answers, private FakeRedisClient $client) {}

            public function executeCommand(CommandInterface $command): void
            {
                $this->answers[] = $this->client->executeRaw([$command->getId(), ...$command->getArguments()]);
            }
        };

        $arguments[0]($collector);

        return $answers;
    }
}
