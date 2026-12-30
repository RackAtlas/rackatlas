<?php

namespace App\Http\Controllers;

use App\Models\Server;
use App\Services\Metrics\MetricsReport;
use App\Services\Network\NetworkFleetReport;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class NetworkController extends Controller
{
    /**
     * The network of the current team: all servers side by side (the default) or the detail of one
     * server with traffic per interface, TCP health, connections and listening ports. Only servers
     * with the agent send this detail.
     */
    public function index(Request $request): Response|RedirectResponse
    {
        $team = $request->user()->currentTeam();

        if ($team === null) {
            return Inertia::render('network', ['team' => null]);
        }

        $validated = $request->validate([
            'server' => ['nullable', 'string', 'regex:/^(all|\d+)$/'],
            'range' => ['nullable', 'in:'.implode(',', array_keys(MetricsReport::RANGES))],
        ]);

        $servers = $team->machines()->orderBy('name')->get(['id', 'name', 'status', 'agent_version', 'last_seen_at', 'network_info']);
        $range = $validated['range'] ?? '24h';
        $requested = $validated['server'] ?? 'all';

        if ($requested === 'all' && $servers->isNotEmpty()) {
            return Inertia::render('network', [
                'team' => $team->only('id', 'name'),
                'servers' => $servers->map(fn (Server $s) => ['id' => $s->id, 'name' => $s->name])->values(),
                'server' => null,
                'range' => $range,
                'ranges' => array_keys(MetricsReport::RANGES),
                'report' => null,
                'fleet' => Inertia::defer(fn () => (new NetworkFleetReport($servers, $range))->build()),
            ]);
        }

        /** @var Server|null $server */
        $server = $servers->firstWhere('id', (int) $requested) ?? $servers->first();

        // One server has one page, which shows its metrics and network together.
        if ($server !== null) {
            return to_route('servers.show', ['server' => $server->id, 'range' => $range]);
        }

        return Inertia::render('network', [
            'team' => $team->only('id', 'name'),
            'servers' => [],
            'range' => $range,
            'ranges' => array_keys(MetricsReport::RANGES),
        ]);
    }
}
