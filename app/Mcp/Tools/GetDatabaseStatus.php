<?php

namespace App\Mcp\Tools;

use App\Enums\ServerType;
use App\Models\DatabaseMetric;
use App\Models\Server;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;

#[Description('The monitored MySQL / MariaDB databases with their latest sample: version, connections, queries per second, slow queries, traffic and replication.')]
class GetDatabaseStatus extends RackAtlasTool
{
    public function handle(Request $request): Response
    {
        $teams = $this->teamsPermitting($this->user($request), 'databases.view', $this->teamId($request));

        $databases = Server::query()
            ->whereIn('team_id', $teams->modelKeys())
            ->where('type', ServerType::Mysql->value)
            ->when($request->get('server_id'), fn ($query, $id) => $query->whereKey($id))
            ->with('latestDatabaseMetric')
            ->orderBy('name')
            ->get()
            ->map(fn (Server $server) => [
                'server_id' => $server->id,
                'name' => $server->name,
                'host' => $server->host,
                'status' => $server->status->value,
                'latest' => $this->present($server->latestDatabaseMetric),
            ]);

        return Response::json(['databases' => $databases]);
    }

    /**
     * @return array<string, mixed>|null
     */
    private function present(?DatabaseMetric $metric): ?array
    {
        if ($metric === null) {
            return null;
        }

        return [
            'collected_at' => $metric->collected_at->toIso8601String(),
            'version' => $metric->version,
            'uptime_seconds' => $metric->uptime_seconds,
            'threads_connected' => $metric->threads_connected,
            'threads_running' => $metric->threads_running,
            'max_connections' => $metric->max_connections,
            'connections_percent' => $metric->connectionsPercent(),
            'queries_per_second' => $metric->queries_per_second === null ? null : (float) $metric->queries_per_second,
            'slow_queries_total' => $metric->slow_queries_total,
            'aborted_connects_total' => $metric->aborted_connects_total,
            'buffer_pool_size_bytes' => $metric->buffer_pool_size,
            'bytes_received_total' => $metric->bytes_received_total,
            'bytes_sent_total' => $metric->bytes_sent_total,
            'replication' => $metric->replica_source === null && $metric->replica_io_running === null ? null : [
                'source' => $metric->replica_source,
                'io_running' => $metric->replica_io_running,
                'sql_running' => $metric->replica_sql_running,
                'lag_seconds' => $metric->replica_lag_seconds,
                'error' => $metric->replica_error,
            ],
        ];
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            ...$this->teamFilter($schema),
            'server_id' => $schema->integer()->description('Only this database server.'),
        ];
    }
}
