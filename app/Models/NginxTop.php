<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Prunable;
use Illuminate\Database\Eloquent\Relations\BelongsTo;

/**
 * How often one value (a URL, an address of a visitor, ...) was seen in one hour. Addresses of visitors are
 * personal data, so these rows are kept shorter than the plain counts.
 */
#[Fillable(['server_id', 'hour', 'kind', 'site', 'value', 'hash', 'requests', 'bytes'])]
class NginxTop extends Model
{
    use Prunable;

    public const RETENTION_DAYS = 14;

    public $timestamps = false;

    protected function casts(): array
    {
        return ['hour' => 'datetime'];
    }

    public function server(): BelongsTo
    {
        return $this->belongsTo(Server::class);
    }

    public function prunable(): Builder
    {
        return static::where('hour', '<', now()->subDays(self::RETENTION_DAYS));
    }
}
