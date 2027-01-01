<?php

namespace App\Models;

use App\Enums\MonitorType;
use Database\Factories\MonitorFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Support\Carbon;

/**
 * Something watched from the outside: a web page, a host that answers ping or an open port.
 *
 * @property int $id
 * @property int $team_id
 * @property string $name
 * @property array<int, string>|null $tags
 * @property MonitorType $type
 * @property string $target
 * @property int|null $port
 * @property int $interval_minutes
 * @property int $timeout_seconds
 * @property int $retries
 * @property int|null $expected_status
 * @property bool $is_active
 * @property string $status pending, up or down
 * @property int $failures
 * @property int|null $response_ms
 * @property string|null $message
 * @property Carbon|null $last_checked_at
 * @property Carbon|null $status_changed_at
 */
#[Fillable(['team_id', 'name', 'tags', 'type', 'target', 'port', 'interval_minutes', 'timeout_seconds', 'retries', 'expected_status', 'is_active'])]
class Monitor extends Model
{
    /** @use HasFactory<MonitorFactory> */
    use HasFactory;

    protected $attributes = [
        'interval_minutes' => 1,
        'timeout_seconds' => 10,
        'retries' => 1,
        'is_active' => true,
        'status' => 'pending',
        'failures' => 0,
    ];

    protected function casts(): array
    {
        return [
            'type' => MonitorType::class,
            'tags' => 'array',
            'is_active' => 'boolean',
            'last_checked_at' => 'datetime',
            'status_changed_at' => 'datetime',
        ];
    }

    public function team(): BelongsTo
    {
        return $this->belongsTo(Team::class);
    }

    public function checks(): HasMany
    {
        return $this->hasMany(MonitorCheck::class);
    }

    /**
     * Active and not checked for its interval. The cron does not start on the exact second, so a few
     * seconds of slack keep a one minute monitor from being checked only every other minute.
     */
    public function isDue(): bool
    {
        return $this->is_active && ($this->last_checked_at === null
            || $this->last_checked_at->lte(now()->subMinutes($this->interval_minutes)->addSeconds(15)));
    }
}
