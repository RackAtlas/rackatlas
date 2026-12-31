<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('servers', function (Blueprint $table) {
            $table->boolean('has_nginx')->default(false)->after('has_docker');
            $table->json('nginx_info')->nullable()->after('has_nginx');
        });

        // One row per site and report of the agent: what nginx served since the previous report.
        Schema::create('nginx_samples', function (Blueprint $table) {
            $table->id();
            $table->foreignId('server_id')->constrained()->cascadeOnDelete();
            $table->timestamp('collected_at');
            $table->string('site', 100);
            $table->unsignedInteger('seconds');
            $table->unsignedBigInteger('requests')->default(0);
            $table->unsignedBigInteger('bytes')->default(0);
            $table->unsignedBigInteger('status_2xx')->default(0);
            $table->unsignedBigInteger('status_3xx')->default(0);
            $table->unsignedBigInteger('status_4xx')->default(0);
            $table->unsignedBigInteger('status_5xx')->default(0);
            $table->unsignedBigInteger('bots')->default(0);
            $table->unsignedBigInteger('timed_requests')->default(0);
            $table->double('time_sum')->default(0);
            $table->float('time_max')->default(0);
            $table->unsignedBigInteger('slow')->default(0);
            $table->unsignedInteger('connections')->nullable();

            $table->index(['server_id', 'collected_at']);
            $table->index('collected_at');
        });

        // The most frequent URLs, addresses and so on, summed up per hour.
        Schema::create('nginx_tops', function (Blueprint $table) {
            $table->id();
            $table->foreignId('server_id')->constrained()->cascadeOnDelete();
            $table->timestamp('hour');
            $table->string('kind', 16);
            $table->string('site', 100);
            $table->string('value', 255);
            $table->char('hash', 40);
            $table->unsignedBigInteger('requests')->default(0);
            $table->unsignedBigInteger('bytes')->default(0);

            $table->unique(['server_id', 'hour', 'kind', 'hash']);
            $table->index('hour');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('nginx_tops');
        Schema::dropIfExists('nginx_samples');

        Schema::table('servers', function (Blueprint $table) {
            $table->dropColumn(['has_nginx', 'nginx_info']);
        });
    }
};
