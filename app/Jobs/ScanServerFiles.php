<?php

namespace App\Jobs;

use App\Models\Server;
use App\Services\Files\FileWatchSsh;
use Illuminate\Contracts\Queue\ShouldBeUnique;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class ScanServerFiles implements ShouldBeUnique, ShouldQueue
{
    use Dispatchable, InteractsWithQueue, SerializesModels;

    public int $tries = 1;

    public int $timeout = 200;

    public int $uniqueFor = 280;

    public bool $deleteWhenMissingModels = true;

    public function __construct(public Server $server) {}

    public function uniqueId(): string
    {
        return (string) $this->server->id;
    }

    public function handle(FileWatchSsh $files): void
    {
        $files->scan($this->server);
    }
}
