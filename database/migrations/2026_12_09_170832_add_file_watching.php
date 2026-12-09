<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('servers', function (Blueprint $table) {
            $table->json('file_watch_paths')->nullable()->after('watch_enabled');
            $table->json('file_watch_excludes')->nullable()->after('file_watch_paths');
            $table->timestamp('file_watch_scanned_at')->nullable()->after('file_watch_excludes');
            $table->unsignedInteger('file_watch_count')->nullable()->after('file_watch_scanned_at');
            $table->json('file_watch_missing')->nullable()->after('file_watch_count');
        });

        Schema::table('notification_preferences', function (Blueprint $table) {
            $table->boolean('notify_files')->default(true)->after('notify_redis');
        });

        Schema::create('file_changes', function (Blueprint $table) {
            $table->id();
            $table->foreignId('server_id')->constrained()->cascadeOnDelete();
            $table->foreignId('server_log_id')->constrained()->cascadeOnDelete();
            $table->string('kind', 10);
            $table->text('path');
            $table->unsignedBigInteger('size')->nullable();
            $table->timestamp('modified_at')->nullable();
            $table->string('mode', 4)->nullable();
            $table->string('owner', 64)->nullable();
            $table->string('group', 64)->nullable();
            $table->char('sha256', 64)->nullable();
            $table->unsignedBigInteger('previous_size')->nullable();
            $table->string('previous_mode', 4)->nullable();
            $table->string('previous_owner', 64)->nullable();
            $table->string('previous_group', 64)->nullable();
            $table->timestamp('detected_at');

            $table->index(['server_id', 'detected_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('file_changes');

        Schema::table('notification_preferences', function (Blueprint $table) {
            $table->dropColumn('notify_files');
        });

        Schema::table('servers', function (Blueprint $table) {
            $table->dropColumn(['file_watch_paths', 'file_watch_excludes', 'file_watch_scanned_at', 'file_watch_count', 'file_watch_missing']);
        });
    }
};
