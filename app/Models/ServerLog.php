<?php

namespace App\Models;

use App\Jobs\ExplainLog;
use App\Services\Ai\AiClient;
use App\Services\Files\FileWatch;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Prunable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * @property int $id
 * @property int $server_id
 * @property string $level
 * @property string $source
 * @property string $message
 * @property string|null $ai_summary What the AI model found in the entry, empty until it answered
 * @property string|null $ai_model
 * @property int $count
 * @property Carbon $occurred_at
 * @property Carbon|null $resolved_at
 * @property int|null $resolved_by The user who resolved it, null when it was resolved automatically
 */
#[Fillable(['server_id', 'level', 'source', 'message', 'ai_summary', 'ai_model', 'count', 'occurred_at', 'resolved_at', 'resolved_by'])]
class ServerLog extends Model
{
    use Prunable;

    public const RETENTION_DAYS = 14;

    /** Changed files are evidence that may matter weeks later (a break-in is often found late), so they stay longer. */
    public const FILES_RETENTION_DAYS = 90;

    public const LEVELS = ['critical', 'error'];

    /** What the log page can be filtered by: a level of the real log entries, or the changed files. */
    public const FILTERS = [...self::LEVELS, FileWatch::LOG_SOURCE];

    public $timestamps = false;

    /**
     * A new entry on a watched server is looked at by the AI model.
     */
    protected static function booted(): void
    {
        static::created(function (ServerLog $log): void {
            if (app(AiClient::class)->enabled() && config('ai.explain_logs') && $log->server?->watch_enabled) {
                ExplainLog::dispatch($log->id)->afterCommit();
            }
        });
    }

    protected function casts(): array
    {
        return [
            'occurred_at' => 'datetime',
            'resolved_at' => 'datetime',
        ];
    }

    /**
     * Entries nobody has marked as resolved yet.
     *
     * @param  Builder<ServerLog>  $query
     */
    public function scopeOpen(Builder $query): void
    {
        $query->whereNull('resolved_at');
    }

    /**
     * Entries of one filter of the log page: "files" are the changed files, a level the other entries of that level.
     *
     * @param  Builder<ServerLog>  $query
     */
    public function scopeFiltered(Builder $query, ?string $filter): void
    {
        if ($filter === FileWatch::LOG_SOURCE) {
            $query->where('source', FileWatch::LOG_SOURCE);
        } elseif ($filter !== null) {
            $query->where('level', $filter)->where('source', '!=', FileWatch::LOG_SOURCE);
        }
    }

    public function resolver(): BelongsTo
    {
        return $this->belongsTo(User::class, 'resolved_by');
    }

    /**
     * @return HasMany<FileChange, $this>
     */
    public function fileChanges(): HasMany
    {
        return $this->hasMany(FileChange::class);
    }

    public function server(): BelongsTo
    {
        return $this->belongsTo(Server::class);
    }

    public function prunable(): Builder
    {
        return static::query()->where(fn (Builder $query) => $query
            ->where(fn (Builder $query) => $query->where('source', '!=', FileWatch::LOG_SOURCE)->where('occurred_at', '<', now()->subDays(self::RETENTION_DAYS)))
            ->orWhere(fn (Builder $query) => $query->where('source', FileWatch::LOG_SOURCE)->where('occurred_at', '<', now()->subDays(self::FILES_RETENTION_DAYS))));
    }
}
