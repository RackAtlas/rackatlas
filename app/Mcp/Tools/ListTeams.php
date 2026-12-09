<?php

namespace App\Mcp\Tools;

use App\Enums\PermissionLevel;
use App\Models\Team;
use Laravel\Mcp\Request;
use Laravel\Mcp\Response;
use Laravel\Mcp\Server\Attributes\Description;

#[Description('Your teams in RackAtlas, your role in each and what you may see there (permission level per part of the app: none, view or edit). Other tools only return data of parts where your level is at least "view".')]
class ListTeams extends RackAtlasTool
{
    public function handle(Request $request): Response
    {
        $user = $this->user($request);

        $teams = $user->teams()->withCount('servers')->orderBy('name')->get()->map(fn (Team $team) => [
            'id' => $team->id,
            'name' => $team->name,
            'role' => $team->pivot->role,
            'servers_count' => $team->servers_count,
            'permissions' => array_map(fn (PermissionLevel $level) => $level->value, $team->permissionsOf($user)),
        ]);

        return Response::json(['user' => ['id' => $user->id, 'name' => $user->name, 'email' => $user->email], 'teams' => $teams]);
    }
}
