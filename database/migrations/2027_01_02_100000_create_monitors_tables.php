<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::create('monitors', function (Blueprint $table) {
            $table->id();
            $table->foreignId('team_id')->constrained()->cascadeOnDelete();
            $table->string('name', 100);
            $table->string('type', 10);
            $table->string('target', 500);
            $table->unsignedSmallInteger('port')->nullable();
            $table->unsignedSmallInteger('interval_minutes')->default(1);
            $table->unsignedTinyInteger('timeout_seconds')->default(10);
            $table->unsignedTinyInteger('retries')->default(1);
            $table->unsignedSmallInteger('expected_status')->nullable();
            $table->boolean('is_active')->default(true);
            $table->string('status', 10)->default('pending');
            $table->unsignedSmallInteger('failures')->default(0);
            $table->unsignedInteger('response_ms')->nullable();
            $table->string('message')->nullable();
            $table->timestamp('last_checked_at')->nullable();
            $table->timestamp('status_changed_at')->nullable();
            $table->timestamps();
        });

        Schema::create('monitor_checks', function (Blueprint $table) {
            $table->id();
            $table->foreignId('monitor_id')->constrained()->cascadeOnDelete();
            $table->boolean('is_up');
            $table->unsignedInteger('response_ms')->nullable();
            $table->string('message')->nullable();
            $table->timestamp('checked_at')->index();
            $table->index(['monitor_id', 'checked_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('monitor_checks');
        Schema::dropIfExists('monitors');
    }
};
