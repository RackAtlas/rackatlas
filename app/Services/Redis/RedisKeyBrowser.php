<?php

namespace App\Services\Redis;

use App\Models\Server;
use App\Services\Ssh\PublicHost;
use InvalidArgumentException;
use Predis\Client;
use Predis\Cluster\RedisStrategy;
use Predis\Command\RawCommand;
use RuntimeException;

/**
 * Lists, reads, writes and deletes the keys of a Redis server. Works with a single server (any of its
 * numbered databases) and with a Redis Cluster: a cluster is scanned master by master and every key is sent
 * to the master that owns its slot.
 */
class RedisKeyBrowser
{
    public const TYPES = ['string', 'hash', 'list', 'set', 'zset'];

    /** Keys returned by one call, at least. */
    public const PAGE_SIZE = 200;

    /** The most keys deleted by one call. */
    public const MAX_BULK = 1000;

    /** The most elements of a hash, list, set or sorted set that are shown and edited as a whole. */
    public const MAX_ITEMS = 500;

    /** The longest string that is shown and edited as a whole, in bytes. */
    public const MAX_STRING_BYTES = 262144;

    private const SCAN_COUNT = 500;

    private const MAX_ROUNDS = 25;

    /** @var array<string, Client> */
    private array $clients = [];

    /** The highest database number accepted; Redis has 16 by default and allows more in its config. */
    public const MAX_DATABASE = 255;

    /** @var array<int, array{cluster: bool, ranges: array<int, array{0: int, 1: int, 2: string, 3: int}>, masters: array<int, array{0: string, 1: int}>}> */
    private array $topologies = [];

    public function __construct(private RedisConnector $connector, private RedisParser $parser = new RedisParser) {}

    /**
     * What to search for: text without wildcards finds the keys that contain it, an empty search finds all.
     */
    public static function pattern(?string $search): string
    {
        $search = trim((string) $search);

        if ($search === '') {
            return '*';
        }

        return strpbrk($search, '*?[') === false ? '*'.$search.'*' : $search;
    }

    /**
     * One page of keys. The cursor is null for the first page; the cursor in the answer is null after the last one.
     *
     * @return array{keys: array<int, array{key: string, type: string, ttl: int|null}>, cursor: string|null, cluster: bool, skipped: int, database: int, databases: array<int, array{database: int, keys: int}>}
     */
    public function scan(Server $server, ?string $search, ?string $type, ?string $cursor, int $database = 0): array
    {
        $topology = $this->topology($server);
        $this->guardDatabase($topology, $database);
        $masters = $topology['masters'];
        [$node, $position] = $this->parseCursor($cursor);

        $pattern = self::pattern($search);
        $found = [];
        $skipped = 0;
        $rounds = 0;

        while (count($found) < self::PAGE_SIZE && $node < count($masters) && $rounds++ < self::MAX_ROUNDS) {
            $client = $this->client($server, $masters[$node][0], $masters[$node][1], $database);
            $arguments = ['SCAN', $position, 'MATCH', $pattern, 'COUNT', (string) self::SCAN_COUNT];

            if ($type !== null && $type !== '') {
                array_push($arguments, 'TYPE', $type);
            }

            $answer = $this->run($client, $arguments);
            $position = (string) $answer[0];

            $keys = [];

            foreach ($answer[1] as $key) {
                $key = (string) $key;

                if (! mb_check_encoding($key, 'UTF-8')) {
                    $skipped++;

                    continue;
                }

                $keys[$key] = $key;
            }

            foreach ($this->describe($client, array_values($keys)) as $key => $details) {
                $found[$key] = $details;
            }

            if ($position === '0') {
                $node++;
            }
        }

        return [
            'keys' => array_values(array_map(fn (string $key, array $details) => ['key' => $key, ...$details], array_keys($found), $found)),
            'cursor' => $node >= count($masters) ? null : $node.':'.($position === '0' ? '0' : $position),
            'cluster' => $topology['cluster'],
            'skipped' => $skipped,
            'database' => $database,
            'databases' => $topology['cluster'] ? [] : $this->databases($server, $database),
            'total' => $cursor === null ? $this->total($server, $topology, $database) : null,
        ];
    }

    /**
     * How many keys the database holds in all, summed over the masters of a cluster.
     *
     * @param  array{masters: array<int, array{0: string, 1: int}>}  $topology
     */
    private function total(Server $server, array $topology, int $database): int
    {
        $total = 0;

        foreach ($topology['masters'] as [$host, $port]) {
            $total += (int) $this->run($this->client($server, $host, $port, $database), ['DBSIZE']);
        }

        return $total;
    }

    /**
     * The databases that hold keys, from INFO keyspace, plus the one being looked at even when it is empty.
     *
     * @return array<int, array{database: int, keys: int}>
     */
    private function databases(Server $server, int $current): array
    {
        $info = (string) $this->run($this->client($server, $server->host, $server->port, $current), ['INFO', 'keyspace']);
        $found = [$current => 0];

        foreach ($this->parser->keyValues($info) as $name => $value) {
            if (preg_match('/^db(\d+)$/', (string) $name, $match) && preg_match('/keys=(\d+)/', (string) $value, $keys)) {
                $found[(int) $match[1]] = (int) $keys[1];
            }
        }

        ksort($found);

        return array_map(fn (int $database, int $keys) => ['database' => $database, 'keys' => $keys], array_keys($found), $found);
    }

    /**
     * @param  array{cluster: bool}  $topology
     */
    private function guardDatabase(array $topology, int $database): void
    {
        if ($database !== 0 && $topology['cluster']) {
            throw new RuntimeException(__('A Redis Cluster has only the database 0.'));
        }
    }

    public function exists(Server $server, string $key, int $database = 0): bool
    {
        return (int) $this->run($this->clientForKey($server, $key, $database), ['EXISTS', $key]) > 0;
    }

    /**
     * The key with its value, or null when it does not exist. A value that is too big or is not text can be
     * shown only in part or not at all; "editable" tells whether it can be saved back as a whole.
     *
     * @return array{key: string, type: string, ttl: int|null, size: int, editable: bool, truncated: bool, binary: bool, value: mixed, memory: int|string|null, encoding: int|string|null}|null
     */
    public function read(Server $server, string $key, int $database = 0): ?array
    {
        $client = $this->clientForKey($server, $key, $database);
        $type = (string) $this->run($client, ['TYPE', $key]);

        if ($type === 'none') {
            return null;
        }

        $ttl = (int) $this->run($client, ['PTTL', $key]);
        $result = [
            'key' => $key,
            'type' => $type,
            'ttl' => $ttl >= 0 ? (int) ceil($ttl / 1000) : null,
            'size' => 0,
            'editable' => in_array($type, self::TYPES, true),
            'truncated' => false,
            'binary' => false,
            'value' => null,
        ];

        $value = match ($type) {
            'string' => $this->readString($client, $key, $result),
            'hash' => $this->readHash($client, $key, $result),
            'list' => $this->readList($client, $key, $result),
            'set' => $this->readSet($client, $key, $result),
            'zset' => $this->readSortedSet($client, $key, $result),
            default => null,
        };

        if (! $this->isText($value)) {
            $result['binary'] = true;
            $result['editable'] = false;
            $value = null;
        }

        if ($result['truncated']) {
            $result['editable'] = false;
        }

        return [
            ...$result,
            'value' => $value,
            'memory' => $this->optional($client, ['MEMORY', 'USAGE', $key]),
            'encoding' => $this->optional($client, ['OBJECT', 'ENCODING', $key]),
        ];
    }

    /**
     * Replace the key by the given value in one transaction. The time to live is kept only when it is given again.
     *
     * @param  string|array<int, mixed>  $value  A string, a list of strings (list, set), of {field, value} (hash) or of {member, score} (sorted set)
     */
    public function write(Server $server, string $key, string $type, string|array $value, ?int $ttl, int $database = 0): void
    {
        $commands = [['DEL', $key]];

        $commands[] = match ($type) {
            'string' => ['SET', $key, (string) $value],
            'hash' => ['HSET', $key, ...array_merge(...array_map(fn (array $row) => [(string) $row['field'], (string) $row['value']], $value))],
            'list' => ['RPUSH', $key, ...array_map('strval', $value)],
            'set' => ['SADD', $key, ...array_map('strval', $value)],
            'zset' => ['ZADD', $key, ...array_merge(...array_map(fn (array $row) => [(string) $row['score'], (string) $row['member']], $value))],
            default => throw new RuntimeException('Unsupported type.'),
        };

        if ($ttl !== null) {
            $commands[] = ['EXPIRE', $key, (string) $ttl];
        }

        $client = $this->clientForKey($server, $key, $database);

        $client->transaction(function ($transaction) use ($commands): void {
            foreach ($commands as $command) {
                $transaction->executeCommand(RawCommand::create(...$command));
            }
        });
    }

    public function delete(Server $server, string $key, int $database = 0): bool
    {
        return (int) $this->run($this->clientForKey($server, $key, $database), ['DEL', $key]) > 0;
    }

    /**
     * Delete many keys; in a cluster each one on its own master. Returns how many existed.
     *
     * @param  array<int, string>  $keys
     */
    public function deleteMany(Server $server, array $keys, int $database = 0): int
    {
        $deleted = 0;

        foreach (array_unique($keys) as $key) {
            $deleted += (int) $this->run($this->clientForKey($server, $key, $database), ['DEL', $key]);
        }

        return $deleted;
    }

    /**
     * Set the seconds to live of a key, or keep it for ever with null. False when the key does not exist.
     */
    public function expire(Server $server, string $key, ?int $ttl, int $database = 0): bool
    {
        $client = $this->clientForKey($server, $key, $database);

        if ((int) $this->run($client, ['EXISTS', $key]) === 0) {
            return false;
        }

        $this->run($client, $ttl === null ? ['PERSIST', $key] : ['EXPIRE', $key, (string) $ttl]);

        return true;
    }

    /**
     * Give a key a new name that is not taken yet, with its value and time to live. In a cluster a key whose new
     * name falls into another slot is copied there (DUMP and RESTORE) and then removed.
     */
    public function rename(Server $server, string $key, string $newKey, int $database = 0): void
    {
        $source = $this->clientForKey($server, $key, $database);
        $target = $this->clientForKey($server, $newKey, $database);

        if ((int) $this->run($target, ['EXISTS', $newKey]) > 0) {
            throw new RuntimeException(__('A key with this name already exists.'));
        }

        if (! $this->topology($server)['cluster'] || self::slot($key) === self::slot($newKey)) {
            if ((int) $this->run($source, ['RENAMENX', $key, $newKey]) === 0) {
                throw new RuntimeException(__('A key with this name already exists.'));
            }

            return;
        }

        $dump = $this->run($source, ['DUMP', $key]);

        if ($dump === null) {
            throw new RuntimeException(__('The key no longer exists.'));
        }

        $ttl = (int) $this->run($source, ['PTTL', $key]);
        $this->run($target, ['RESTORE', $newKey, (string) max(0, $ttl), (string) $dump]);
        $this->run($source, ['DEL', $key]);
    }

    /**
     * The slot of a key, honouring {hash tags}.
     */
    public static function slot(string $key): int
    {
        return (new RedisStrategy)->getSlotByKey($key);
    }

    /**
     * @return array{0: int, 1: string}
     */
    private function parseCursor(?string $cursor): array
    {
        if ($cursor === null || ! preg_match('/^(\d{1,5}):(\d{1,20})$/', $cursor, $matches)) {
            return [0, '0'];
        }

        return [(int) $matches[1], $matches[2]];
    }

    /**
     * @return array{cluster: bool, ranges: array<int, array{0: int, 1: int, 2: string, 3: int}>, masters: array<int, array{0: string, 1: int}>}
     */
    private function topology(Server $server): array
    {
        if (isset($this->topologies[$server->id])) {
            return $this->topologies[$server->id];
        }

        $seed = $this->client($server, $server->host, $server->port);
        $info = $this->parser->keyValues((string) $this->run($seed, ['INFO', 'cluster']));

        if (($info['cluster_enabled'] ?? '0') !== '1') {
            return $this->topologies[$server->id] = ['cluster' => false, 'ranges' => [], 'masters' => [[$server->host, $server->port]]];
        }

        $ranges = [];
        $masters = [];

        $known = $this->knownNodes($server);

        foreach ($this->run($seed, ['CLUSTER', 'SLOTS']) as $slots) {
            [$host, $port] = $this->nodeAddress($server, (string) $slots[2][0], (int) $slots[2][1], isset($slots[2][2]) ? (string) $slots[2][2] : null, $known);

            $ranges[] = [(int) $slots[0], (int) $slots[1], $host, $port];
            $masters[$host.':'.$port] = [$host, $port];
        }

        if ($masters === []) {
            throw new RuntimeException(__('The cluster has no slots assigned.'));
        }

        ksort($masters);

        return $this->topologies[$server->id] = ['cluster' => true, 'ranges' => $ranges, 'masters' => array_values($masters)];
    }

    /**
     * Where to reach a cluster node. Nodes usually announce their internal address (10.x, 127.0.0.1…), which
     * the app cannot and may not connect to. A node that is added to the team as its own Redis server is
     * reached at that address; any other node with an internal address is looked for on the host the
     * cluster was reached through, at the port it announces.
     *
     * @param  array<string, array{0: string, 1: int}>  $known
     * @return array{0: string, 1: int}
     */
    private function nodeAddress(Server $server, string $host, int $port, ?string $nodeId, array $known): array
    {
        if ($nodeId !== null && isset($known[$nodeId])) {
            return $known[$nodeId];
        }

        // An empty address means the node that answers.
        if ($host === '' || $host === '?' || ! $this->isPublic($host)) {
            return [$server->host, $port];
        }

        return [$host, $port];
    }

    /**
     * The cluster nodes added to the team as Redis servers, by their node id from the latest reading.
     *
     * @return array<string, array{0: string, 1: int}>
     */
    private function knownNodes(Server $server): array
    {
        if ($server->team_id === null) {
            return [];
        }

        $known = [];

        $servers = Server::query()
            ->where('team_id', $server->team_id)
            ->redis()
            ->with('latestRedisMetric')
            ->get(['id', 'team_id', 'type', 'host', 'port']);

        foreach ($servers as $node) {
            $id = $node->latestRedisMetric?->cluster['myself'] ?? null;

            if (is_string($id) && $id !== '') {
                $known[$id] = [$node->host, (int) $node->port];
            }
        }

        return $known;
    }

    private function isPublic(string $host): bool
    {
        try {
            PublicHost::resolve($host);

            return true;
        } catch (InvalidArgumentException) {
            return false;
        }
    }

    private function clientForKey(Server $server, string $key, int $database = 0): Client
    {
        $topology = $this->topology($server);
        $this->guardDatabase($topology, $database);

        if (! $topology['cluster']) {
            return $this->client($server, $server->host, $server->port, $database);
        }

        $slot = self::slot($key);

        foreach ($topology['ranges'] as [$first, $last, $host, $port]) {
            if ($slot >= $first && $slot <= $last) {
                return $this->client($server, $host, $port);
            }
        }

        throw new RuntimeException(__('The slot :slot of this key is not assigned to any node.', ['slot' => $slot]));
    }

    private function client(Server $server, string $host, int $port, int $database = 0): Client
    {
        $name = $server->id.'@'.$host.':'.$port.'/'.$database;

        return $this->clients[$name] ??= $this->connector->connect($host, $port, $server->username, $server->password, $database);
    }

    /**
     * The type and the seconds to live of keys that live on the same node.
     *
     * @param  array<int, string>  $keys
     * @return array<string, array{type: string, ttl: int|null}>
     */
    private function describe(Client $client, array $keys): array
    {
        if ($keys === []) {
            return [];
        }

        $answers = $client->pipeline(function ($pipeline) use ($keys): void {
            foreach ($keys as $key) {
                $pipeline->executeCommand(RawCommand::create('TYPE', $key));
                $pipeline->executeCommand(RawCommand::create('PTTL', $key));
            }
        });

        $details = [];

        foreach ($keys as $index => $key) {
            $ttl = $answers[$index * 2 + 1];

            // A key that expired since it was scanned has no type any more.
            if ((string) $answers[$index * 2] === 'none') {
                continue;
            }

            $details[$key] = [
                'type' => (string) $answers[$index * 2],
                'ttl' => is_numeric((string) $ttl) && (int) $ttl >= 0 ? (int) ceil((int) $ttl / 1000) : null,
            ];
        }

        return $details;
    }

    /**
     * @param  array<string, mixed>  $result
     */
    private function readString(Client $client, string $key, array &$result): string
    {
        $result['size'] = (int) $this->run($client, ['STRLEN', $key]);

        if ($result['size'] > self::MAX_STRING_BYTES) {
            $result['truncated'] = true;

            return (string) $this->run($client, ['GETRANGE', $key, '0', (string) (self::MAX_STRING_BYTES - 1)]);
        }

        return (string) $this->run($client, ['GET', $key]);
    }

    /**
     * @param  array<string, mixed>  $result
     * @return array<int, array{field: string, value: string}>
     */
    private function readHash(Client $client, string $key, array &$result): array
    {
        $result['size'] = (int) $this->run($client, ['HLEN', $key]);
        $result['truncated'] = $result['size'] > self::MAX_ITEMS;

        $flat = $result['truncated']
            ? $this->scanMembers($client, 'HSCAN', $key, 2)
            : $this->run($client, ['HGETALL', $key]);

        return array_map(fn (array $pair) => ['field' => (string) $pair[0], 'value' => (string) $pair[1]], array_chunk($flat, 2));
    }

    /**
     * @param  array<string, mixed>  $result
     * @return array<int, string>
     */
    private function readList(Client $client, string $key, array &$result): array
    {
        $result['size'] = (int) $this->run($client, ['LLEN', $key]);
        $result['truncated'] = $result['size'] > self::MAX_ITEMS;

        return array_map('strval', $this->run($client, ['LRANGE', $key, '0', (string) (self::MAX_ITEMS - 1)]));
    }

    /**
     * @param  array<string, mixed>  $result
     * @return array<int, string>
     */
    private function readSet(Client $client, string $key, array &$result): array
    {
        $result['size'] = (int) $this->run($client, ['SCARD', $key]);
        $result['truncated'] = $result['size'] > self::MAX_ITEMS;

        $members = $result['truncated']
            ? $this->scanMembers($client, 'SSCAN', $key, 1)
            : $this->run($client, ['SMEMBERS', $key]);

        sort($members);

        return array_map('strval', $members);
    }

    /**
     * @param  array<string, mixed>  $result
     * @return array<int, array{member: string, score: string}>
     */
    private function readSortedSet(Client $client, string $key, array &$result): array
    {
        $result['size'] = (int) $this->run($client, ['ZCARD', $key]);
        $result['truncated'] = $result['size'] > self::MAX_ITEMS;

        $flat = $this->run($client, ['ZRANGE', $key, '0', (string) (self::MAX_ITEMS - 1), 'WITHSCORES']);

        return array_map(fn (array $pair) => ['member' => (string) $pair[0], 'score' => (string) $pair[1]], array_chunk($flat, 2));
    }

    /**
     * The first MAX_ITEMS elements of a big hash or set. $width is how many answer entries make one element.
     *
     * @return array<int, string>
     */
    private function scanMembers(Client $client, string $command, string $key, int $width): array
    {
        $cursor = '0';
        $items = [];

        do {
            $answer = $this->run($client, [$command, $key, $cursor, 'COUNT', (string) self::MAX_ITEMS]);
            $cursor = (string) $answer[0];
            $items = [...$items, ...$answer[1]];
        } while ($cursor !== '0' && count($items) < self::MAX_ITEMS * $width);

        return array_slice($items, 0, self::MAX_ITEMS * $width);
    }

    private function isText(mixed $value): bool
    {
        if (is_array($value)) {
            return array_all($value, fn (mixed $item) => $this->isText($item));
        }

        return $value === null || mb_check_encoding((string) $value, 'UTF-8');
    }

    /**
     * The answer of a command that older servers or restricted users may not know, or null.
     *
     * @param  array<int, string>  $arguments
     */
    private function optional(Client $client, array $arguments): int|string|null
    {
        $error = false;
        $response = $client->executeRaw($arguments, $error);

        return $error || $response === null || is_array($response) ? null : (is_int($response) ? $response : (string) $response);
    }

    /**
     * Run a command and turn an error answer of the server into an exception.
     *
     * @param  array<int, string>  $arguments
     */
    private function run(Client $client, array $arguments): mixed
    {
        $error = false;
        $response = $client->executeRaw($arguments, $error);

        if ($error) {
            throw new RuntimeException((string) $response);
        }

        return $response;
    }
}
