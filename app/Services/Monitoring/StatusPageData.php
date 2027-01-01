<?php

namespace App\Services\Monitoring;

use App\Models\Monitor;
use App\Models\MonitorDay;
use Illuminate\Support\Collection;

/**
 * What a status page may say about monitors. Their targets and error messages stay private.
 */
class StatusPageData
{
    /**
     * @param  Collection<int, Monitor>  $monitors
     * @return array<int, array{id: int, name: string, status: string, uptime: float|null, uptime_30: float|null, response_ms: int|null, days: array<int, array{day: string, uptime: float|null}>}>
     */
    public function monitors(Collection $monitors): array
    {
        $dates = collect(range(MonitorDay::KEEP_DAYS - 1, 0))->map(fn (int $ago) => now()->subDays($ago)->toDateString());
        $history = MonitorDay::query()
            ->whereIn('monitor_id', $monitors->pluck('id'))
            ->where('day', '>=', $dates->first())
            ->toBase()
            ->get()
            ->groupBy('monitor_id');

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
