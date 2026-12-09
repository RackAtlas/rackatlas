<?php

namespace App\Mcp\Tools;

use App\Models\Server;
use App\Models\ServerLog;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;

#[Description('Errors and warnings collected from the logs of the servers, with the explanation of the AI model when there is one. Open (unresolved) entries by default, the newest first. Entries with source "files" are changes of watched files; list-file-changes with their log_id lists the files.')]
class ListLogs extends RackAtlasTool
{
    public function handle(Request $request): Response
    {
        $request->validate([
            'status' => ['nullable', 'in:open,resolved,all'],
            'server_id' => ['nullable', 'integer'],
            'level' => ['nullable', 'string', 'max:20'],
            'search' => ['nullable', 'string', 'max:200'],
        ]);

        $teams = $this->teamsPermitting($this->user($request), 'logs.view', $this->teamId($request));
        $status = $request->get('status') ?? 'open';

        $logs = ServerLog::query()
            ->whereIn('server_id', Server::query()->whereIn('team_id', $teams->modelKeys())->select('id'))
            ->when($request->get('server_id'), fn ($query, $id) => $query->where('server_id', $id))
            ->when($request->get('level'), fn ($query, $level) => $query->where('level', $level))
            ->when($request->get('search'), fn ($query, $search) => $query->where(fn ($query) => $query
                ->where('message', 'like', '%'.$search.'%')
                ->orWhere('source', 'like', '%'.$search.'%')))
            ->when($status === 'open', fn ($query) => $query->whereNull('resolved_at'))
            ->when($status === 'resolved', fn ($query) => $query->whereNotNull('resolved_at'))
            ->with('server:id,name')
            ->latest('occurred_at')
            ->limit($this->limit($request))
            ->get()
            ->map(fn (ServerLog $log) => [
                'id' => $log->id,
                'server_id' => $log->server_id,
                'server_name' => $log->server->name,
                'level' => $log->level,
                'source' => $log->source,
                'message' => $log->message,
                'count' => $log->count,
                'ai_summary' => $log->ai_summary,
                'occurred_at' => $log->occurred_at->toIso8601String(),
                'resolved_at' => $log->resolved_at?->toIso8601String(),
            ]);

        return Response::json(['logs' => $logs]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            ...$this->teamFilter($schema),
            'server_id' => $schema->integer()->description('Only entries of this server.'),
            'status' => $schema->string()->enum(['open', 'resolved', 'all'])->default('open'),
            'level' => $schema->string()->description('Only this level, for example "error" or "warning".'),
            'search' => $schema->string()->description('Text in the message or the source.'),
            ...$this->limitField($schema),
        ];
    }
}
