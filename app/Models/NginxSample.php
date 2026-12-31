<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Prunable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Support\Carbon;

/**
 * What nginx served for one site between two reports of the agent.
 *
 * @property Carbon $collected_at
 */
#[Fillable([
    'server_id', 'collected_at', 'site', 'seconds', 'requests', 'bytes', 'status_2xx', 'status_3xx', 'status_4xx',
    'status_5xx', 'bots', 'peak', 'ips', 'total_peak', 'total_ips', 'timed_requests', 'time_sum', 'time_max', 'slow', 'connections',
])]
class NginxSample extends Model
{
    use Prunable;

    public const RETENTION_DAYS = 30;

    public $timestamps = false;

    protected function casts(): array
    {
        return ['collected_at' => 'datetime'];
    }

    public function server(): BelongsTo
    {
        return $this->belongsTo(Server::class);
    }

    public function prunable(): Builder
    {
        return static::where('collected_at', '<', now()->subDays(self::RETENTION_DAYS));
    }
}
