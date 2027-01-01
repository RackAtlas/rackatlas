<?php

namespace App\Http\Controllers;

use App\Http\Requests\MonitorRequest;
use App\Models\Monitor;
use App\Models\MonitorCheck;
use App\Models\MonitorDay;
use App\Services\Monitoring\MonitorRunner;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class MonitorController extends Controller
{
    /** Checks drawn in the bar of one monitor. */
    private const BAR = 40;

    public function index(Request $request): Response
    {
        $team = $request->user()->currentTeam();
        $since = now()->subDay();

        return Inertia::render('monitors/index', [
            'team' => $team?->only('id', 'name'),
            'canManage' => $team !== null && $request->user()->can('permit', [$team, 'monitors.edit']),
            'monitors' => $team
                ? $team->monitors()
                    ->with(['checks' => fn ($query) => $query->latest('checked_at')->latest('id')->limit(self::BAR)])
                    ->withCount([
                        'checks as checks_day' => fn ($query) => $query->where('checked_at', '>=', $since),
                        'checks as up_day' => fn ($query) => $query->where('checked_at', '>=', $since)->where('is_up', true),
                    ])
                    ->orderBy('name')
                    ->get()
                    ->map(fn (Monitor $monitor) => $this->present($monitor))
                : [],
        ]);
    }

    public function store(MonitorRequest $request, MonitorRunner $runner): RedirectResponse
    {
        $team = $request->user()->currentTeam();

        if ($team->monitors()->count() >= config('monitoring.max_per_team')) {
            return back()->withErrors(['name' => __('A team can have at most :max monitors.', ['max' => config('monitoring.max_per_team')])]);
        }

        // The first result is there right away, not only after the next run of cron.
        $runner->run([$team->monitors()->create($request->monitorAttributes())]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Monitor created.')]);

        return back();
    }

    public function update(MonitorRequest $request, Monitor $monitor): RedirectResponse
    {
        $monitor->fill($request->monitorAttributes());

        // A different target has no history of being up or down.
        if ($monitor->isDirty(['type', 'target', 'port', 'expected_status'])) {
            $monitor->checks()->delete();
            MonitorDay::query()->where('monitor_id', $monitor->id)->delete();
            $monitor->forceFill(['status' => 'pending', 'failures' => 0, 'response_ms' => null, 'message' => null, 'last_checked_at' => null, 'status_changed_at' => null]);
        }

        $monitor->save();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Monitor updated.')]);

        return back();
    }

    public function toggle(Monitor $monitor): RedirectResponse
    {
        $this->authorize('permit', [$monitor->team, 'monitors.edit']);

        $monitor->is_active = ! $monitor->is_active;
        $monitor->forceFill(['failures' => 0, 'last_checked_at' => null])->save();

        return back();
    }

    public function check(Monitor $monitor, MonitorRunner $runner): RedirectResponse
    {
        $this->authorize('permit', [$monitor->team, 'monitors.edit']);

        $runner->run([$monitor]);

        return back();
    }

    public function destroy(Monitor $monitor): RedirectResponse
    {
        $this->authorize('permit', [$monitor->team, 'monitors.edit']);

        $monitor->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Monitor deleted.')]);

        return back();
    }

    /**
     * @return array<string, mixed>
     */
    private function present(Monitor $monitor): array
    {
        return [
            ...$monitor->only('id', 'name', 'type', 'target', 'port', 'interval_minutes', 'timeout_seconds', 'retries', 'expected_status', 'is_active', 'status', 'response_ms', 'message'),
            'tags' => $monitor->tags ?? [],
            'last_checked_at' => $monitor->last_checked_at?->toIso8601String(),
            'status_changed_at' => $monitor->status_changed_at?->toIso8601String(),
            'uptime_day' => $monitor->checks_day ? round($monitor->up_day / $monitor->checks_day * 100, 2) : null,
            // Oldest first, as the bar is read.
            'checks' => $monitor->checks->reverse()->values()->map(fn (MonitorCheck $check) => [
                'id' => $check->id,
                'is_up' => $check->is_up,
                'response_ms' => $check->response_ms,
                'message' => $check->message,
                'checked_at' => $check->checked_at->toIso8601String(),
            ]),
        ];
    }
}
