<?php

namespace App\Services\Metrics;

use App\Models\ServerMetric;
use App\Models\ServerMetricDisk;
use Carbon\CarbonInterface;
use Illuminate\Database\Query\Builder;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * The minute samples summed up per server and hour, so the charts of a week or a month read some
 * hundreds of rows per server instead of tens of thousands.
 *
 * Reports read through {@see source()}, which gives rows of the same shape for every range: short
 * ranges straight from the samples, long ranges from the summaries plus the hours not summed up yet.
 * The names of the columns say how to merge them: `*_sum` and `*_count` are added up, `*_max` and
 * `*_min` keep the extreme.
 */
class HourlyRollup
{
    public const METRICS = 'server_metric_hours';

    public const DISKS = 'server_metric_disk_hours';

    public const NETWORK = 'server_network_hours';

    public const INTERFACES = 'server_network_interface_hours';

    private const TABLES = [self::METRICS, self::DISKS, self::NETWORK, self::INTERFACES];

    private const HOUR = 3600;

    /** An hour is summed up this long after it ended, so every report of it is stored by then. */
    private const SETTLE_MINUTES = 5;

    /**
     * Rows with `server_id`, `bucket`, the key of the table (mount or interface) and its summed columns.
     * With a bucket of an hour or more `$since` has to be the start of an hour.
     *
     * @param  array<int, int|string>  $serverIds
     */
    public static function source(string $table, array $serverIds, CarbonInterface $since, int $bucket): Builder
    {
        [, $time, $server] = self::definition($table);

        if ($bucket < self::HOUR) {
            return self::aggregate($table, $bucket)
                ->whereIn($server, $serverIds)
                ->where($time, '>=', $since->toDateTimeString());
        }

        $last = DB::table($table)->max('bucket');
        $tailFrom = $since->toDateTimeString();

        if ($last !== null) {
            $tailFrom = max($tailFrom, self::dateTime((int) $last + self::HOUR));
        }

        $tail = self::aggregate($table, self::HOUR)
            ->whereIn($server, $serverIds)
            ->where($time, '>=', $tailFrom);

        if ($last === null) {
            return $tail;
        }

        return DB::table($table)
            ->select(self::columns($table))
            ->whereIn('server_id', $serverIds)
            // The upper limit keeps hours summed up in the meantime from being counted twice.
            ->whereBetween('bucket', [self::shifted($since), (int) $last])
            ->unionAll($tail);
    }

    /**
     * Like {@see source()} in whole hours, but for a range with any start and end (both included): the
     * hours that lie whole in the range come from the summaries, the rest at both ends from the samples.
     *
     * @param  array<int, int|string>  $serverIds
     */
    public static function between(string $table, array $serverIds, CarbonInterface $from, CarbonInterface $to): Builder
    {
        [, $time, $server] = self::definition($table);

        $samples = fn (): Builder => self::aggregate($table, self::HOUR)->whereIn($server, $serverIds);
        $last = DB::table($table)->max('bucket');

        // The first whole hour of the range and the end of the last one that is summed up.
        $start = intdiv(self::shifted($from) + self::HOUR - 1, self::HOUR) * self::HOUR;
        $end = $last === null ? $start : min(intdiv(self::shifted($to) + 1, self::HOUR) * self::HOUR, (int) $last + self::HOUR);

        if ($end <= $start) {
            return $samples()->whereBetween($time, [$from->toDateTimeString(), $to->toDateTimeString()]);
        }

        $head = $samples()
            ->where($time, '>=', $from->toDateTimeString())
            ->where($time, '<', self::dateTime($start));

        $tail = $samples()
            ->where($time, '>=', self::dateTime($end))
            ->where($time, '<=', $to->toDateTimeString());

        return DB::table($table)
            ->select(self::columns($table))
            ->whereIn('server_id', $serverIds)
            ->whereBetween('bucket', [$start, $end - self::HOUR])
            ->unionAll($head)
            ->unionAll($tail);
    }

    /**
     * Sum up every finished hour that is not summed up yet and forget the hours older than the samples.
     *
     * @return int Number of rows written.
     */
    public function roll(): int
    {
        $until = now()->subMinutes(self::SETTLE_MINUTES)->startOfHour();
        $expired = self::shifted(now()->subDays(ServerMetric::RETENTION_DAYS + 1));
        $written = 0;

        foreach (self::TABLES as $table) {
            DB::table($table)->where('bucket', '<', $expired)->delete();

            $last = DB::table($table)->max('bucket');

            if ($last !== null) {
                $from = Carbon::parse(self::dateTime((int) $last + self::HOUR));
            } else {
                $oldest = DB::table(self::definition($table)[0])->min('collected_at');

                if ($oldest === null) {
                    continue;
                }

                $from = Carbon::parse($oldest)->startOfHour();
            }

            $written += $this->insert($table, $from, $until);
        }

        return $written;
    }

    /**
     * Sum up the hours of some servers again, after their samples were changed.
     *
     * @param  array<int, int|string>  $serverIds
     */
    public function rebuild(array $serverIds): void
    {
        foreach (self::TABLES as $table) {
            $last = DB::table($table)->max('bucket');

            if ($last === null) {
                continue;
            }

            $oldest = DB::table(self::definition($table)[0])->whereIn('server_id', $serverIds)->min('collected_at');

            DB::transaction(function () use ($table, $serverIds, $last, $oldest) {
                DB::table($table)->whereIn('server_id', $serverIds)->delete();

                if ($oldest !== null) {
                    $until = Carbon::parse(self::dateTime((int) $last + self::HOUR));

                    $this->insert($table, Carbon::parse($oldest)->startOfHour(), $until, $serverIds);
                }
            });
        }
    }

    /**
     * A day at a time, so the first run over a month of samples never holds one huge statement.
     *
     * @param  array<int, int|string>|null  $serverIds
     */
    private function insert(string $table, CarbonInterface $from, CarbonInterface $until, ?array $serverIds = null): int
    {
        [, $time, $server] = self::definition($table);
        $written = 0;

        while ($from->lt($until)) {
            $to = $from->copy()->addDay()->min($until);

            $query = self::aggregate($table, self::HOUR)
                ->where($time, '>=', $from->toDateTimeString())
                ->where($time, '<', $to->toDateTimeString())
                ->when($serverIds !== null, fn (Builder $query) => $query->whereIn($server, $serverIds));

            $written += DB::table($table)->insertUsing(self::columns($table), $query);
            $from = $to;
        }

        return $written;
    }

    /**
     * The samples grouped by server, bucket and key.
     */
    private static function aggregate(string $table, int $bucket): Builder
    {
        [, $time, $server, $key, $columns] = self::definition($table);

        $epoch = MetricsReport::epoch($time);
        $query = match ($table) {
            self::METRICS => DB::table('server_metrics'),
            self::DISKS => ServerMetricDisk::onlyMonitored(DB::table('server_metric_disks as d'), 'd.mount', 'd.device', 'd.total_bytes')
                ->join('server_metrics as m', 'm.id', '=', 'd.server_metric_id'),
            self::NETWORK => DB::table('server_network_samples'),
            self::INTERFACES => DB::table('server_network_interfaces as i')
                ->join('server_network_samples as s', 's.id', '=', 'i.server_network_sample_id'),
        };

        $query->selectRaw("{$server} AS server_id")
            ->selectRaw("({$epoch}) - (({$epoch}) % {$bucket}) AS bucket");

        if ($key !== null) {
            $query->selectRaw($key);
        }

        foreach ($columns as $name => $expression) {
            $query->selectRaw("{$expression} AS {$name}");
        }

        return $query->groupByRaw(implode(', ', array_filter([$server, 'bucket', $key])));
    }

    /**
     * @return array<int, string>
     */
    private static function columns(string $table): array
    {
        [, , , $key, $columns] = self::definition($table);

        return [
            'server_id',
            'bucket',
            ...($key === null ? [] : [substr($key, strpos($key, '.') + 1)]),
            ...array_keys($columns),
        ];
    }

    /**
     * @return array{0: string, 1: string, 2: string, 3: string|null, 4: array<string, string>} The table
     *                                                                                          with the times of the samples, the time column, the server column, the key and the columns.
     */
    private static function definition(string $table): array
    {
        return match ($table) {
            self::METRICS => ['server_metrics', 'collected_at', 'server_id', null, self::metricColumns()],
            self::DISKS => ['server_metrics', 'm.collected_at', 'm.server_id', 'd.mount', [
                'pct_sum' => 'SUM(d.used_bytes * 100.0 / NULLIF(d.total_bytes, 0))',
                'pct_count' => 'COUNT(NULLIF(d.total_bytes, 0))',
                'used_sum' => 'SUM(d.used_bytes)',
                'used_max' => 'MAX(d.used_bytes)',
                'total_max' => 'MAX(d.total_bytes)',
            ]],
            self::NETWORK => ['server_network_samples', 'collected_at', 'server_id', null, self::networkColumns()],
            self::INTERFACES => ['server_network_samples', 's.collected_at', 's.server_id', 'i.name', [
                'samples_count' => 'COUNT(*)',
                'rx_sum' => 'SUM(i.rx_bps)',
                'rx_max' => 'MAX(i.rx_bps)',
                'tx_sum' => 'SUM(i.tx_bps)',
                'tx_max' => 'MAX(i.tx_bps)',
                'rx_pps_sum' => 'SUM(i.rx_pps)',
                'tx_pps_sum' => 'SUM(i.tx_pps)',
                'errors_sum' => 'SUM(i.errors)',
                'drops_sum' => 'SUM(i.drops)',
            ]],
        };
    }

    /**
     * @return array<string, string>
     */
    private static function metricColumns(): array
    {
        $ram = 'memory_used * 100.0 / NULLIF(memory_total, 0)';
        $swap = 'CASE WHEN swap_total > 0 THEN swap_used * 100.0 / swap_total END';
        $boot = MetricsReport::epoch('collected_at').' - uptime_seconds';

        return [
            'samples_count' => 'COUNT(*)',
            'cpu_sum' => 'SUM(cpu_percent)',
            'cpu_count' => 'COUNT(cpu_percent)',
            'cpu_max' => 'MAX(cpu_percent)',
            'ram_sum' => "SUM({$ram})",
            'ram_count' => "COUNT({$ram})",
            'ram_max' => "MAX({$ram})",
            'ram_bytes_sum' => 'SUM(memory_used)',
            'swap_sum' => "SUM({$swap})",
            'swap_count' => "COUNT({$swap})",
            'net_rx_sum' => 'SUM(net_rx_bps)',
            'net_rx_count' => 'COUNT(net_rx_bps)',
            'net_rx_max' => 'MAX(net_rx_bps)',
            'net_tx_sum' => 'SUM(net_tx_bps)',
            'net_tx_count' => 'COUNT(net_tx_bps)',
            'net_tx_max' => 'MAX(net_tx_bps)',
            'load_1_sum' => 'SUM(load_1)',
            'load_5_sum' => 'SUM(load_5)',
            'load_15_sum' => 'SUM(load_15)',
            'cores_max' => 'MAX(cpu_cores)',
            'boot_min' => "MIN({$boot})",
            'boot_max' => "MAX({$boot})",
        ];
    }

    /**
     * @return array<string, string>
     */
    private static function networkColumns(): array
    {
        $columns = ['samples_count' => 'COUNT(*)'];

        foreach (['established', 'time_wait'] as $name) {
            $columns["{$name}_sum"] = "SUM(tcp_{$name})";
            $columns["{$name}_count"] = "COUNT(tcp_{$name})";
            $columns["{$name}_max"] = "MAX(tcp_{$name})";
        }

        foreach (['attempt_fails', 'estab_resets', 'active_opens', 'passive_opens'] as $name) {
            $columns["{$name}_sum"] = "SUM(tcp_{$name})";
            $columns["{$name}_count"] = "COUNT(tcp_{$name})";
        }

        return $columns + [
            'close_wait_max' => 'MAX(tcp_close_wait)',
            'syn_recv_max' => 'MAX(tcp_syn_recv)',
            'retrans_sum' => 'SUM(tcp_retrans_segs)',
            'out_sum' => 'SUM(tcp_out_segs)',
            'retrans_pct_max' => 'MAX(tcp_retrans_segs * 100.0 / NULLIF(tcp_out_segs, 0))',
            'conntrack_pct_max' => 'MAX(conntrack_count * 100.0 / NULLIF(conntrack_max, 0))',
        ];
    }

    /** A time of the application as the seconds the SQL of {@see MetricsReport::epoch()} gives for it. */
    private static function shifted(CarbonInterface $time): int
    {
        return (int) strtotime($time->toDateTimeString().' UTC');
    }

    private static function dateTime(int $shifted): string
    {
        return gmdate('Y-m-d H:i:s', $shifted);
    }
}
