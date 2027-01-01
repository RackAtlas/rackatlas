<?php

namespace App\Http\Controllers;

use App\Enums\PermissionLevel;
use App\Models\Team;
use App\Services\NavServerList;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class OtherTeamServersController extends Controller
{
    /**
     * The servers of the user's other teams, for the command palette to search in. Fetched when the
     * palette opens, so ordinary pages do not carry them.
     */
    public function __invoke(Request $request, NavServerList $servers): JsonResponse
    {
        $user = $request->user();
        $currentTeamId = $user->currentTeam()?->id;

        $teams = $user->teams()
            ->orderBy('name')
            ->get()
            ->reject(fn (Team $team) => $team->id === $currentTeamId)
            ->filter(fn (Team $team) => $user->can('permit', [$team, 'servers.view']))
            ->map(fn (Team $team) => [
                'id' => $team->id,
                'name' => $team->name,
                'permissions' => array_map(fn (PermissionLevel $level) => $level->value, $team->permissionsOf($user)),
                'servers' => $servers->for($team),
            ])
            ->values();

        return response()->json(['teams' => $teams]);
    }
}
