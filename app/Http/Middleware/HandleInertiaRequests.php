<?php

namespace App\Http\Middleware;

use App\Enums\PermissionLevel;
use App\Enums\ServerStatus;
use App\Http\Controllers\Admin\ImpersonationController;
use App\Http\Controllers\CurrentTeamController;
use App\Models\Server;
use App\Services\TurnstileVerifier;
use Illuminate\Http\Request;
use Inertia\Middleware;

class HandleInertiaRequests extends Middleware
{
    /**
     * The root template that's loaded on the first page visit.
     *
     * @see https://inertiajs.com/server-side-setup#root-template
     *
     * @var string
     */
    protected $rootView = 'app';

    /**
     * Pages that need the browser (xterm touches `window` and cannot be rendered by the SSR server).
     *
     * @var array<int, string>
     */
    protected $withoutSsr = ['terminal'];

    /**
     * Determines the current asset version.
     *
     * @see https://inertiajs.com/asset-versioning
     */
    public function version(Request $request): ?string
    {
        return parent::version($request);
    }

    /**
     * Define the props that are shared by default.
     *
     * @see https://inertiajs.com/shared-data
     *
     * @return array<string, mixed>
     */
    public function share(Request $request): array
    {
        $teams = $request->user()
            ? $request->user()->teams()->orderBy('name')->get()->map(fn ($team) => [
                'id' => $team->id,
                'name' => $team->name,
                'role' => $team->pivot->role,
            ])
            : collect();

        $currentTeamId = $request->session()->get(CurrentTeamController::SESSION_KEY);
        $currentTeam = $teams->firstWhere('id', $currentTeamId) ?? $teams->first();

        return [
            ...parent::share($request),
            'teams' => $teams->values(),
            'currentTeam' => $currentTeam,
            'name' => config('app.name'),
            'turnstile' => [
                'siteKey' => app(TurnstileVerifier::class)->enabled() ? config('services.turnstile.site_key') : null,
            ],
            'locale' => app()->getLocale(),
            'locales' => config('app.supported_locales'),
            'translations' => $this->translations(),
            'permissions' => fn () => $this->currentPermissions($request, $currentTeam['id'] ?? null),
            'navServers' => fn () => $this->navServers($request, $currentTeam['id'] ?? null),
            'impersonating' => fn () => $this->impersonating($request),
            'auth' => [
                'user' => $request->user(),
            ],
            'minAppVersion' => config('services.mobile.min_version'),
            'biometrics' => (bool) TrackDevice::current($request)?->biometrics_enabled,
            'sidebarOpen' => ! $request->hasCookie('sidebar_state') || $request->cookie('sidebar_state') === 'true',
        ];
    }

    /**
     * Every server of the current team with just enough state for the sidebar, the server header and
     * the command palette: a status dot and which tools make sense for it.
     *
     * @return array<int, array{id: int, name: string, type: string, host: string|null, level: string, problems: int, category: array{id: int, name: string, color: string|null}|null, ssh: bool, agent: bool, docker: bool}>
     */
    private function navServers(Request $request, ?int $teamId): array
    {
        $team = $teamId === null ? null : $request->user()?->teams()->whereKey($teamId)->first();

        if ($team === null || ! $request->user()->can('permit', [$team, 'servers.view'])) {
            return [];
        }

        return $team->servers()
            ->with('category:id,name,color')
            ->orderBy('name')
            ->get(['id', 'team_id', 'server_category_id', 'name', 'type', 'host', 'auth_type', 'uses_agent', 'has_docker', 'status', 'failed_units', 'in_maintenance'])
            ->map(fn (Server $server) => [
                'id' => $server->id,
                'name' => $server->name,
                'type' => $server->type->value,
                'host' => $server->host,
                'level' => $this->navLevel($server),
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
    private function navLevel(Server $server): string
    {
        return match (true) {
            $server->in_maintenance => 'maintenance',
            $server->status === ServerStatus::Offline => 'offline',
            ! empty($server->failed_units) => 'warning',
            $server->status === ServerStatus::Online => 'ok',
            default => 'unknown',
        };
    }

    /**
     * Who the signed-in administrator is working as, or null when this is the user's own session.
     *
     * @return array{name: string, email: string}|null
     */
    private function impersonating(Request $request): ?array
    {
        return $request->session()->has(ImpersonationController::SESSION_KEY) && $request->user() !== null
            ? $request->user()->only('name', 'email')
            : null;
    }

    /**
     * What the user may do in the current team, a level for every part of the app.
     *
     * @return array<string, string>|null
     */
    private function currentPermissions(Request $request, ?int $teamId): ?array
    {
        $team = $teamId === null ? null : $request->user()?->teams()->whereKey($teamId)->first();

        return $team === null
            ? null
            : array_map(fn (PermissionLevel $level) => $level->value, $team->permissionsOf($request->user()));
    }

    /**
     * The JSON translation lines of the active locale for the React side.
     *
     * @return array<string, string>|object
     */
    private function translations(): array|object
    {
        $path = lang_path(app()->getLocale().'.json');

        if (! is_file($path)) {
            return (object) [];
        }

        $lines = json_decode((string) file_get_contents($path), true) ?: [];

        // Validation, auth and password messages are only needed on the server.
        return array_filter(
            $lines,
            fn (string $key) => ! preg_match('/^(validation|auth|passwords)\./', $key),
            ARRAY_FILTER_USE_KEY,
        ) ?: (object) [];
    }
}
