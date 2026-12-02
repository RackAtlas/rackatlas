<?php

namespace App\Http\Controllers;

use App\Http\Requests\Redis\SaveRedisKeyRequest;
use App\Models\Server;
use App\Services\Redis\RedisKeyBrowser;
use App\Services\Redis\RedisMetricsCollector;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Validation\Rule;
use Inertia\Inertia;
use Inertia\Response;
use InvalidArgumentException;
use Predis\Connection\ConnectionException;
use Symfony\Component\HttpKernel\Exception\HttpExceptionInterface;
use Throwable;

class RedisKeyController extends Controller
{
    /**
     * The key browser of one Redis server: the keys are loaded by the page itself, live.
     */
    public function page(Request $request, Server $server): Response
    {
        $this->allow($server, 'redis.view');

        $server->loadMissing('latestRedisMetric');
        $team = $server->team;

        $servers = $team->servers()
            ->redis()
            ->with('latestRedisMetric')
            ->orderBy('name')
            ->get()
            ->map(fn (Server $item) => [
                'id' => $item->id,
                'name' => $item->name,
                'address' => $item->host.':'.$item->port,
                'status' => $item->status->value,
                'cluster' => ($item->latestRedisMetric?->cluster['myself'] ?? null) !== null,
            ]);

        return Inertia::render('redis/keys', [
            'server' => [
                'id' => $server->id,
                'name' => $server->name,
                'address' => $server->host.':'.$server->port,
                'status' => $server->status->value,
                'version' => $server->latestRedisMetric?->version,
                'cluster' => ($server->latestRedisMetric?->cluster['myself'] ?? null) !== null,
                'used_memory' => $server->latestRedisMetric?->used_memory,
            ],
            'servers' => $servers,
            'canManage' => $request->user()->can('permit', [$team, 'redis.edit']),
            'database' => min(RedisKeyBrowser::MAX_DATABASE, max(0, $request->integer('db'))),
            'limits' => [
                'items' => RedisKeyBrowser::MAX_ITEMS,
                'string_bytes' => RedisKeyBrowser::MAX_STRING_BYTES,
                'bulk' => RedisKeyBrowser::MAX_BULK,
            ],
        ]);
    }

    /**
     * A page of the keys of a Redis server (of every master of a cluster), read live.
     */
    public function index(Request $request, Server $server, RedisKeyBrowser $keys): JsonResponse
    {
        $this->allow($server, 'redis.view');

        $data = $request->validate([
            'search' => ['nullable', 'string', 'max:500'],
            'type' => ['nullable', Rule::in([...RedisKeyBrowser::TYPES, 'stream'])],
            'cursor' => ['nullable', 'string', 'max:30'],
            'database' => $this->databaseRule(),
        ]);

        return $this->attempt($server, fn () => $keys->scan($server, $data['search'] ?? null, $data['type'] ?? null, $data['cursor'] ?? null, (int) ($data['database'] ?? 0)));
    }

    public function show(Request $request, Server $server, RedisKeyBrowser $keys): JsonResponse
    {
        $this->allow($server, 'redis.view');

        $data = $request->validate(['key' => ['required', 'string', 'max:2048'], 'database' => $this->databaseRule()]);
        $key = $data['key'];
        $database = (int) ($data['database'] ?? 0);

        return $this->attempt($server, function () use ($keys, $server, $key, $database) {
            $found = $keys->read($server, $key, $database);

            abort_if($found === null, 404);

            return ['key' => $found];
        });
    }

    /**
     * Create a key that does not exist yet.
     */
    public function store(SaveRedisKeyRequest $request, Server $server, RedisKeyBrowser $keys): JsonResponse
    {
        $this->allow($server, 'redis.edit');

        return $this->attempt($server, function () use ($request, $keys, $server) {
            $key = $request->validated('key');
            $database = $request->database();

            if ($keys->exists($server, $key, $database)) {
                return $this->failure(__('A key with this name already exists.'), 422);
            }

            $keys->write($server, $key, $request->validated('type'), $request->redisValue(), $request->validated('ttl'), $database);

            return ['key' => $keys->read($server, $key, $database)];
        });
    }

    /**
     * Replace the value of an existing key.
     */
    public function update(SaveRedisKeyRequest $request, Server $server, RedisKeyBrowser $keys): JsonResponse
    {
        $this->allow($server, 'redis.edit');

        return $this->attempt($server, function () use ($request, $keys, $server) {
            $key = $request->validated('key');
            $database = $request->database();

            if (! $keys->exists($server, $key, $database)) {
                return $this->failure(__('The key no longer exists.'), 404);
            }

            $keys->write($server, $key, $request->validated('type'), $request->redisValue(), $request->validated('ttl'), $database);

            return ['key' => $keys->read($server, $key, $database)];
        });
    }

    public function destroy(Request $request, Server $server, RedisKeyBrowser $keys): JsonResponse
    {
        $this->allow($server, 'redis.edit');

        $data = $request->validate(['key' => ['required', 'string', 'max:2048'], 'database' => $this->databaseRule()]);

        return $this->attempt($server, fn () => ['deleted' => $keys->delete($server, $data['key'], (int) ($data['database'] ?? 0))]);
    }

    /**
     * Delete the chosen keys at once.
     */
    public function destroyMany(Request $request, Server $server, RedisKeyBrowser $keys): JsonResponse
    {
        $this->allow($server, 'redis.edit');

        $data = $request->validate([
            'keys' => ['required', 'array', 'min:1', 'max:'.RedisKeyBrowser::MAX_BULK],
            'keys.*' => ['required', 'string', 'max:2048'],
            'database' => $this->databaseRule(),
        ]);

        return $this->attempt($server, fn () => ['deleted' => $keys->deleteMany($server, $data['keys'], (int) ($data['database'] ?? 0))]);
    }

    /**
     * Give a key a new name.
     */
    public function rename(Request $request, Server $server, RedisKeyBrowser $keys): JsonResponse
    {
        $this->allow($server, 'redis.edit');

        $data = $request->validate([
            'key' => ['required', 'string', 'max:2048'],
            'new_key' => ['required', 'string', 'max:2048', 'different:key'],
            'database' => $this->databaseRule(),
        ]);
        $database = (int) ($data['database'] ?? 0);

        return $this->attempt($server, function () use ($keys, $server, $data, $database) {
            $keys->rename($server, $data['key'], $data['new_key'], $database);

            return ['key' => $keys->read($server, $data['new_key'], $database)];
        });
    }

    /**
     * Change only the time to live of a key; null keeps it for ever.
     */
    public function expire(Request $request, Server $server, RedisKeyBrowser $keys): JsonResponse
    {
        $this->allow($server, 'redis.edit');

        $data = $request->validate([
            'key' => ['required', 'string', 'max:2048'],
            'ttl' => ['nullable', 'integer', 'min:1', 'max:315360000'],
            'database' => $this->databaseRule(),
        ]);
        $database = (int) ($data['database'] ?? 0);

        return $this->attempt($server, function () use ($keys, $server, $data, $database) {
            if (! $keys->expire($server, $data['key'], $data['ttl'] ?? null, $database)) {
                return $this->failure(__('The key no longer exists.'), 404);
            }

            return ['key' => $keys->read($server, $data['key'], $database)];
        });
    }

    /**
     * @return array<int, string>
     */
    private function databaseRule(): array
    {
        return ['nullable', 'integer', 'min:0', 'max:'.RedisKeyBrowser::MAX_DATABASE];
    }

    /**
     * Only the Redis servers the app connects to itself can be browsed, not the ones the agent reports.
     */
    private function allow(Server $server, string $ability): void
    {
        abort_unless($server->isRedis(), 404);
        $this->authorize('permit', [$server->team, $ability]);
    }

    /**
     * @param  callable(): (array<string, mixed>|JsonResponse)  $action
     */
    private function attempt(Server $server, callable $action): JsonResponse
    {
        try {
            $result = $action();
        } catch (Throwable $e) {
            if ($e instanceof HttpExceptionInterface) {
                throw $e;
            }

            return $this->failure($this->describe($e, $server));
        }

        return $result instanceof JsonResponse ? $result : response()->json(['success' => true, ...$result]);
    }

    /**
     * A refused command (a name that is taken, a wrong type) is told as Redis says it; a connection that
     * fails is described with the address.
     */
    private function describe(Throwable $e, Server $server): string
    {
        $connecting = $e instanceof ConnectionException
            || $e instanceof InvalidArgumentException
            || preg_match('/WRONGPASS|NOAUTH|invalid password/i', $e->getMessage()) === 1;

        return $connecting
            ? app(RedisMetricsCollector::class)->describe($e, $server->host, $server->port)
            : mb_substr($e->getMessage(), 0, 500);
    }

    private function failure(string $message, int $status = 422): JsonResponse
    {
        return response()->json(['success' => false, 'message' => $message], $status);
    }
}
