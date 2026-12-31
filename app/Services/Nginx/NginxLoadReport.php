<?php

namespace App\Services\Nginx;

use App\Models\Server;
use App\Services\Metrics\MetricsReport;
use App\Services\Network\NetworkReport;

/**
 * Everything that shows whether the web server is under load or attack, on the same time axis: what nginx
 * served next to what the network and the processor of the machine did.
 */
class NginxLoadReport
{
    public function __construct(private readonly Server $server, private readonly string $range) {}

    /**
     * @return array<string, mixed>
     */
    public function build(): array
    {
        $traffic = new NginxTraffic($this->server);
        $network = (new NetworkReport($this->server, $this->range))->build();
        $metrics = (new MetricsReport($this->server, $this->range))->build();

        $packets = [];

        foreach ($network['interfaces'] as $points) {
            foreach ($points as $point) {
                $packets[$point['t']] = ($packets[$point['t']] ?? 0) + ($point['rx_pps'] ?? 0);
            }
        }

        ksort($packets);

        return [
            'now_rps' => $traffic->now()['rps'] ?? null,
            'usual_rps' => $traffic->usualRps(),
            'address' => $traffic->busiestAddress(),
            'alerts' => $this->server->alerts()
                ->whereNull('resolved_at')
                ->where('key', 'like', 'web:%')
                ->orderBy('opened_at')
                ->get()
                ->map(fn ($alert) => [
                    'key' => $alert->key,
                    'context' => $alert->context,
                    'opened_at' => $alert->opened_at->toIso8601String(),
                ])
                ->all(),
            'tcp' => array_map(fn (array $point) => [
                't' => $point['t'],
                'new_connections' => $point['passive_opens'],
                'syn_recv' => $point['syn_recv_max'],
                'conntrack_pct' => $point['conntrack_pct'],
            ], $network['points']),
            'packets' => array_map(fn (int $t, float|int $value) => ['t' => $t, 'value' => $value], array_keys($packets), $packets),
            'cpu' => array_map(fn (array $point) => ['t' => $point['t'], 'value' => $point['cpu_avg']], $metrics['points']),
        ];
    }
}
