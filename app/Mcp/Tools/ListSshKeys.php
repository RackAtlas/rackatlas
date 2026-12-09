<?php

namespace App\Mcp\Tools;

use App\Models\SshKey;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;

#[Description('The SSH keys the app logs in to the servers with: name, algorithm, fingerprint, public key and the servers that use each. Private keys are never returned.')]
class ListSshKeys extends RackAtlasTool
{
    public function handle(Request $request): Response
    {
        $teams = $this->teamsPermitting($this->user($request), 'ssh_keys.view', $this->teamId($request))->keyBy('id');

        $keys = SshKey::query()
            ->whereIn('team_id', $teams->keys())
            ->with('servers:id,name,ssh_key_id')
            ->orderBy('name')
            ->get()
            ->map(fn (SshKey $key) => [
                'id' => $key->id,
                'name' => $key->name,
                'team' => $teams[$key->team_id]->name,
                'algorithm' => $key->algorithm,
                'fingerprint' => $key->fingerprint,
                'public_key' => $key->public_key,
                'servers' => $key->servers->map->only('id', 'name')->values(),
            ]);

        return Response::json(['ssh_keys' => $keys]);
    }

    public function schema(JsonSchema $schema): array
    {
        return $this->teamFilter($schema);
    }
}
