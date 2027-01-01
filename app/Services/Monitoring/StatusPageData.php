<?php

namespace App\Services\Monitoring;

use App\Models\Monitor;
use App\Models\MonitorCheck;
use App\Models\MonitorDay;
use Illuminate\Database\Eloquent\Collection as EloquentCollection;
use Illuminate\Support\Collection;

/**
 * What a status page may say about monitors. Their targets and error messages stay private.
 */
class StatusPageData
{
    /** Single checks drawn in the bar of one monitor, as on the list of monitors. */
    public const RECENT = 40;

    /**
     * @param  EloquentCollection<int, Monitor>  $monitors
     * @return array<int, array{id: int, name: string, status: string, uptime: float|null, uptime_30: float|null, response_ms: int|null, days: array<int, array{day: string, uptime: float|null, checks: int, failed: int}>, uptime_recent: float|null, recent: array<int, array{day: string, uptime: int, response_ms: int|null}>}>
     */
    public function monitors(EloquentCollection $monitors): array
    {
        $dates = collect(range(MonitorDay::KEEP_DAYS - 1, 0))->map(fn (int $ago) => now()->subDays($ago)->toDateString());
        $history = MonitorDay::query()
            ->whereIn('monitor_id', $monitors->pluck('id'))
            ->where('day', '>=', $dates->first())
            ->toBase()
            ->get()
            ->groupBy('monitor_id');

        $monitors->load(['checks' => fn ($query) => $query->latest('checked_at')->latest('id')->limit(self::RECENT)]);

        return $monitors->map(function (Monitor $monitor) use ($dates, $history) {
            // A date may come back from the database with a time.
            $days = $history->get($monitor->id, collect())->keyBy(fn (object $day) => substr($day->day, 0, 10));
            $recent = $days->filter(fn (object $day, string $date) => $date >= $dates[MonitorDay::KEEP_DAYS - 30]);

            return [
                'id' => $monitor->id,
                'name' => $monitor->name,
                'status' => $monitor->is_active ? $monitor->status : 'paused',
                'uptime' => $this->share($days),
                'uptime_30' => $this->share($recent),
                'response_ms' => $monitor->response_ms,
                'days' => $dates->map(fn (string $date) => [
                    'day' => $date,
                    'uptime' => $this->share($days->only($date)),
                    'checks' => (int) ($days->get($date)?->checks ?? 0),
                    'failed' => (int) (($days->get($date)?->checks ?? 0) - ($days->get($date)?->up ?? 0)),
                ])->all(),
                'uptime_recent' => $monitor->checks->isEmpty() ? null : round($monitor->checks->where('is_up', true)->count() / $monitor->checks->count() * 100, 2),
                // Oldest first, as the bar is read.
                'recent' => $monitor->checks->reverse()->values()->map(fn (MonitorCheck $check) => [
                    'day' => $check->checked_at->toIso8601String(),
                    'uptime' => $check->is_up ? 100 : 0,
                    'response_ms' => $check->response_ms,
                ])->all(),
            ];
        })->values()->all();
    }

    /**
     * @param  Collection<string, object>  $days
     */
    private function share(Collection $days): ?float
    {
        $checks = $days->sum('checks');

        return $checks ? round($days->sum('up') / $checks * 100, 2) : null;
    }
}
