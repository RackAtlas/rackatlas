<?php

namespace App\Mcp\Tools;

use App\Enums\ServerType;
use App\Models\RedisMetric;
use App\Models\Server;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;

#[Description('The monitored Redis instances with their latest sample: role, memory, clients, commands per second, hit rate, evictions, persistence, replication and cluster.')]
class GetRedisStatus extends RackAtlasTool
{
    public function handle(Request $request): Response
    {
        $teams = $this->teamsPermitting($this->user($request), 'redis.view', $this->teamId($request));

        $instances = Server::query()
            ->whereIn('team_id', $teams->modelKeys())
            ->where('type', ServerType::Redis->value)
            ->when($request->get('server_id'), fn ($query, $id) => $query->whereKey($id))
            ->with('latestRedisMetric')
            ->orderBy('name')
            ->get()
            ->map(fn (Server $server) => [
                'server_id' => $server->id,
                'name' => $server->name,
                'host' => $server->host,
                'status' => $server->status->value,
                'latest' => $this->present($server->latestRedisMetric),
            ]);

        return Response::json(['instances' => $instances]);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function present(?RedisMetric $metric): ?array
    {
        if ($metric === null) {
            return null;
        }

        return [
            'collected_at' => $metric->collected_at->toIso8601String(),
            'port' => $metric->port,
            'version' => $metric->version,
            'role' => $metric->role,
            'uptime_seconds' => $metric->uptime_seconds,
            'connected_clients' => $metric->connected_clients,
            'blocked_clients' => $metric->blocked_clients,
            'max_clients' => $metric->max_clients,
            'used_memory_bytes' => $metric->used_memory,
            'max_memory_bytes' => $metric->max_memory,
            'memory_percent' => $metric->memoryPercent(),
            'commands_per_second' => $metric->commands_per_second === null ? null : (float) $metric->commands_per_second,
            'hit_rate_percent' => $metric->hitRatePercent(),
            'evicted_keys_total' => $metric->evicted_keys_total,
            'rejected_connections_total' => $metric->rejected_connections_total,
            'keys_count' => $metric->keys_count,
            'connected_replicas' => $metric->connected_replicas,
            'master_host' => $metric->master_host,
            'master_link_status' => $metric->master_link_status,
            'persistence_ok' => $metric->persistence_ok,
            'cluster' => $metric->cluster,
        ];
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            ...$this->teamFilter($schema),
            'server_id' => $schema->integer()->description('Only this Redis server.'),
        ];
    }
}
