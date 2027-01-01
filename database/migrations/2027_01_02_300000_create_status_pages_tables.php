<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('status_pages', function (Blueprint $table) {
            $table->id();
            $table->foreignId('team_id')->constrained()->cascadeOnDelete();
            $table->string('title', 100);
            $table->string('slug', 60)->unique();
            $table->string('description', 500)->nullable();
            $table->string('footer', 200)->nullable();
            $table->string('website_url', 200)->nullable();
            $table->string('logo_path')->nullable();
            $table->string('accent', 7)->default('#10b981');
            $table->string('theme', 10)->default('auto');
            $table->unsignedSmallInteger('history_days')->default(30);
            $table->boolean('show_uptime')->default(true);
            $table->boolean('show_response_time')->default(false);
            $table->boolean('is_published')->default(false);
            $table->timestamps();
        });

        Schema::create('monitor_status_page', function (Blueprint $table) {
            $table->foreignId('status_page_id')->constrained()->cascadeOnDelete();
            $table->foreignId('monitor_id')->constrained()->cascadeOnDelete();
            $table->string('label', 100)->nullable();
            $table->string('section', 60)->nullable();
            $table->unsignedSmallInteger('position')->default(0);
            $table->primary(['status_page_id', 'monitor_id']);
        });

        // Single checks are kept for a week only; the history of a status page is counted per day.
        Schema::create('monitor_days', function (Blueprint $table) {
            $table->id();
            $table->foreignId('monitor_id')->constrained()->cascadeOnDelete();
            $table->date('day')->index();
            $table->unsignedInteger('checks')->default(0);
            $table->unsignedInteger('up')->default(0);
            $table->unique(['monitor_id', 'day']);
        });

        DB::table('monitor_days')->insertUsing(
            ['monitor_id', 'day', 'checks', 'up'],
            DB::table('monitor_checks')
                ->selectRaw('monitor_id, DATE(checked_at), COUNT(*), SUM(CASE WHEN is_up THEN 1 ELSE 0 END)')
                ->groupByRaw('monitor_id, DATE(checked_at)'),
        );
    }

    public function down(): void
    {
        Schema::dropIfExists('monitor_days');
        Schema::dropIfExists('monitor_status_page');
        Schema::dropIfExists('status_pages');
    }
};
