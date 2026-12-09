<?php

namespace App\Mcp\Tools;

use App\Http\Resources\V1\BackupResource;
use App\Models\Backup;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;

#[Description('The watched backups and how their last run went: when, with what result and size, and whether one is overdue.')]
class ListBackups extends RackAtlasTool
{
    public function handle(Request $request): Response
    {
        $teams = $this->teamsPermitting($this->user($request), 'backups.view', $this->teamId($request));

        $backups = Backup::query()
            ->whereIn('team_id', $teams->modelKeys())
            ->with('server:id,name')
            ->orderBy('name')
            ->get()
            ->map(fn (Backup $backup) => [
                ...(new BackupResource($backup))->resolve(),
                'notes' => $backup->notes,
            ])
            ->when($request->get('overdue_only'), fn ($all) => $all->where('overdue', true))
            ->values();

        return Response::json(['backups' => $backups]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            ...$this->teamFilter($schema),
            'overdue_only' => $schema->boolean()->description('Only backups that did not run in time.'),
        ];
    }
}
