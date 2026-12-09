<?php

namespace App\Mcp\Tools;

use App\Http\Resources\V1\AlertResource;
use App\Http\Resources\V1\MetricResource;
use App\Models\ServerAlert;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;

#[Description('Everything known about one server: how it is connected, the system facts the agent reports (OS, kernel, CPU, pending updates), the latest sample with disks and top processes, network links and listening ports, the watched directories of files, and the open alerts.')]
class GetServer extends RackAtlasTool
{
    public function handle(Request $request): Response
    {
        $request->validate(['server_id' => ['required', 'integer']]);

        $server = $this->serverPermitting($this->user($request), (int) $request->get('server_id'), 'servers.view');

        if ($server === null) {
            return Response::error('No server with this id that you may see.');
        }

        $server->load(['team', 'category', 'sshKey:id,name', 'latestMetric.disks']);
        $metric = $server->latestMetric;

        return Response::json([
            'id' => $server->id,
            'name' => $server->name,
            'team' => ['id' => $server->team_id, 'name' => $server->team->name],
            'type' => $server->type->value,
            'status' => $server->status->value,
            'category' => $server->category?->name,
            'provider' => $server->provider,
            'country' => $server->country,
            'host' => $server->host,
            'port' => $server->port,
            'username' => $server->username,
            'auth_type' => $server->auth_type->value,
            'ssh_key' => $server->sshKey?->name,
            'uses_agent' => $server->uses_agent,
            'agent_version' => $server->agent_version,
            'has_docker' => $server->has_docker,
            'in_maintenance' => $server->in_maintenance,
            'watch_enabled' => $server->watch_enabled,
            'report_interval_seconds' => $server->report_interval,
            'file_watch' => $server->watchesFiles() ? [
                'paths' => $server->file_watch_paths,
                'excludes' => $server->file_watch_excludes,
                'missing_paths' => $server->file_watch_missing ?? [],
                'files' => $server->file_watch_count,
                'scanned_at' => $server->file_watch_scanned_at?->toIso8601String(),
            ] : null,
            'failed_units' => $server->failed_units,
            'ignored_alerts' => $server->ignored_alerts,
            'system_info' => $server->system_info,
            'network_info' => $server->network_info,
            'last_seen_at' => $server->last_seen_at?->toIso8601String(),
            'last_checked_at' => $server->last_checked_at?->toIso8601String(),
            'current' => $metric ? [
                ...(new MetricResource($metric))->resolve(),
                // Rows are lists [name, count, cpu, memory]; the first version stored them with keys.
                'top_processes' => collect($metric->top_processes ?? [])->map(fn (array $row) => array_is_list($row)
                    ? ['name' => $row[0], 'count' => $row[1], 'cpu_percent' => $row[2], 'memory_bytes' => $row[3]]
                    : $row)->values(),
            ] : null,
            'open_alerts' => AlertResource::collection(
                ServerAlert::query()->whereBelongsTo($server)->whereNull('resolved_at')->latest('opened_at')->get(),
            )->resolve(),
        ]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'server_id' => $schema->integer()->required()->description('The id of the server (see list-servers).'),
        ];
    }
}
