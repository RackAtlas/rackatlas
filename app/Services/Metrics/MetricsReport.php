<?php

namespace App\Services\Metrics;

use App\Models\Server;
use App\Models\ServerAlert;
use App\Models\ServerMetric;
use Carbon\CarbonInterface;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * The numbers behind the metrics page of one server: the history reduced to a fixed number of
 * points (so a month of data is as light as an hour), the current state and the incidents.
 */
class MetricsReport
{
    /**
     * Range in seconds and the size of one point in seconds.
     *
     * @var array<string, array{0: int, 1: int}>
     */
    public const RANGES = [
        '1h' => [3600, 60],
        '6h' => [21600, 300],
        '24h' => [86400, 900],
        '7d' => [604800, 3600],
        '30d' => [2592000, 21600],
    ];

    /** A gap larger than this between two boot times is a restart, not clock noise. */
    private const RESTART_TOLERANCE_SECONDS = 180;

    public function __construct(private readonly Server $server, private readonly string $range) {}

    /**
     * @return array<string, mixed>
     */
    public function build(): array
    {
        $bucket = self::RANGES[$this->range][1];
        $since = self::since($this->range);

        $points = $this->points($since, $bucket);
        $disks = $this->disks($since, $bucket);

        return [
            'range' => $this->range,
            'bucket_seconds' => $bucket,
            'points' => $points,
            'disks' => $disks,
            'forecast' => $this->forecast($disks),
            'traffic' => $this->traffic($points),
            'restarts' => $this->restarts($points),
            'availability' => $this->availability($since, $points),
            'incidents' => $this->incidents($since),
            'generated_at' => now()->toIso8601String(),
        ];
    }

    /**
     * The database keeps times as plain text in the time zone of the application, so the SQL below
     * yields seconds shifted by the offset of that zone. This is the shift to add to get real
     * unix time at that moment (it changes with daylight saving time).
     */
    public static function offset(int $shifted): int
    {
        return Carbon::createFromTimestampUTC($shifted)->shiftTimezone(config('app.timezone'))->timestamp - $shifted;
    }

    /**
     * SQL that turns a datetime column into unix seconds without depending on the time zone
     * of the database session.
     */
    public static function epoch(string $column): string
    {
        return DB::connection()->getDriverName() === 'sqlite'
            ? "CAST(strftime('%s', {$column}) AS INTEGER)"
            : "TIMESTAMPDIFF(SECOND, '1970-01-01 00:00:00', {$column})";
    }

    /**
     * Start of the range. Long ranges are read in whole hours, see {@see HourlyRollup}.
     */
    public static function since(string $range): CarbonInterface
    {
        [$length, $bucket] = self::RANGES[$range];
        $since = now()->subSeconds($length);

        return $bucket >= 3600 ? $since->startOfHour() : $since;
    }

    /**
     * SQL for the average of a column summed up with its count.
     */
    public static function average(string $name, ?string $count = null): string
    {
        $count ??= "{$name}_count";

        return "SUM({$name}_sum) * 1.0 / NULLIF(SUM({$count}), 0)";
    }

    /**
     * @return array<int, array<string, int|float|null>>
     */
    private function points(CarbonInterface $since, int $bucket): array
    {
        $query = DB::query()
            ->fromSub(HourlyRollup::source(HourlyRollup::METRICS, [$this->server->id], $since, $bucket), 'h')
            ->selectRaw("bucket - (bucket % {$bucket}) AS slot")
            ->selectRaw('SUM(samples_count) AS samples, MAX(cpu_max) AS cpu_max, MAX(ram_max) AS ram_max')
            ->selectRaw(self::average('cpu').' AS cpu_avg, '.self::average('ram').' AS ram_avg, '.self::average('swap').' AS swap')
            ->selectRaw(self::average('net_rx').' AS net_rx_avg, MAX(net_rx_max) AS net_rx_max, SUM(net_rx_sum) AS net_rx_sum')
            ->selectRaw(self::average('net_tx').' AS net_tx_avg, MAX(net_tx_max) AS net_tx_max, SUM(net_tx_sum) AS net_tx_sum');

        foreach (['load_1', 'load_5', 'load_15'] as $load) {
            $query->selectRaw(self::average($load, 'samples_count')." AS {$load}");
        }

        return $query
            ->selectRaw('MAX(cores_max) AS cores, MIN(boot_min) AS boot_min, MAX(boot_max) AS boot_max')
            ->groupByRaw('slot')
            ->orderBy('slot')
            ->get()
            ->map(fn ($row) => [
                't' => (int) $row->slot + self::offset((int) $row->slot),
                'samples' => (int) $row->samples,
                'cpu_avg' => $this->round($row->cpu_avg),
                'cpu_max' => $this->round($row->cpu_max),
                'ram_avg' => $this->round($row->ram_avg),
                'ram_max' => $this->round($row->ram_max),
                'swap' => $this->round($row->swap),
                'net_rx_avg' => $this->round($row->net_rx_avg, 0),
                'net_rx_max' => $this->round($row->net_rx_max, 0),
                'net_tx_avg' => $this->round($row->net_tx_avg, 0),
                'net_tx_max' => $this->round($row->net_tx_max, 0),
                'net_rx_sum' => $row->net_rx_sum === null ? null : (int) $row->net_rx_sum,
                'net_tx_sum' => $row->net_tx_sum === null ? null : (int) $row->net_tx_sum,
                'load_1' => $this->round($row->load_1, 2),
                'load_5' => $this->round($row->load_5, 2),
                'load_15' => $this->round($row->load_15, 2),
                'cores' => (int) $row->cores,
                'boot_min' => (int) $row->boot_min + self::offset((int) $row->slot),
                'boot_max' => (int) $row->boot_max + self::offset((int) $row->slot),
            ])
            ->all();
    }

    /**
     * Disk usage per mount point, one series per mount.
     *
     * @return array<string, array<int, array{t: int, pct: float|null, used: int, total: int}>>
     */
    private function disks(CarbonInterface $since, int $bucket): array
    {
        return DB::query()
            ->fromSub(HourlyRollup::source(HourlyRollup::DISKS, [$this->server->id], $since, $bucket), 'h')
            ->selectRaw("bucket - (bucket % {$bucket}) AS slot, mount")
            ->selectRaw(self::average('pct').' AS pct, MAX(used_max) AS used, MAX(total_max) AS total')
            ->groupByRaw('slot, mount')
            ->orderBy('slot')
            ->get()
            ->groupBy('mount')
            ->map(fn ($rows) => $rows->map(fn ($row) => [
                't' => (int) $row->slot + self::offset((int) $row->slot),
                'pct' => $this->round($row->pct),
                'used' => (int) $row->used,
                'total' => (int) $row->total,
            ])->values()->all())
            ->all();
    }

    /**
     * When will a disk be full if it keeps growing like in the selected range? A straight line
     * through the points, so it is a rough guide and only shown with at least a day of history.
     *
     * @param  array<string, array<int, array{t: int, pct: float|null, used: int, total: int}>>  $disks
     * @return array<string, array{days: float|null, per_day: int}>
     */
    private function forecast(array $disks): array
    {
        $result = [];

        foreach ($disks as $mount => $series) {
            $count = count($series);

            if ($count < 6 || $series[$count - 1]['t'] - $series[0]['t'] < 86400) {
                continue;
            }

            $meanT = array_sum(array_column($series, 't')) / $count;
            $meanUsed = array_sum(array_column($series, 'used')) / $count;
            $covariance = 0.0;
            $variance = 0.0;

            foreach ($series as $point) {
                $covariance += ($point['t'] - $meanT) * ($point['used'] - $meanUsed);
                $variance += ($point['t'] - $meanT) ** 2;
            }

            $perSecond = $variance > 0 ? $covariance / $variance : 0.0;
            $last = $series[$count - 1];
            $free = max(0, $last['total'] - $last['used']);

            $result[$mount] = [
                'per_day' => (int) round($perSecond * 86400),
                'days' => $perSecond > 0 ? round($free / $perSecond / 86400, 1) : null,
            ];
        }

        return $result;
    }

    /**
     * Bytes received and sent in the range. Every sample is the average speed of one minute, so the
     * speeds are summed and multiplied by 60. Null when the agent has not sent network data.
     *
     * @param  array<int, array<string, int|float|null>>  $points
     * @return array{rx: int, tx: int}|null
     */
    private function traffic(array $points): ?array
    {
        $rx = array_column($points, 'net_rx_sum');
        $tx = array_column($points, 'net_tx_sum');

        if (array_filter($rx, fn ($value) => $value !== null) === [] && array_filter($tx, fn ($value) => $value !== null) === []) {
            return null;
        }

        return ['rx' => (int) array_sum($rx) * 60, 'tx' => (int) array_sum($tx) * 60];
    }

    /**
     * Moments when the boot time of the server jumped, that is when it was restarted.
     *
     * @param  array<int, array<string, int|float|null>>  $points
     * @return array<int, int>
     */
    private function restarts(array $points): array
    {
        $restarts = [];
        $previousBoot = null;

        foreach ($points as $point) {
            if ($point['boot_max'] - $point['boot_min'] > self::RESTART_TOLERANCE_SECONDS) {
                $restarts[] = $point['t'];
            } elseif ($previousBoot !== null && $point['boot_min'] - $previousBoot > self::RESTART_TOLERANCE_SECONDS) {
                $restarts[] = $point['t'];
            }

            $previousBoot = $point['boot_max'];
        }

        return $restarts;
    }

    /**
     * How much of the time the server delivered data. A server is expected to report every
     * minute, so missing minutes are time it was down or unreachable.
     *
     * @param  array<int, array<string, int|float|null>>  $points
     */
    private function availability(\DateTimeInterface $since, array $points): ?float
    {
        $first = $this->server->metrics()->min('collected_at');

        if ($first === null) {
            return null;
        }

        $from = max($since->timestamp, Carbon::parse($first)->timestamp);
        $expected = max(1, (time() - $from) / 60);
        $received = array_sum(array_column($points, 'samples'));

        return round(min(100, $received / $expected * 100), 2);
    }

    /**
     * @return array<int, array<string, mixed>>
     */
    private function incidents(\DateTimeInterface $since): array
    {
        return $this->server->alerts()
            ->where(fn ($query) => $query->where('opened_at', '>=', $since)->orWhereNull('resolved_at'))
            ->orderByDesc('opened_at')
            ->limit(50)
            ->get()
            ->map(fn (ServerAlert $alert) => [
                'id' => $alert->id,
                'type' => $alert->type->value,
                'key' => $alert->key,
                'context' => $alert->context,
                'opened_at' => $alert->opened_at->toIso8601String(),
                'resolved_at' => $alert->resolved_at?->toIso8601String(),
            ])
            ->all();
    }

    private function round(mixed $value, int $precision = 1): ?float
    {
        return $value === null ? null : round((float) $value, $precision);
    }

    /**
     * The newest sample with its disks, for the cards at the top of the page.
     *
     * @return array<string, mixed>|null
     */
    public static function current(Server $server): ?array
    {
        /** @var ServerMetric|null $metric */
        $metric = $server->metrics()->with('disks')->latest('collected_at')->first();

        if ($metric === null) {
            return null;
        }

        return [
            'collected_at' => $metric->collected_at->toIso8601String(),
            'cpu_percent' => (float) $metric->cpu_percent,
            'cpu_cores' => $metric->cpu_cores,
            'load_1' => (float) $metric->load_1,
            'load_5' => (float) $metric->load_5,
            'load_15' => (float) $metric->load_15,
            'memory_total' => $metric->memory_total,
            'memory_used' => $metric->memory_used,
            'swap_total' => $metric->swap_total,
            'swap_used' => $metric->swap_used,
            'uptime_seconds' => $metric->uptime_seconds,
            'net_rx_bps' => $metric->net_rx_bps,
            'net_tx_bps' => $metric->net_tx_bps,
            'disks' => $metric->disks->map(fn ($disk) => [
                'mount' => $disk->mount,
                'device' => $disk->device,
                'filesystem' => $disk->filesystem,
                'total_bytes' => $disk->total_bytes,
                'used_bytes' => $disk->used_bytes,
            ])->values()->all(),
        ];
    }
}
