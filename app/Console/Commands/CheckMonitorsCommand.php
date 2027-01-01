<?php

namespace App\Console\Commands;

use App\Models\Monitor;
use App\Services\Monitoring\MonitorRunner;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('monitors:check')]
#[Description('Check the monitors that are due: web pages, ping and ports')]
class CheckMonitorsCommand extends Command
{
    public function handle(MonitorRunner $runner): int
    {
        $count = 0;

        Monitor::query()
            ->where('is_active', true)
            ->with('team')
            ->chunkById(100, function ($monitors) use ($runner, &$count) {
                $due = $monitors->filter->isDue();
                $runner->run($due);
                $count += $due->count();
            });

        $this->info("{$count} monitors checked.");

        return self::SUCCESS;
    }
}
