<?php

namespace App\Mcp\Tools;

use App\Models\Server;
use App\Models\Team;
use App\Models\User;
use Illuminate\Contracts\JsonSchema\JsonSchema;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\JsonSchema\Types\Type;
use Laravel\Mcp\Request;
use Laravel\Mcp\Server\Tool;

/**
 * The shared part of the tools of the MCP server. A tool sees what the signed-in user sees in the app:
 * only the teams the user belongs to, and in every team only the parts the user has a permission for.
 * Tools only read the database: they never connect to a server (no SSH), see McpServerTest.
 */
abstract class RackAtlasTool extends Tool
{
    /** The most rows a list returns, so one answer never floods the context of the model. */
    protected const MAX_LIMIT = 200;

    /**
     * Every tool only reads: it changes nothing in the app and nothing on the servers.
     *
     * @return array<string, mixed>
     */
    public function annotations(): array
    {
        return [
            'readOnlyHint' => true,
            'destructiveHint' => false,
            'idempotentHint' => true,
            ...parent::annotations(),
        ];
    }

    protected function user(Request $request): User
    {
        /** @var User $user */
        $user = $request->user();

        return $user;
    }

    /**
     * The teams of the user in which the user has the permission, as "logs.view". With a team id only that team.
     *
     * @return Collection<int, Team>
     */
    protected function teamsPermitting(User $user, string $ability, ?int $teamId = null): Collection
    {
        return $user->teams()
            ->when($teamId, fn ($query, int $id) => $query->whereKey($id))
            ->orderBy('name')
            ->get()
            ->filter(fn (Team $team) => $team->permits($user, $ability))
            ->values();
    }

    /**
     * A server the user may look at with the permission, or null when it does not exist or is out of reach.
     * Both cases look the same, so nobody learns about the servers of other teams.
     */
    protected function serverPermitting(User $user, int $serverId, string $ability): ?Server
    {
        $server = Server::query()
            ->whereIn('team_id', $user->teams()->select('teams.id'))
            ->find($serverId);

        return $server !== null && $server->team->permits($user, $ability) ? $server : null;
    }

    protected function limit(Request $request, int $default = 50): int
    {
        return max(1, min(self::MAX_LIMIT, (int) ($request->get('limit') ?? $default)));
    }

    /**
     * @return array<string, Type>
     */
    protected function teamFilter(JsonSchema $schema): array
    {
        return [
            'team_id' => $schema->integer()->description('Only this team (see list-teams). All your teams when omitted.'),
        ];
    }

    /**
     * @return array<string, Type>
     */
    protected function limitField(JsonSchema $schema, int $default = 50): array
    {
        return [
            'limit' => $schema->integer()->min(1)->max(self::MAX_LIMIT)->default($default)->description('The most rows to return.'),
        ];
    }

    protected function teamId(Request $request): ?int
    {
        $teamId = $request->get('team_id');

        return $teamId === null ? null : (int) $teamId;
    }
}
