<?php

namespace App\Mcp\Tools;

use App\Http\Resources\V1\AlertResource;
use App\Models\Server;
use App\Models\ServerAlert;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;

#[Description('Problems found on the servers (high CPU, full disk, server offline, failed service, ...). Open ones by default, the newest first.')]
class ListAlerts extends RackAtlasTool
{
    public function handle(Request $request): Response
    {
        $request->validate([
            'status' => ['nullable', 'in:open,resolved,all'],
            'server_id' => ['nullable', 'integer'],
        ]);

        $teams = $this->teamsPermitting($this->user($request), 'servers.view', $this->teamId($request));
        $status = $request->get('status') ?? 'open';

        $alerts = ServerAlert::query()
            ->whereIn('server_id', Server::query()->whereIn('team_id', $teams->modelKeys())->select('id'))
            ->when($request->get('server_id'), fn ($query, $id) => $query->where('server_id', $id))
            ->when($status === 'open', fn ($query) => $query->whereNull('resolved_at'))
            ->when($status === 'resolved', fn ($query) => $query->whereNotNull('resolved_at'))
            ->with('server:id,name')
            ->latest('opened_at')
            ->limit($this->limit($request))
            ->get();

        return Response::json(['alerts' => AlertResource::collection($alerts)->resolve()]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            ...$this->teamFilter($schema),
            'server_id' => $schema->integer()->description('Only alerts of this server.'),
            'status' => $schema->string()->enum(['open', 'resolved', 'all'])->default('open'),
            ...$this->limitField($schema),
        ];
    }
}
