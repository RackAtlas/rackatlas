<?php

namespace App\Console\Commands;

use App\Jobs\ScanServerFiles;
use App\Models\Server;
use Illuminate\Console\Attributes\Description;
use Illuminate\Console\Attributes\Signature;
use Illuminate\Console\Command;

#[Signature('servers:scan-files {--server= : Scan only this server id} {--sync : Run now instead of queueing}')]
#[Description('Look for changed files in the watched directories of the servers that are monitored over SSH')]
class ScanServerFilesCommand extends Command
{
    public function handle(): int
    {
        $servers = Server::query()
            ->machines()
            ->with('sshKey')
            ->whereNotNull('file_watch_paths')
            // Servers with the agent scan their files themselves.
            ->whereNot(fn ($query) => $query->viaAgent())
            ->when($this->option('server'), fn ($query, $id) => $query->whereKey($id))
            ->get()
            ->filter(fn (Server $server) => $server->watchesFiles() && $server->hasSshAccess());

        foreach ($servers as $server) {
            $this->option('sync')
                ? ScanServerFiles::dispatchSync($server)
                : ScanServerFiles::dispatch($server);
        }

        $this->info($servers->count().' '.($this->option('sync') ? 'servers scanned.' : 'jobs queued.'));

        return self::SUCCESS;
    }
}
