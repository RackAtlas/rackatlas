<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('status_pages', function (Blueprint $table) {
            // Not unique: a domain that was only typed in must not keep its real owner out.
            $table->string('custom_domain', 253)->nullable()->index()->after('slug');
            $table->string('domain_token', 40)->nullable()->after('custom_domain');
            $table->timestamp('domain_verified_at')->nullable()->after('domain_token');
        });
    }

    public function down(): void
    {
        Schema::table('status_pages', function (Blueprint $table) {
            $table->dropIndex(['custom_domain']);
            $table->dropColumn(['custom_domain', 'domain_token', 'domain_verified_at']);
        });
    }
};
