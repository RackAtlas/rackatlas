<?php

namespace App\Services\Network;

use App\Models\Server;
use App\Models\ServerNetworkSample;
use App\Services\Metrics\HourlyRollup;
use App\Services\Metrics\MetricsReport;
use Carbon\CarbonInterface;
use Illuminate\Support\Facades\DB;

/**
 * The numbers behind the network page of one server: history reduced to a fixed number of points
 * (like {@see MetricsReport}), the current state, the interfaces and what looks wrong.
 */
class NetworkReport
{
    /** A sample is the average of about one minute, so a sum of speeds times this is the bytes. */
    private const SAMPLE_SECONDS = 60;

    public function __construct(private readonly Server $server, private readonly string $range) {}

    /**
     * @return array<string, mixed>
     */
    public function build(): array
    {
        $bucket = MetricsReport::RANGES[$this->range][1];
        $since = MetricsReport::since($this->range);

        $points = $this->points($since, $bucket);
        $interfaces = $this->interfaceSeries($since, $bucket);
        $totals = $this->totals($since, $bucket);
        $current = $this->current();

        return [
            'range' => $this->range,
            'bucket_seconds' => $bucket,
            'points' => $points,
            'interfaces' => $interfaces,
            'totals' => $totals,
            'current' => $current,
            'links' => $this->server->network_info['links'] ?? [],
            'listen' => $this->listen(),
            'findings' => $this->findings($points, $totals, $current),
            'has_data' => $points !== [],
            'generated_at' => now()->toIso8601String(),
        ];
    }

    /**
     * TCP counters and connection counts per bucket.
     *
     * @return array<int, array<string, int|float|null>>
     */
    private function points(CarbonInterface $since, int $bucket): array
    {
        $query = DB::query()
            ->fromSub(HourlyRollup::source(HourlyRollup::NETWORK, [$this->server->id], $since, $bucket), 'h')
            ->selectRaw("bucket - (bucket % {$bucket}) AS slot")
            ->selectRaw('SUM(samples_count) AS samples, SUM(retrans_sum) AS retrans_sum, SUM(out_sum) AS out_sum');

        foreach (['established', 'time_wait', 'attempt_fails', 'estab_resets', 'active_opens', 'passive_opens'] as $name) {
            $query->selectRaw(MetricsReport::average($name)." AS {$name}_avg");
        }

        foreach (['established', 'time_wait', 'close_wait', 'syn_recv', 'retrans_pct', 'conntrack_pct'] as $name) {
            $query->selectRaw("MAX({$name}_max) AS {$name}_max");
        }

        return $query
            ->groupByRaw('slot')
            ->orderBy('slot')
            ->get()
            ->map(fn ($row) => [
                't' => (int) $row->slot + MetricsReport::offset((int) $row->slot),
                'samples' => (int) $row->samples,
                'established_avg' => $this->round($row->established_avg, 0),
                'established_max' => $this->round($row->established_max, 0),
                'time_wait_avg' => $this->round($row->time_wait_avg, 0),
                'time_wait_max' => $this->round($row->time_wait_max, 0),
                'close_wait_max' => $this->round($row->close_wait_max, 0),
                'syn_recv_max' => $this->round($row->syn_recv_max, 0),
                'retrans_pct' => $row->out_sum > 0 ? round((float) $row->retrans_sum * 100 / (float) $row->out_sum, 2) : null,
                'retrans_pct_max' => $this->round($row->retrans_pct_max, 2),
                'attempt_fails' => $this->round($row->attempt_fails_avg, 2),
                'estab_resets' => $this->round($row->estab_resets_avg, 2),
                'active_opens' => $this->round($row->active_opens_avg, 2),
                'passive_opens' => $this->round($row->passive_opens_avg, 2),
                'conntrack_pct' => $this->round($row->conntrack_pct_max),
            ])
            ->all();
    }

    /**
     * Speed, packets, errors and drops of every interface per bucket.
     *
     * @return array<string, array<int, array<string, int|float|null>>>
     */
    private function interfaceSeries(CarbonInterface $since, int $bucket): array
    {
        $query = DB::query()
            ->fromSub(HourlyRollup::source(HourlyRollup::INTERFACES, [$this->server->id], $since, $bucket), 'h')
            ->selectRaw("bucket - (bucket % {$bucket}) AS slot, name")
            ->selectRaw('MAX(rx_max) AS rx_max, MAX(tx_max) AS tx_max');

        foreach (['rx', 'tx', 'rx_pps', 'tx_pps', 'errors', 'drops'] as $column) {
            $query->selectRaw(MetricsReport::average($column, 'samples_count')." AS {$column}_avg");
        }

        return $query
            ->groupByRaw('slot, name')
            ->orderBy('slot')
            ->get()
            ->groupBy('name')
            ->map(fn ($rows) => $rows->map(fn ($row) => [
                't' => (int) $row->slot + MetricsReport::offset((int) $row->slot),
                'rx_avg' => $this->round($row->rx_avg, 0),
                'rx_max' => $this->round($row->rx_max, 0),
                'tx_avg' => $this->round($row->tx_avg, 0),
                'tx_max' => $this->round($row->tx_max, 0),
                'rx_pps' => $this->round($row->rx_pps_avg, 0),
                'tx_pps' => $this->round($row->tx_pps_avg, 0),
                'errors' => $this->round($row->errors_avg, 3),
                'drops' => $this->round($row->drops_avg, 3),
            ])->values()->all())
            ->all();
    }

    /**
     * What every interface carried in the whole range. Every sample is an average speed of one
     * minute, so the speeds are summed and multiplied by 60.
     *
     * @return array<string, array{rx_bytes: int, tx_bytes: int, rx_peak: int, tx_peak: int, packets: int, errors: int, drops: int}>
     */
    private function totals(CarbonInterface $since, int $bucket): array
    {
        return DB::query()
            ->fromSub(HourlyRollup::source(HourlyRollup::INTERFACES, [$this->server->id], $since, $bucket), 'h')
            ->groupBy('name')
            ->selectRaw('name, SUM(rx_sum) AS rx_sum, SUM(tx_sum) AS tx_sum, MAX(rx_max) AS rx_peak, MAX(tx_max) AS tx_peak')
            ->selectRaw('SUM(rx_pps_sum + tx_pps_sum) AS pps_sum, SUM(errors_sum) AS errors_sum, SUM(drops_sum) AS drops_sum')
            ->get()
            ->mapWithKeys(fn ($row) => [$row->name => [
                'rx_bytes' => (int) $row->rx_sum * self::SAMPLE_SECONDS,
                'tx_bytes' => (int) $row->tx_sum * self::SAMPLE_SECONDS,
                'rx_peak' => (int) $row->rx_peak,
                'tx_peak' => (int) $row->tx_peak,
                'packets' => (int) $row->pps_sum * self::SAMPLE_SECONDS,
                'errors' => (int) round((float) $row->errors_sum * self::SAMPLE_SECONDS),
                'drops' => (int) round((float) $row->drops_sum * self::SAMPLE_SECONDS),
            ]])
            ->all();
    }

    /**
     * The newest sample with the speed of every interface, for the tiles at the top of the page.
     *
     * @return array<string, mixed>|null
     */
    private function current(): ?array
    {
        /** @var ServerNetworkSample|null $sample */
        $sample = $this->server->networkSamples()->with('interfaces')->latest('collected_at')->first();

        if ($sample === null) {
            return null;
        }

        return [
            'collected_at' => $sample->collected_at->toIso8601String(),
            'tcp_established' => $sample->tcp_established,
            'tcp_syn_recv' => $sample->tcp_syn_recv,
            'tcp_time_wait' => $sample->tcp_time_wait,
            'tcp_close_wait' => $sample->tcp_close_wait,
            'tcp_listen' => $sample->tcp_listen,
            'retrans_pct' => $sample->tcp_out_segs !== null && $sample->tcp_out_segs > 0
                ? round($sample->tcp_retrans_segs / $sample->tcp_out_segs * 100, 2)
                : null,
            'conntrack_count' => $sample->conntrack_count,
            'conntrack_max' => $sample->conntrack_max,
            'interfaces' => $sample->interfaces->map(fn ($interface) => [
                'name' => $interface->name,
                'rx_bps' => $interface->rx_bps,
                'tx_bps' => $interface->tx_bps,
                'rx_pps' => $interface->rx_pps,
                'tx_pps' => $interface->tx_pps,
                'errors' => $interface->errors,
                'drops' => $interface->drops,
            ])->values()->all(),
        ];
    }

    /**
     * Ports with a listener, the ones open to the whole network first.
     *
     * @return array<int, array{scope: string, port: int}>
     */
    private function listen(): array
    {
        $order = ['any' => 0, 'bound' => 1, 'loopback' => 2];
        $ports = $this->server->network_info['listen'] ?? [];

        usort($ports, fn (array $a, array $b) => [$order[$a['scope']] ?? 3, $a['port']] <=> [$order[$b['scope']] ?? 3, $b['port']]);

        return $ports;
    }

    /**
     * What looks wrong in the range, see {@see NetworkFindings}.
     *
     * @param  array<int, array<string, int|float|null>>  $points
     * @param  array<string, array<string, int>>  $totals
     * @param  array<string, mixed>|null  $current
     * @return array<int, array{key: string, level: string, context: array<string, string|int|float>}>
     */
    private function findings(array $points, array $totals, ?array $current): array
    {
        $highest = fn (string $column): float => (float) max(array_filter(array_column($points, $column), fn ($value) => $value !== null) ?: [0]);

        return NetworkFindings::evaluate(
            $this->weightedRetransmits(),
            $totals,
            $this->server->network_info['links'] ?? [],
            $highest('conntrack_pct'),
            (int) $highest('syn_recv_max'),
            (int) ($current['tcp_close_wait'] ?? 0),
        );
    }

    /**
     * Retransmitted share of all sent segments in the range. Weighted by the traffic, so a quiet
     * minute with one lost segment does not count as much as a busy minute.
     */
    private function weightedRetransmits(): ?float
    {
        $source = HourlyRollup::source(HourlyRollup::NETWORK, [$this->server->id], MetricsReport::since($this->range), MetricsReport::RANGES[$this->range][1]);

        $row = DB::query()
            ->fromSub($source, 'h')
            ->selectRaw('SUM(retrans_sum) AS retrans, SUM(out_sum) AS sent')
            ->first();

        // Few segments tell nothing: one lost segment out of ten is not a sick network.
        return $row !== null && $row->sent !== null && $row->sent * self::SAMPLE_SECONDS >= 1000
            ? (float) $row->retrans / (float) $row->sent * 100
            : null;
    }

    private function round(mixed $value, int $precision = 1): int|float|null
    {
        if ($value === null) {
            return null;
        }

        return $precision === 0 ? (int) round((float) $value) : round((float) $value, $precision);
    }
}
