<?php

namespace App\Mcp\Tools;

use App\Models\Document;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;

#[Description('The pages of documentation of your teams (server overviews, services, procedures, ...), without their content. Read one with get-document.')]
class ListDocuments extends RackAtlasTool
{
    public function handle(Request $request): Response
    {
        $request->validate([
            'server_id' => ['nullable', 'integer'],
            'search' => ['nullable', 'string', 'max:200'],
        ]);

        $teams = $this->teamsPermitting($this->user($request), 'docs.view', $this->teamId($request))->keyBy('id');

        $documents = Document::query()
            ->whereIn('team_id', $teams->keys())
            ->when($request->get('server_id'), fn ($query, $id) => $query->where('server_id', $id))
            ->when($request->get('search'), fn ($query, $search) => $query->where(fn ($query) => $query
                ->where('title', 'like', '%'.$search.'%')
                ->orWhere('subject', 'like', '%'.$search.'%')))
            ->with('server:id,name')
            ->latest('updated_at')
            ->limit($this->limit($request, self::MAX_LIMIT))
            ->get()
            ->map(fn (Document $document) => [
                'id' => $document->id,
                'title' => $document->title,
                'subject' => $document->subject,
                'template' => $document->template,
                'status' => $document->status->value,
                'team' => $teams[$document->team_id]->name,
                'server_id' => $document->server_id,
                'server_name' => $document->server?->name,
                'reviewed_at' => $document->reviewed_at?->toIso8601String(),
                'updated_at' => $document->updated_at?->toIso8601String(),
            ]);

        return Response::json(['documents' => $documents]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            ...$this->teamFilter($schema),
            'server_id' => $schema->integer()->description('Only pages about this server.'),
            'search' => $schema->string()->description('Text in the title or the subject.'),
            ...$this->limitField($schema, self::MAX_LIMIT),
        ];
    }
}
