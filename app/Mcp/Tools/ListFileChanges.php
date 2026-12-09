<?php

namespace App\Mcp\Tools;

use App\Models\FileChange;
use App\Models\Server;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;

#[Description('Files that were added, modified or deleted in the watched directories of the servers, the newest first. Every scan that found changes is one log entry with source "files" (see list-logs); log_id gives only the files of that entry. A modified file shows the size, mode, owner and group before and after, and the SHA-256 of its content now.')]
class ListFileChanges extends RackAtlasTool
{
    public function handle(Request $request): Response
    {
        $request->validate([
            'server_id' => ['nullable', 'integer'],
            'log_id' => ['nullable', 'integer'],
            'kind' => ['nullable', 'in:'.implode(',', FileChange::KINDS)],
            'path' => ['nullable', 'string', 'max:500'],
            'status' => ['nullable', 'in:open,resolved,all'],
            'since' => ['nullable', 'date'],
        ]);

        $teams = $this->teamsPermitting($this->user($request), 'logs.view', $this->teamId($request));
        $status = $request->get('status') ?? 'all';

        $changes = FileChange::query()
            ->whereIn('server_id', Server::query()->whereIn('team_id', $teams->modelKeys())->select('id'))
            ->when($request->get('server_id'), fn ($query, $id) => $query->where('server_id', $id))
            ->when($request->get('log_id'), fn ($query, $id) => $query->where('server_log_id', $id))
            ->when($request->get('kind'), fn ($query, $kind) => $query->where('kind', $kind))
            ->when($request->get('path'), fn ($query, $path) => $query->where('path', 'like', '%'.$path.'%'))
            ->when($request->get('since'), fn ($query, $since) => $query->where('detected_at', '>=', $since))
            ->when($status === 'open', fn ($query) => $query->whereHas('log', fn ($query) => $query->whereNull('resolved_at')))
            ->when($status === 'resolved', fn ($query) => $query->whereHas('log', fn ($query) => $query->whereNotNull('resolved_at')))
            ->with(['server:id,name', 'log:id,resolved_at'])
            ->orderByDesc('detected_at')
            ->orderBy('path')
            ->limit($this->limit($request, 100))
            ->get()
            ->map(fn (FileChange $change) => [
                'id' => $change->id,
                'server_id' => $change->server_id,
                'server_name' => $change->server->name,
                'log_id' => $change->server_log_id,
                'kind' => $change->kind,
                'path' => $change->path,
                'size' => $change->size,
                'previous_size' => $change->previous_size,
                'mode' => $change->mode,
                'previous_mode' => $change->previous_mode,
                'owner' => $change->owner,
                'previous_owner' => $change->previous_owner,
                'group' => $change->group,
                'previous_group' => $change->previous_group,
                'sha256' => $change->sha256,
                'modified_at' => $change->modified_at?->toIso8601String(),
                'detected_at' => $change->detected_at->toIso8601String(),
                'resolved_at' => $change->log?->resolved_at?->toIso8601String(),
            ]);

        return Response::json(['file_changes' => $changes]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            ...$this->teamFilter($schema),
            'server_id' => $schema->integer()->description('Only changes on this server.'),
            'log_id' => $schema->integer()->description('Only the files of this log entry (source "files" in list-logs).'),
            'kind' => $schema->string()->enum(FileChange::KINDS)->description('Only added, modified or deleted files.'),
            'path' => $schema->string()->description('Text in the path, for example "/etc/" or ".php".'),
            'status' => $schema->string()->enum(['open', 'resolved', 'all'])->default('all')->description('Whether the log entry of the change is still open or was resolved.'),
            'since' => $schema->string()->description('Only changes detected at or after this time (ISO 8601).'),
            ...$this->limitField($schema, 100),
        ];
    }
}
