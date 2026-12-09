<?php

namespace App\Models;

use Database\Factories\McpLogFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Prunable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * One request of an AI assistant to the MCP server: which tool it called with what, and how it went.
 * An OAuth connection is told apart by its client (its access tokens are renewed), a personal token by its own id.
 *
 * @property int $id
 * @property int $user_id
 * @property string|null $client_id
 * @property string|null $access_token_id
 * @property string $method The JSON-RPC method, as "tools/call" or "tools/list"
 * @property string|null $tool The tool of a "tools/call"
 * @property array<string, mixed>|null $arguments
 * @property bool $failed
 * @property string|null $error
 * @property int $duration_ms
 * @property string|null $ip
 * @property string|null $user_agent
 * @property Carbon $created_at
 */
#[Fillable(['user_id', 'client_id', 'access_token_id', 'method', 'tool', 'arguments', 'failed', 'error', 'duration_ms', 'ip', 'user_agent'])]
class McpLog extends Model
{
    /** @use HasFactory<McpLogFactory> */
    use HasFactory;

    use Prunable;

    public const RETENTION_DAYS = 30;

    public const UPDATED_AT = null;

    protected function casts(): array
    {
        return [
            'arguments' => 'array',
            'failed' => 'boolean',
            'created_at' => 'datetime',
        ];
    }

    /**
     * @return BelongsTo<User, $this>
     */
    public function user(): BelongsTo
    {
        return $this->belongsTo(User::class);
    }

    /**
     * @return Builder<McpLog>
     */
    public function prunable(): Builder
    {
        return static::where('created_at', '<', now()->subDays(self::RETENTION_DAYS));
    }
}
