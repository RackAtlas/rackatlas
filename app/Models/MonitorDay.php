<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\MassPrunable;
use Illuminate\Database\Eloquent\Model;

/**
 * How many checks of a monitor passed on one day (UTC).
 *
 * @property int $monitor_id
 * @property string $day
 * @property int $checks
 * @property int $up
 */
#[Fillable(['monitor_id', 'day', 'checks', 'up'])]
class MonitorDay extends Model
{
    use MassPrunable;

    public const KEEP_DAYS = 90;

    public $timestamps = false;

    public static function count(int $monitorId, bool $isUp): void
    {
        $key = ['monitor_id' => $monitorId, 'day' => now()->toDateString()];

        static::query()->insertOrIgnore($key);
        static::query()->where($key)->incrementEach(['checks' => 1, 'up' => (int) $isUp]);
    }

    /**
     * @return Builder<MonitorDay>
     */
    public function prunable(): Builder
    {
        return static::where('day', '<', now()->subDays(self::KEEP_DAYS)->toDateString());
    }
}
