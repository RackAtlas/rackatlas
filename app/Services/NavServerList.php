<?php

namespace App\Services;

use App\Enums\ServerStatus;
use App\Models\Server;
use App\Models\Team;

class NavServerList
{
    /**
     * Every server of a team with just enough state for the sidebar, the server header and the
     * command palette: a status dot and which tools make sense for it.
     *
     * @return array<int, array{id: int, name: string, type: string, host: string|null, level: string, problems: int, category: array{id: int, name: string, color: string|null}|null, ssh: bool, agent: bool, docker: bool}>
     */
    public function for(Team $team): array
    {
        return $team->servers()
            ->with('category:id,name,color')
            ->orderBy('name')
            ->get(['id', 'team_id', 'server_category_id', 'name', 'type', 'host', 'auth_type', 'uses_agent', 'has_docker', 'status', 'failed_units', 'in_maintenance'])
            ->map(fn (Server $server) => [
                'id' => $server->id,
                'name' => $server->name,
                'type' => $server->type->value,
                'host' => $server->host,
                'level' => $this->level($server),
                'problems' => count($server->failed_units ?? []) + ($server->status === ServerStatus::Offline ? 1 : 0),
                'category' => $server->category?->only('id', 'name', 'color'),
                'ssh' => $server->hasSshAccess(),
                'agent' => $server->collectsViaAgent(),
                'docker' => (bool) $server->has_docker,
            ])
            ->values()
            ->all();
    }

    /**
     * A rough state for the status dot; the overview refines it with the metric thresholds.
     */
    private function level(Server $server): string
    {
        return match (true) {
            $server->in_maintenance => 'maintenance',
            $server->status === ServerStatus::Offline => 'offline',
            ! empty($server->failed_units) => 'warning',
            $server->status === ServerStatus::Online => 'ok',
            default => 'unknown',
        };
    }
}
