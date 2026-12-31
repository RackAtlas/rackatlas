<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        // The busiest second and the different addresses between two reports, of the site and of the whole server.
        Schema::table('nginx_samples', function (Blueprint $table) {
            $table->unsignedInteger('peak')->nullable()->after('connections');
            $table->unsignedInteger('ips')->nullable()->after('peak');
            $table->unsignedInteger('total_peak')->nullable()->after('ips');
            $table->unsignedInteger('total_ips')->nullable()->after('total_peak');
        });
    }

    public function down(): void
    {
        Schema::table('nginx_samples', function (Blueprint $table) {
            $table->dropColumn(['peak', 'ips', 'total_peak', 'total_ips']);
        });
    }
};
