<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration
{
    /**
     * One row per request of an AI assistant to the MCP server, so the user sees what each client called.
     */
    public function up(): void
    {
        Schema::create('mcp_logs', function (Blueprint $table) {
            $table->id();
            $table->foreignId('user_id')->constrained()->cascadeOnDelete();
            $table->string('client_id', 100)->nullable()->index();
            $table->string('access_token_id', 100)->nullable()->index();
            $table->string('method', 100);
            $table->string('tool', 100)->nullable();
            $table->json('arguments')->nullable();
            $table->boolean('failed')->default(false);
            $table->string('error', 500)->nullable();
            $table->unsignedInteger('duration_ms');
            $table->string('ip', 45)->nullable();
            $table->string('user_agent')->nullable();
            $table->timestamp('created_at')->useCurrent()->index();
            $table->index(['user_id', 'created_at']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('mcp_logs');
    }
};
