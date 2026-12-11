<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * Hourly summaries of the minute samples, for the charts of the long ranges. Sums are stored
     * with their counts, so averages over more hours are exact. Filled by `servers:roll-up-metrics`.
     */
    public function up(): void
    {
        $this->summary('server_metric_hours', [
            'samples_count', 'cpu_sum', 'cpu_count', 'cpu_max', 'ram_sum', 'ram_count', 'ram_max', 'swap_sum', 'swap_count',
            'net_rx_sum', 'net_rx_count', 'net_rx_max', 'net_tx_sum', 'net_tx_count', 'net_tx_max',
            'load_1_sum', 'load_5_sum', 'load_15_sum', 'cores_max', 'boot_min', 'boot_max',
        ]);

        $this->summary('server_metric_disk_hours', ['pct_sum', 'pct_count', 'used_max', 'total_max'], 'mount', 255);

        $this->summary('server_network_hours', [
            'samples_count', 'established_sum', 'established_count', 'established_max',
            'time_wait_sum', 'time_wait_count', 'time_wait_max', 'close_wait_max', 'syn_recv_max',
            'retrans_sum', 'out_sum', 'retrans_pct_max', 'attempt_fails_sum', 'attempt_fails_count',
            'estab_resets_sum', 'estab_resets_count', 'active_opens_sum', 'active_opens_count',
            'passive_opens_sum', 'passive_opens_count', 'conntrack_pct_max',
        ]);

        $this->summary('server_network_interface_hours', [
            'samples_count', 'rx_sum', 'rx_max', 'tx_sum', 'tx_max', 'rx_pps_sum', 'tx_pps_sum', 'errors_sum', 'drops_sum',
        ], 'name', 32);
    }

    public function down(): void
    {
        Schema::dropIfExists('server_network_interface_hours');
        Schema::dropIfExists('server_network_hours');
        Schema::dropIfExists('server_metric_disk_hours');
        Schema::dropIfExists('server_metric_hours');
    }

    /**
     * @param  array<int, string>  $columns
     */
    private function summary(string $name, array $columns, ?string $key = null, int $keyLength = 255): void
    {
        Schema::create($name, function (Blueprint $table) use ($columns, $key, $keyLength) {
            $table->foreignId('server_id')->constrained()->cascadeOnDelete();
            // Start of the hour: seconds of the wall clock of the application, see MetricsReport::epoch().
            $table->unsignedBigInteger('bucket')->index();

            if ($key !== null) {
                $table->string($key, $keyLength);
            }

            foreach ($columns as $column) {
                $table->double($column)->nullable();
            }

            $table->primary(array_filter(['server_id', 'bucket', $key]));
        });
    }
};
