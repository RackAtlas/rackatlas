<?php

namespace App\Mcp\Tools;

use App\Models\DockerContainer;
use App\Models\Server;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;

#[Description('The Docker containers on the servers with their state, image, ports, CPU and memory. With "container_id" only that container, including its last collected logs.')]
class ListDockerContainers extends RackAtlasTool
{
    public function handle(Request $request): Response
    {
        $request->validate([
            'server_id' => ['nullable', 'integer'],
            'container_id' => ['nullable', 'integer'],
            'state' => ['nullable', 'string', 'max:20'],
        ]);

        $teams = $this->teamsPermitting($this->user($request), 'docker.view', $this->teamId($request));
        $single = $request->get('container_id') !== null;

        $containers = DockerContainer::query()
            ->whereIn('server_id', Server::query()->whereIn('team_id', $teams->modelKeys())->select('id'))
            ->when($request->get('container_id'), fn ($query, $id) => $query->whereKey($id))
            ->when($request->get('server_id'), fn ($query, $id) => $query->where('server_id', $id))
            ->when($request->get('state'), fn ($query, $state) => $query->where('state', $state))
            ->with('server:id,name')
            ->orderBy('server_id')
            ->orderBy('name')
            ->limit($this->limit($request, self::MAX_LIMIT))
            ->get()
            ->map(fn (DockerContainer $container) => [
                'id' => $container->id,
                'server_id' => $container->server_id,
                'server_name' => $container->server->name,
                'container_id' => $container->container_id,
                'name' => $container->name,
                'image' => $container->image,
                'state' => $container->state,
                'status' => $container->status,
                'ports' => $container->ports,
                'cpu_percent' => $container->cpu_percent,
                'memory_bytes' => $container->memory_bytes,
                'memory_limit_bytes' => $container->memory_limit_bytes,
                ...($single ? [
                    'logs' => $container->logs,
                    'logs_updated_at' => $container->logs_updated_at?->toIso8601String(),
                ] : []),
            ]);

        if ($single && $containers->isEmpty()) {
            return Response::error('No container with this id that you may see.');
        }

        return Response::json(['containers' => $containers]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            ...$this->teamFilter($schema),
            'server_id' => $schema->integer()->description('Only containers of this server.'),
            'container_id' => $schema->integer()->description('The "id" of one container from this list, to get its logs too.'),
            'state' => $schema->string()->description('Only containers in this state: running, exited, restarting, paused, created or dead.'),
            ...$this->limitField($schema, self::MAX_LIMIT),
        ];
    }
}
