<?php

namespace App\Mcp\Tools;

use App\Enums\ServerStatus;
use App\Enums\ServerType;
use App\Http\Resources\V1\MetricResource;
use App\Models\Server;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;

#[Description('The servers of your teams (Linux machines, MySQL databases and Redis instances) with their status and the latest CPU, memory and disk sample. Use get-server for the details of one.')]
class ListServers extends RackAtlasTool
{
    public function handle(Request $request): Response
    {
        $user = $this->user($request);
        $teams = $this->teamsPermitting($user, 'servers.view', $this->teamId($request))->keyBy('id');

        $servers = Server::query()
            ->whereIn('team_id', $teams->keys())
            ->when($request->get('status'), fn ($query, string $status) => $query->where('status', $status))
            ->when($request->get('type'), fn ($query, string $type) => $query->where('type', $type))
            ->when($request->get('search'), fn ($query, string $search) => $query->where(fn ($query) => $query
                ->where('name', 'like', '%'.$search.'%')
                ->orWhere('host', 'like', '%'.$search.'%')))
            ->with(['category', 'latestMetric.disks'])
            ->orderBy('name')
            ->limit($this->limit($request, self::MAX_LIMIT))
            ->get()
            ->map(fn (Server $server) => [
                'id' => $server->id,
                'name' => $server->name,
                'team' => $teams[$server->team_id]->name,
                'type' => $server->type->value,
                'status' => $server->status->value,
                'category' => $server->category?->name,
                'host' => $server->host,
                'provider' => $server->provider,
                'country' => $server->country,
                'in_maintenance' => $server->in_maintenance,
                'last_seen_at' => $server->last_seen_at?->toIso8601String(),
                'current' => $server->latestMetric ? (new MetricResource($server->latestMetric))->resolve() : null,
            ]);

        return Response::json(['servers' => $servers]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            ...$this->teamFilter($schema),
            'status' => $schema->string()->enum(array_column(ServerStatus::cases(), 'value'))->description('Only servers in this state.'),
            'type' => $schema->string()->enum(array_column(ServerType::cases(), 'value'))->description('Only this kind of server.'),
            'search' => $schema->string()->description('Part of the name or host.'),
            ...$this->limitField($schema, self::MAX_LIMIT),
        ];
    }
}
