<?php

namespace App\Services\Monitoring;

use App\Models\Monitor;
use App\Models\MonitorDay;
use App\Models\User;
use App\Notifications\MonitorStatusNotification;
use Throwable;

/**
 * Checks monitors, keeps the results and tells the team when one goes down or comes back.
 */
class MonitorRunner
{
    public function __construct(private readonly MonitorChecker $checker) {}

    /**
     * @param  iterable<Monitor>  $monitors
     */
    public function run(iterable $monitors): void
    {
        $monitors = collect($monitors)->keyBy('id');

        foreach ($this->checker->check($monitors) as $id => $result) {
            try {
                $this->record($monitors[$id], $result);
            } catch (Throwable $e) {
                // One broken monitor (deleted meanwhile, failing notification) must not stop the rest.
                report($e);
            }
        }
    }

    private function record(Monitor $monitor, CheckResult $result): void
    {
        $now = now();

        $monitor->checks()->create([
            'is_up' => $result->isUp,
            'response_ms' => $result->responseMs,
            'message' => $result->message,
            'checked_at' => $now,
        ]);

        MonitorDay::count($monitor->id, $result->isUp);

        $previous = $monitor->status;
        $failures = $result->isUp ? 0 : min($monitor->failures + 1, 60000);
        // Down only after the retries are used up, so a single hiccup wakes nobody.
        $status = $result->isUp ? 'up' : ($failures > $monitor->retries ? 'down' : $previous);

        $monitor->forceFill([
            'status' => $status,
            'failures' => $failures,
            'response_ms' => $result->responseMs,
            'message' => $result->message,
            'last_checked_at' => $now,
            'status_changed_at' => $status === $previous ? $monitor->status_changed_at : $now,
        ])->save();

        if ($status !== $previous && ($status === 'down' || $previous === 'down')) {
            $this->notify($monitor);
        }
    }

    private function notify(Monitor $monitor): void
    {
        $notification = new MonitorStatusNotification($monitor->id, $monitor->name, $monitor->status === 'up', $monitor->message);

        $monitor->team->members
            ->reject(fn (User $user) => $user->is_demo)
            ->filter(fn (User $user) => $monitor->team->permits($user, 'monitors.view') && $notification->via($user) !== [])
            ->each(fn (User $user) => $user->notify($notification));
    }
}
