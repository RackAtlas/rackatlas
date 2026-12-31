<?php

namespace App\Services\Nginx;

use App\Models\NginxTop;
use App\Models\Server;
use App\Services\Metrics\MetricsReport;
use Carbon\CarbonInterface;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Facades\DB;

/**
 * The numbers behind the nginx page of one server: traffic over time, the sites and the most frequent values,
 * for the whole server or one site.
 */
class NginxReport
{
    private const TOP_ROWS = 15;

    private const SUMS = [
        'requests', 'bytes', 'status_2xx', 'status_3xx', 'status_4xx', 'status_5xx', 'bots', 'timed_requests', 'time_sum', 'slow',
    ];

    public function __construct(
        private readonly Server $server,
        private readonly string $range,
        private readonly ?string $site = null,
    ) {}

    /**
     * @return array<string, mixed>
     */
    public function build(): array
    {
        $bucket = MetricsReport::RANGES[$this->range][1];
        $since = MetricsReport::since($this->range);
        $points = $this->points($since, $bucket);

        return [
            'range' => $this->range,
            'bucket_seconds' => $bucket,
            'points' => $points,
            'totals' => $this->totals($since),
            'sites' => $this->sites($since),
            'tops' => $this->tops($since),
            'has_data' => $points !== [],
            'generated_at' => now()->toIso8601String(),
        ];
    }

    /**
     * Requests and bytes per second in every bucket. The reports of one moment (one per site) share their
     * seconds, so the time of a bucket is summed over the moments and not over the rows.
     *
     * @return array<int, array<string, int|float|null>>
     */
    private function points(CarbonInterface $since, int $bucket): array
    {
        $epoch = MetricsReport::epoch('collected_at');

        // For one site its own values, otherwise those of the whole server.
        [$peak, $ips] = $this->site === null ? ['total_peak', 'total_ips'] : ['peak', 'ips'];

        $moments = $this->samples($since)
            ->groupBy('collected_at')
            ->selectRaw("({$epoch}) AS moment, MAX(seconds) AS seconds, MAX(connections) AS connections, MAX(time_max) AS time_max, MAX({$peak}) AS peak, MAX({$ips}) AS ips");

        foreach (self::SUMS as $column) {
            $moments->selectRaw("SUM({$column}) AS {$column}");
        }

        $query = DB::query()
            ->fromSub($moments, 'm')
            ->selectRaw("moment - (moment % {$bucket}) AS slot")
            ->selectRaw('SUM(seconds) AS seconds, MAX(connections) AS connections, MAX(time_max) AS time_max, MAX(peak) AS peak, MAX(ips) AS ips')
            ->groupByRaw('slot')
            ->orderBy('slot');

        foreach (self::SUMS as $column) {
            $query->selectRaw("SUM({$column}) AS {$column}");
        }

        return $query->get()->map(function ($row) {
            $seconds = max((int) $row->seconds, 1);
            $rate = fn (string $column): float => round((float) $row->{$column} / $seconds, 3);

            return [
                't' => (int) $row->slot + MetricsReport::offset((int) $row->slot),
                'requests' => $rate('requests'),
                'bytes' => (int) round((float) $row->bytes / $seconds),
                'status_2xx' => $rate('status_2xx'),
                'status_3xx' => $rate('status_3xx'),
                'status_4xx' => $rate('status_4xx'),
                'status_5xx' => $rate('status_5xx'),
                'bots' => $rate('bots'),
                'time_avg' => $row->timed_requests > 0 ? round((float) $row->time_sum / $row->timed_requests, 3) : null,
                'time_max' => $row->timed_requests > 0 ? round((float) $row->time_max, 3) : null,
                'connections' => $row->connections === null ? null : (int) $row->connections,
                'peak' => $row->peak === null ? null : (int) $row->peak,
                'ips' => $row->ips === null ? null : (int) $row->ips,
            ];
        })->all();
    }

    /**
     * @return array<string, int|float|null>
     */
    private function totals(CarbonInterface $since): array
    {
        [$peak, $ips] = $this->site === null ? ['total_peak', 'total_ips'] : ['peak', 'ips'];
        $query = $this->samples($since)->selectRaw("MAX(time_max) AS time_max, MAX({$peak}) AS peak, MAX({$ips}) AS ips");

        foreach (self::SUMS as $column) {
            $query->selectRaw("SUM({$column}) AS {$column}");
        }

        $row = $query->first();
        $totals = [];

        foreach (self::SUMS as $column) {
            $totals[$column] = (int) ($row->{$column} ?? 0);
        }

        $timed = $totals['timed_requests'];

        return [
            ...$totals,
            'peak' => $row->peak === null ? null : (int) $row->peak,
            'ips' => $row->ips === null ? null : (int) $row->ips,
            'time_avg' => $timed > 0 ? round((float) $row->time_sum / $timed, 3) : null,
            'time_max' => $timed > 0 ? round((float) $row->time_max, 3) : null,
        ];
    }

    /**
     * Every site of the server, whichever one is picked.
     *
     * @return array<int, array<string, int|float|string|null>>
     */
    private function sites(CarbonInterface $since): array
    {
        return DB::table('nginx_samples')
            ->where('server_id', $this->server->id)
            ->where('collected_at', '>=', $since->toDateTimeString())
            ->where('site', '!=', '')
            ->groupBy('site')
            ->selectRaw('site, SUM(requests) AS requests, SUM(bytes) AS bytes, SUM(status_4xx) AS status_4xx, SUM(status_5xx) AS status_5xx')
            ->selectRaw('SUM(timed_requests) AS timed_requests, SUM(time_sum) AS time_sum')
            ->orderByDesc('requests')
            ->limit(40)
            ->get()
            ->map(fn ($row) => [
                'site' => $row->site,
                'requests' => (int) $row->requests,
                'bytes' => (int) $row->bytes,
                'status_4xx' => (int) $row->status_4xx,
                'status_5xx' => (int) $row->status_5xx,
                'time_avg' => $row->timed_requests > 0 ? round((float) $row->time_sum / $row->timed_requests, 3) : null,
            ])
            ->all();
    }

    /**
     * The values are kept per hour, so the range starts at a whole hour here.
     *
     * @return array<string, array<int, array{value: string, site: string, requests: int, bytes: int}>>
     */
    private function tops(CarbonInterface $since): array
    {
        $tops = [];

        foreach (NginxParser::KINDS as $kind) {
            $tops[$kind] = NginxTop::query()
                ->where('server_id', $this->server->id)
                ->where('hour', '>=', $since->copy()->startOfHour()->toDateTimeString())
                ->where('kind', $kind)
                ->when($this->site !== null, fn ($query) => $query->where('site', $this->site))
                ->groupBy('value')
                ->selectRaw('value, MIN(site) AS site, SUM(requests) AS requests_total, SUM(bytes) AS bytes_total')
                ->orderByDesc('requests_total')
                ->limit(self::TOP_ROWS)
                ->toBase()
                ->get()
                ->map(fn ($row) => [
                    'value' => $row->value,
                    'site' => $row->site,
                    'requests' => (int) $row->requests_total,
                    'bytes' => (int) $row->bytes_total,
                ])
                ->all();
        }

        return $tops;
    }

    private function samples(CarbonInterface $since): Builder
    {
        return DB::table('nginx_samples')
            ->where('server_id', $this->server->id)
            ->where('collected_at', '>=', $since->toDateTimeString())
            ->when($this->site !== null, fn ($query) => $query->where('site', $this->site));
    }
}
