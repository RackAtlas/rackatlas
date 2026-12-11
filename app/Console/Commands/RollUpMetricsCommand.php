<?php

namespace App\Console\Commands;

use App\Services\Metrics\HourlyRollup;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('servers:roll-up-metrics')]
#[Description('Sum up the finished hours of the server metrics for the charts of long ranges')]
class RollUpMetricsCommand extends Command
{
    public function handle(HourlyRollup $rollup): int
    {
        $this->info("{$rollup->roll()} hourly rows written.");

        return self::SUCCESS;
    }
}
