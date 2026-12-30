<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    public function up(): void
    {
        Schema::table('servers', function (Blueprint $table) {
            $table->string('jump_host')->nullable();
            $table->unsignedSmallInteger('jump_port')->nullable();
            $table->string('jump_username')->nullable();
            $table->string('jump_auth_type')->nullable();
            $table->text('jump_password')->nullable();
            $table->foreignId('jump_ssh_key_id')->nullable()->constrained('ssh_keys')->restrictOnDelete();
            $table->string('jump_host_fingerprint')->nullable();
        });
    }

    public function down(): void
    {
        Schema::table('servers', function (Blueprint $table) {
            $table->dropConstrainedForeignId('jump_ssh_key_id');
            $table->dropColumn(['jump_host', 'jump_port', 'jump_username', 'jump_auth_type', 'jump_password', 'jump_host_fingerprint']);
        });
    }
};
