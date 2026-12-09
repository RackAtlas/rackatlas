<?php

namespace App\Mcp\Tools;

use App\Http\Resources\V1\ServiceResource;
use App\Models\Server;
use App\Models\ServerService;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Validation\Rule;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;

#[Description('The systemd services (applications) of the servers and their state. With "unit" and "server_id" the last journal of that unit the agent sent is included too.')]
class ListApplications extends RackAtlasTool
{
    public function handle(Request $request): Response
    {
        $request->validate([
            'server_id' => ['nullable', 'integer'],
            'status' => ['nullable', Rule::in(ServerService::STATUSES)],
            'unit' => ['nullable', 'string', 'max:255'],
        ]);

        $teams = $this->teamsPermitting($this->user($request), 'applications.view', $this->teamId($request));
        $withJournal = $request->get('unit') && $request->get('server_id');

        $services = ServerService::query()
            ->whereIn('server_id', Server::query()->whereIn('team_id', $teams->modelKeys())->select('id'))
            ->when($request->get('server_id'), fn ($query, $id) => $query->where('server_id', $id))
            ->when($request->get('unit'), fn ($query, $unit) => $query->where('unit', 'like', '%'.$unit.'%'))
            ->with('server:id,name')
            ->orderBy('server_id')
            ->orderBy('unit')
            ->get()
            ->when($request->get('status'), fn ($all, $status) => $all->filter(fn (ServerService $service) => $service->status() === $status))
            ->take($this->limit($request, self::MAX_LIMIT))
            ->map(fn (ServerService $service) => [
                ...(new ServiceResource($service))->resolve(),
                ...($withJournal ? [
                    'journal' => $service->journal,
                    'journal_updated_at' => $service->journal_updated_at?->toIso8601String(),
                ] : []),
            ])
            ->values();

        return Response::json(['applications' => $services]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            ...$this->teamFilter($schema),
            'server_id' => $schema->integer()->description('Only services of this server.'),
            'status' => $schema->string()->enum(ServerService::STATUSES)->description('Only services in this state.'),
            'unit' => $schema->string()->description('Part of the unit name, for example "nginx".'),
            ...$this->limitField($schema, self::MAX_LIMIT),
        ];
    }
}
