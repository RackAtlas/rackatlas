<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * The sums the metric history of the API and MCP needs for its average used bytes. The summaries
     * are emptied, so the next `servers:roll-up-metrics` writes them again from the samples with the
     * new columns; until then reports read the samples.
     */
    public function up(): void
    {
        Schema::table('server_metric_hours', fn (Blueprint $table) => $table->double('ram_bytes_sum')->nullable());
        Schema::table('server_metric_disk_hours', fn (Blueprint $table) => $table->double('used_sum')->nullable());

        DB::table('server_metric_hours')->delete();
        DB::table('server_metric_disk_hours')->delete();
    }

    public function down(): void
    {
        Schema::table('server_metric_hours', fn (Blueprint $table) => $table->dropColumn('ram_bytes_sum'));
        Schema::table('server_metric_disk_hours', fn (Blueprint $table) => $table->dropColumn('used_sum'));
    }
};
