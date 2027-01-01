<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('notification_preferences', function (Blueprint $table) {
            $table->boolean('notify_web')->default(true)->after('notify_files');
        });

        // The warnings about the web server belonged to the switch of services until now, so the choice is kept.
        DB::table('notification_preferences')->where('notify_services', false)
            ->update(['notify_web' => false]);
    }

    public function down(): void
    {
        Schema::table('notification_preferences', function (Blueprint $table) {
            $table->dropColumn('notify_web');
        });
    }
};
