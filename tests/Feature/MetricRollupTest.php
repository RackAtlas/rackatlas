<?php

namespace Tests\Feature;

use App\Enums\ServerAuthType;
use App\Models\RedisMetric;
use App\Models\Server;
use App\Models\Team;
use App\Services\Api\MetricSeries;
use App\Services\Metrics\FleetReport;
use App\Services\Metrics\HourlyRollup;
use App\Services\Metrics\MetricsReport;
use App\Services\Network\NetworkFleetReport;
use App\Services\Network\NetworkReport;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\DB;
use Inertia\Testing\AssertableInertia as Assert;
use PHPUnit\Framework\Attributes\DataProvider;
use Tests\TestCase;

class MetricRollupTest extends TestCase
{
    use LazilyRefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        $this->travelTo('2026-06-15 12:30:00');
    }

    private function server(): Server
    {
        return Team::factory()->create()->servers()->create([
            'name' => 'alpha', 'host' => '8.8.8.8', 'port' => 22, 'username' => 'root',
            'auth_type' => ServerAuthType::Password->value, 'password' => 'secret',
        ]);
    }

    /**
     * Three days of samples every 20 minutes, with values that differ from sample to sample.
     */
    private function serverWithHistory(): Server
    {
        $server = $this->server();

        for ($i = 0; $i < 216; $i++) {
            $at = now()->subMinutes($i * 20 + 1);

            $metric = $server->metrics()->create([
                'collected_at' => $at, 'cpu_percent' => $i % 90, 'cpu_cores' => 4,
                'load_1' => $i % 5, 'load_5' => $i % 4, 'load_15' => $i % 3,
                'memory_total' => 1000, 'memory_used' => 100 + $i % 700, 'swap_total' => 100, 'swap_used' => $i % 50,
                'uptime_seconds' => 900000 - $i * 1200, 'net_rx_bps' => 1000 + $i, 'net_tx_bps' => $i % 2 ? null : 500 + $i,
            ]);
            $metric->disks()->create([
                'device' => '/dev/sda1', 'mount' => '/', 'filesystem' => 'ext4',
                'total_bytes' => 100 * 1073741824, 'used_bytes' => (50 - intdiv($i, 20)) * 1073741824,
            ]);

            $sample = $server->networkSamples()->create([
                'collected_at' => $at, 'tcp_established' => 10 + $i % 30, 'tcp_syn_recv' => $i % 7, 'tcp_time_wait' => $i % 11,
                'tcp_close_wait' => $i % 3, 'tcp_out_segs' => 1000, 'tcp_retrans_segs' => $i % 9,
                'conntrack_count' => $i, 'conntrack_max' => 1000,
            ]);
            $sample->interfaces()->create([
                'name' => 'eth0', 'rx_bps' => 100 + $i, 'tx_bps' => 200 + $i, 'rx_pps' => 10, 'tx_pps' => 20,
                'errors' => $i % 2, 'drops' => 0,
            ]);
        }

        return $server;
    }

    /**
     * @return array<string, mixed>
     */
    private function reports(Server $server, string $range): array
    {
        $servers = Server::query()->whereKey($server->id)->with('latestMetric.disks')->get();

        return [
            'metrics' => (new MetricsReport($server, $range))->build(),
            'fleet' => (new FleetReport($servers, $range))->build(),
            'network' => (new NetworkReport($server, $range))->build(),
            'networkFleet' => (new NetworkFleetReport($servers, $range))->build(),
        ];
    }

    #[DataProvider('longRanges')]
    public function test_reports_are_the_same_with_and_without_the_hourly_summaries(string $range): void
    {
        $server = $this->serverWithHistory();
        $fromSamples = $this->reports($server, $range);

        $this->artisan('servers:roll-up-metrics')->assertSuccessful();

        $this->assertGreaterThan(0, DB::table(HourlyRollup::INTERFACES)->count());
        $this->assertEquals($fromSamples, $this->reports($server, $range));
    }

    /**
     * @return array<string, array{0: string}>
     */
    public static function longRanges(): array
    {
        return ['week' => ['7d'], 'month' => ['30d']];
    }

    #[DataProvider('summedIntervals')]
    public function test_the_metric_series_is_the_same_with_and_without_the_hourly_summaries(int $interval): void
    {
        $server = $this->serverWithHistory();
        // Neither end on a whole hour, so both ends are read from the samples.
        $from = now()->subHours(50)->subMinutes(11);
        $to = now()->subHours(2)->subMinutes(7);
        $series = fn (): array => [
            (new MetricSeries)->points($server, $from->copy(), $to->copy(), $interval),
            (new MetricSeries)->disks($server, $from->copy(), $to->copy(), $interval),
        ];
        $fromSamples = $series();

        $this->artisan('servers:roll-up-metrics')->assertSuccessful();

        $this->assertNotEmpty($fromSamples[0]);
        $this->assertNotEmpty($fromSamples[1]);
        $this->assertEquals($fromSamples, $series());

        // Without the samples in the middle the numbers stay, so they come from the summaries.
        $server->metrics()->whereBetween('collected_at', [$from->copy()->addHour()->startOfHour(), $to->copy()->startOfHour()->subSecond()])->delete();

        $this->assertEquals($fromSamples, $series());
    }

    /**
     * @return array<string, array{0: int}>
     */
    public static function summedIntervals(): array
    {
        return ['hours' => [3600], 'days' => [86400]];
    }

    public function test_only_finished_hours_are_summed_up_and_only_once(): void
    {
        $server = $this->serverWithHistory();
        $samples = $server->metrics()->where('collected_at', '<', '2026-06-15 12:00:00')->count();

        $this->artisan('servers:roll-up-metrics')->assertSuccessful();
        $this->artisan('servers:roll-up-metrics')->assertSuccessful();

        $this->assertSame($samples, (int) DB::table(HourlyRollup::METRICS)->sum('samples_count'));
    }

    public function test_old_redis_readings_lose_the_cluster_state_but_the_latest_one_keeps_it(): void
    {
        $server = $this->server();
        $reading = fn (int $port, int $hoursAgo): RedisMetric => $server->redisMetrics()->create([
            'port' => $port, 'collected_at' => now()->subHours($hoursAgo), 'cluster' => ['state' => 'ok'],
            'uptime_seconds' => 1, 'connected_clients' => 1, 'blocked_clients' => 0, 'max_clients' => 100,
            'used_memory' => 1, 'max_memory' => 0, 'used_memory_rss' => 1, 'commands_total' => 1,
            'keyspace_hits_total' => 0, 'keyspace_misses_total' => 0, 'evicted_keys_total' => 0,
            'rejected_connections_total' => 0, 'keys_count' => 0, 'connected_replicas' => 0,
        ]);

        $old = $reading(6379, 48);
        $recent = $reading(6379, 1);
        $silent = $reading(6380, 48);

        $this->artisan('redis:thin-cluster')->assertSuccessful();

        $this->assertNull($old->fresh()->cluster);
        $this->assertNotNull($recent->fresh()->cluster);
        $this->assertNotNull($silent->fresh()->cluster);
    }

    public function test_the_network_report_is_loaded_after_the_page(): void
    {
        $server = $this->serverWithHistory();

        $this->actingAs($server->team->owner)
            ->get(route('servers.show', ['server' => $server->id, 'range' => '30d']))
            ->assertInertia(fn (Assert $page) => $page
                ->missing('network')
                ->loadDeferredProps('network', fn (Assert $reload) => $reload->where('network.has_data', true)));
    }
}
