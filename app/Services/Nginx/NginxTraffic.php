<?php

namespace App\Services\Nginx;

use App\Models\NginxTop;
use App\Models\Server;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

/**
 * The traffic of the last minutes compared with what is usual for the server. Used by the alerts and by the
 * load and attacks view, so both say the same.
 */
class NginxTraffic
{
    /** The minutes that count as "now". */
    public const WINDOW_MINUTES = 5;

    /** Days whose same time of day makes up the usual traffic. */
    private const BASELINE_DAYS = 7;

    public function __construct(private readonly Server $server) {}

    /**
     * @return array{requests: int, rps: float, errors: int}|null null when the server sent nothing lately
     */
    public function now(): ?array
    {
        return $this->between(now()->subMinutes(self::WINDOW_MINUTES), now());
    }

    /**
     * Requests per second usual at this time of day: the average of the same half an hour of the previous days.
     * A new server has no such days yet, then the last day without the last half hour is used. Null when there
     * is not enough history to say anything.
     */
    public function usualRps(): ?float
    {
        $days = [];

        for ($day = 1; $day <= self::BASELINE_DAYS; $day++) {
            $at = now()->subDays($day);
            $window = $this->between($at->copy()->subMinutes(30), $at->copy()->addMinutes(30));

            if ($window !== null) {
                $days[] = $window['rps'];
            }
        }

        if (count($days) >= 3) {
            return round(array_sum($days) / count($days), 3);
        }

        $recent = $this->between(now()->subDay(), now()->subMinutes(30), 3600);

        return $recent['rps'] ?? null;
    }

    /**
     * The most active address of this and the previous hour and its share of all requests.
     *
     * @return array{ip: string, requests: int, share: float}|null
     */
    public function busiestAddress(): ?array
    {
        $since = now()->subHour()->startOfHour();

        $top = NginxTop::query()
            ->where('server_id', $this->server->id)
            ->where('kind', 'ip')
            ->where('hour', '>=', $since->toDateTimeString())
            ->whereNotIn('value', ['127.0.0.1', '::1'])
            ->groupBy('value')
            ->selectRaw('value, SUM(requests) AS total')
            ->orderByDesc('total')
            ->toBase()
            ->first();

        $all = (int) DB::table('nginx_samples')
            ->where('server_id', $this->server->id)
            ->where('collected_at', '>=', $since->toDateTimeString())
            ->sum('requests');

        if ($top === null || $all === 0) {
            return null;
        }

        return ['ip' => $top->value, 'requests' => (int) $top->total, 'share' => round(min($top->total / $all * 100, 100), 1)];
    }

    /**
     * @return array{requests: int, rps: float, errors: int}|null
     */
    private function between(CarbonInterface $from, CarbonInterface $to, int $minimumSeconds = 1): ?array
    {
        // One moment has a row per site, all with the same seconds.
        $moments = DB::table('nginx_samples')
            ->where('server_id', $this->server->id)
            ->where('collected_at', '>', $from->toDateTimeString())
            ->where('collected_at', '<=', $to->toDateTimeString())
            ->groupBy('collected_at')
            ->selectRaw('MAX(seconds) AS seconds, SUM(requests) AS requests, SUM(status_5xx) AS errors');

        $row = DB::query()->fromSub($moments, 'm')
            ->selectRaw('SUM(seconds) AS seconds, SUM(requests) AS requests, SUM(errors) AS errors')
            ->first();

        if ($row === null || (int) $row->seconds < $minimumSeconds) {
            return null;
        }

        return [
            'requests' => (int) $row->requests,
            'rps' => round((int) $row->requests / (int) $row->seconds, 3),
            'errors' => (int) $row->errors,
        ];
    }
}
