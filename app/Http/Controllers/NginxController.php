<?php

namespace App\Http\Controllers;

use App\Models\Server;
use App\Models\Team;
use App\Services\Metrics\MetricsReport;
use App\Services\Nginx\NginxLoadReport;
use App\Services\Nginx\NginxReport;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Gate;
use Inertia\Inertia;
use Inertia\Response;

class NginxController extends Controller
{
    /**
     * The web servers of the team side by side; with ?server= everything about the nginx of one of them.
     * The data comes from the agent, so only its servers are listed.
     */
    public function index(Request $request): Response
    {
        $team = $request->user()->currentTeam();

        if ($team === null) {
            return Inertia::render('nginx/index', ['team' => null]);
        }

        $validated = $request->validate([
            'server' => ['nullable', 'integer'],
            'site' => ['nullable', 'string', 'max:100'],
            'view' => ['nullable', 'in:traffic,load'],
            'range' => ['nullable', 'in:'.implode(',', array_keys(MetricsReport::RANGES))],
        ]);

        $servers = $team->machines()->viaAgent()->orderBy('name')->get();
        $range = $validated['range'] ?? '24h';
        $site = $validated['site'] ?? null;
        $server = isset($validated['server']) ? $servers->firstWhere('id', (int) $validated['server']) : null;

        abort_if(isset($validated['server']) && $server === null, 404);
        $view = $validated['view'] ?? 'traffic';

        return Inertia::render('nginx/index', [
            'team' => $team->only('id', 'name'),
            'canManage' => $request->user()->can('permit', [$team, 'servers.edit']),
            'range' => $range,
            'ranges' => array_keys(MetricsReport::RANGES),
            'site' => $site,
            'view' => $view,
            'server' => $server === null ? null : [
                'id' => $server->id,
                'name' => $server->name,
                'enabled' => $server->has_nginx,
                'info' => $server->has_nginx ? $server->nginx_info : null,
                'agent_version' => $server->agent_version,
                'outdated' => $this->outdated($server),
            ],
            'servers' => $server === null ? $this->overview($team, $range) : [],
            'report' => $server?->has_nginx ? Inertia::defer(fn () => (new NginxReport($server, $range, $site))->build()) : null,
            'load' => $server?->has_nginx && $view === 'load' ? Inertia::defer(fn () => (new NginxLoadReport($server, $range))->build()) : null,
        ]);
    }

    /**
     * Switch the monitoring of nginx on or off. The agent learns it with the answer to its next report.
     */
    public function update(Request $request, Server $server): RedirectResponse
    {
        Gate::forUser($request->user())->authorize('permit', [$server->team, 'servers.edit']);
        abort_unless($server->isMachine() && $server->collectsViaAgent(), 404);

        $enabled = $request->validate(['enabled' => ['required', 'boolean']])['enabled'];

        $server->forceFill(['has_nginx' => $enabled, 'nginx_info' => null])->save();

        return back();
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function overview(Team $team, string $range): array
    {
        $servers = $team->machines()->viaAgent()->orderBy('name')->get();

        $sums = DB::table('nginx_samples')
            ->whereIn('server_id', $servers->pluck('id'))
            ->where('collected_at', '>=', MetricsReport::since($range)->toDateTimeString())
            ->groupBy('server_id')
            ->selectRaw('server_id, SUM(requests) AS requests, SUM(bytes) AS bytes, SUM(status_4xx) AS status_4xx, SUM(status_5xx) AS status_5xx')
            ->get()
            ->keyBy('server_id');

        return $servers->map(fn (Server $server) => [
            'id' => $server->id,
            'name' => $server->name,
            'enabled' => $server->has_nginx,
            'state' => $server->nginx_info['state'] ?? null,
            'error' => $server->has_nginx ? ($server->nginx_info['error'] ?? null) : null,
            'requests' => (int) ($sums[$server->id]->requests ?? 0),
            'bytes' => (int) ($sums[$server->id]->bytes ?? 0),
            'status_4xx' => (int) ($sums[$server->id]->status_4xx ?? 0),
            'status_5xx' => (int) ($sums[$server->id]->status_5xx ?? 0),
        ])->values()->all();
    }

    /**
     * Agents before 1.15 (and the Windows agent, versioned on its own) do not read nginx.
     */
    private function outdated(Server $server): bool
    {
        return $server->agent_version !== null && version_compare($server->agent_version, '1.15.0', '<');
    }
}
