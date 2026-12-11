<?php

namespace App\Services\Metrics;

use App\Models\Server;
use App\Models\ServerAlert;
use Carbon\CarbonInterface;
use Illuminate\Database\Eloquent\Collection;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * The metrics of all servers of a team side by side: one row per server with the current state
 * and a short history of CPU and memory, built from a single query for the whole fleet.
 */
class FleetReport
{
    /**
     * @param  Collection<int, Server>  $servers  Servers with `latestMetric.disks` loaded.
     */
    public function __construct(private readonly Collection $servers, private readonly string $range) {}

    /**
     * @return array<string, mixed>
     */
    public function build(): array
    {
        $bucket = MetricsReport::RANGES[$this->range][1];
        $since = MetricsReport::since($this->range);

        $history = $this->history($since, $bucket);
        $openAlerts = $this->openAlerts();
        // One query for the whole fleet, answered from the index.
        $firstSamples = DB::table('server_metrics')
            ->whereIn('server_id', $this->servers->modelKeys())
            ->groupBy('server_id')
            ->selectRaw('server_id, MIN(collected_at) AS first_at')
            ->pluck('first_at', 'server_id');

        return [
            'range' => $this->range,
            'bucket_seconds' => $bucket,
            'generated_at' => now()->toIso8601String(),
            'servers' => $this->servers->map(fn (Server $server) => $this->row(
                $server,
                $history[$server->id] ?? [],
                $openAlerts[$server->id] ?? 0,
                $since->timestamp,
                $firstSamples[$server->id] ?? null,
            ))->values()->all(),
        ];
    }

    /**
     * @param  array<int, array{t: int, cpu: float|null, ram: float|null, cpu_max: float|null, samples: int, rx: float|null, tx: float|null}>  $points
     * @return array<string, mixed>
     */
    private function row(Server $server, array $points, int $openAlerts, int $since, ?string $first): array
    {
        $metric = $server->latestMetric;
        $received = array_sum(array_column($points, 'samples'));
        $from = $first === null ? null : max($since, Carbon::parse($first)->timestamp);

        return [
            'id' => $server->id,
            'name' => $server->name,
            'status' => $server->status->value,
            'last_seen_at' => $server->last_seen_at?->toIso8601String(),
            'open_alerts' => $openAlerts,
            'availability' => $from === null ? null : round(min(100, $received / max(1, (time() - $from) / 60) * 100), 2),
            'current' => $metric ? [
                'collected_at' => $metric->collected_at->toIso8601String(),
                'cpu_percent' => (float) $metric->cpu_percent,
                'cpu_cores' => $metric->cpu_cores,
                'load_1' => (float) $metric->load_1,
                'memory_total' => $metric->memory_total,
                'memory_used' => $metric->memory_used,
                'net_rx_bps' => $metric->net_rx_bps,
                'net_tx_bps' => $metric->net_tx_bps,
                'uptime_seconds' => $metric->uptime_seconds,
                'disks' => $metric->disks->map(fn ($disk) => [
                    'mount' => $disk->mount,
                    'total_bytes' => $disk->total_bytes,
                    'used_bytes' => $disk->used_bytes,
                ])->values()->all(),
            ] : null,
            'points' => $points,
        ];
    }

    /**
     * @return array<int, array<int, array{t: int, cpu: float|null, ram: float|null, cpu_max: float|null, samples: int, rx: float|null, tx: float|null}>>
     */
    private function history(CarbonInterface $since, int $bucket): array
    {
        return DB::query()
            ->fromSub(HourlyRollup::source(HourlyRollup::METRICS, $this->servers->modelKeys(), $since, $bucket), 'h')
            ->selectRaw("server_id, bucket - (bucket % {$bucket}) AS slot")
            ->selectRaw('SUM(samples_count) AS samples, MAX(cpu_max) AS cpu_max')
            ->selectRaw(MetricsReport::average('cpu').' AS cpu, '.MetricsReport::average('ram').' AS ram')
            ->selectRaw(MetricsReport::average('net_rx').' AS rx, '.MetricsReport::average('net_tx').' AS tx')
            ->groupByRaw('server_id, slot')
            ->orderBy('slot')
            ->get()
            ->groupBy('server_id')
            ->map(fn ($rows) => $rows->map(fn ($row) => [
                't' => (int) $row->slot + MetricsReport::offset((int) $row->slot),
                'samples' => (int) $row->samples,
                'cpu' => $row->cpu === null ? null : round((float) $row->cpu, 1),
                'cpu_max' => $row->cpu_max === null ? null : round((float) $row->cpu_max, 1),
                'ram' => $row->ram === null ? null : round((float) $row->ram, 1),
                'rx' => $row->rx === null ? null : round((float) $row->rx),
                'tx' => $row->tx === null ? null : round((float) $row->tx),
            ])->values()->all())
            ->all();
    }

    /**
     * @return array<int, int>
     */
    private function openAlerts(): array
    {
        return ServerAlert::query()
            ->whereIn('server_id', $this->servers->modelKeys())
            ->whereNull('resolved_at')
            ->selectRaw('server_id, COUNT(*) AS total')
            ->groupBy('server_id')
            ->pluck('total', 'server_id')
            ->map(fn ($total) => (int) $total)
            ->all();
    }
}
