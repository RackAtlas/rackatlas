<?php

namespace App\Console\Commands;

use App\Models\RedisMetric;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('redis:thin-cluster')]
#[Description('Remove the cluster state from old Redis readings, only the recent state is ever shown')]
class ThinRedisClusterCommand extends Command
{
    public function handle(): int
    {
        // The latest reading of every instance keeps its state, also when the instance stopped reporting.
        $latest = RedisMetric::query()->selectRaw('MAX(id) AS id')->groupBy('server_id', 'port')->pluck('id')->flip();
        $cleared = 0;

        RedisMetric::query()
            ->select('id')
            ->whereNotNull('cluster')
            ->where('collected_at', '<', now()->subHours(RedisMetric::CLUSTER_HOURS))
            ->chunkById(1000, function ($rows) use ($latest, &$cleared) {
                $ids = $rows->pluck('id')->reject(fn (int $id) => $latest->has($id));

                $cleared += RedisMetric::query()->whereIn('id', $ids)->update(['cluster' => null]);
            });

        $this->info("{$cleared} cluster states removed.");

        return self::SUCCESS;
    }
}
