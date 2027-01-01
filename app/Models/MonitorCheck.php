<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

#[Fillable(['monitor_id', 'is_up', 'response_ms', 'message', 'checked_at'])]
class MonitorCheck extends Model
{
    use MassPrunable;

    public $timestamps = false;

    protected function casts(): array
    {
        return ['is_up' => 'boolean', 'checked_at' => 'datetime'];
    }

    public function monitor(): BelongsTo
    {
        return $this->belongsTo(Monitor::class);
    }

    /**
     * @return Builder<MonitorCheck>
     */
    public function prunable(): Builder
    {
        return static::where('checked_at', '<', now()->subDays(config('monitoring.keep_days')));
    }
}
