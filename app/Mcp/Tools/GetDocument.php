<?php

namespace App\Mcp\Tools;

use App\Models\Document;
use App\Support\DocumentTemplates;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;

#[Description('One page of documentation with all its answers and markdown sections.')]
class GetDocument extends RackAtlasTool
{
    public function handle(Request $request): Response
    {
        $request->validate(['document_id' => ['required', 'integer']]);

        $user = $this->user($request);
        $document = Document::query()
            ->whereIn('team_id', $user->teams()->select('teams.id'))
            ->with('team', 'server:id,name', 'creator:id,name', 'editor:id,name')
            ->find((int) $request->get('document_id'));

        if ($document === null || ! $document->team->permits($user, 'docs.view')) {
            return Response::error('No document with this id that you may see.');
        }

        $labels = collect(DocumentTemplates::all()[$document->template]['fields'] ?? [])->pluck('label', 'key');

        return Response::json([
            'id' => $document->id,
            'title' => $document->title,
            'subject' => $document->subject,
            'template' => $document->template,
            'status' => $document->status->value,
            'team' => $document->team->name,
            'server_id' => $document->server_id,
            'server_name' => $document->server?->name,
            'fields' => collect($document->fields ?? [])->map(fn ($value, $key) => [
                'key' => $key,
                'label' => $labels[$key] ?? $key,
                'value' => $value,
            ])->values(),
            'sections' => $document->sections ?? [],
            'created_by' => $document->creator?->name,
            'updated_by' => $document->editor?->name,
            'reviewed_at' => $document->reviewed_at?->toIso8601String(),
            'updated_at' => $document->updated_at?->toIso8601String(),
        ]);
    }

    public function schema(JsonSchema $schema): array
    {
        return [
            'document_id' => $schema->integer()->required()->description('The id of the page (see list-documents).'),
        ];
    }
}
