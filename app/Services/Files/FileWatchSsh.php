<?php

namespace App\Services\Files;

use App\Exceptions\MetricsCollectionException;
use App\Models\Server;
use App\Services\Ssh\RemoteShell;
use RuntimeException;

/**
 * Scans the watched directories of a server that is read over SSH. It runs the very same `files_scan` function as
 * the agent (cut out of the agent script), with sudo when the login user may use it. The list of the previous scan
 * is kept on the server, in ~/.cache/rackatlas of the login user, readable by that user only.
 */
class FileWatchSsh
{
    public const BEGIN_MARKER = '# ---- files_scan: begin ----';

    public const END_MARKER = '# ---- files_scan: end ----';

    public function __construct(
        private readonly RemoteShell $shell,
        private readonly FileWatch $files,
    ) {}

    /**
     * Scan the server and store what changed.
     *
     * @throws MetricsCollectionException when the server cannot be reached
     */
    public function scan(Server $server): void
    {
        $config = $this->files->config($server);

        if ($config === '') {
            return;
        }

        $result = $this->shell->run($server, $this->script($server, $config), 180);
        $scan = $this->files->parse($result->output);

        if ($scan === null) {
            throw new RuntimeException('The file scan of '.$server->name.' failed: '.mb_substr(trim($result->error ?: $result->output), 0, 300));
        }

        $this->files->store($server, $scan);
    }

    public function script(Server $server, string $config): string
    {
        $base = '"${HOME:-/tmp}/.cache/rackatlas/files-'.$server->id;

        return implode("\n", [
            'FILES_SUDO="$S"',
            self::function(),
            'umask 077',
            'mkdir -p "${HOME:-/tmp}/.cache/rackatlas" || exit 70',
            'C='.$base.'.conf"',
            'printf %s '.escapeshellarg(base64_encode($config)).' | base64 -d > "$C" || exit 71',
            'files_scan "$C" '.$base.'.list" '.$base.'.new" '.$base.'.work" && mv -f '.$base.'.new" '.$base.'.list"',
        ]);
    }

    /**
     * The `files_scan` function of the agent script, so both ways of collecting compare files the same way.
     */
    public static function function(): string
    {
        $agent = (string) file_get_contents(base_path('agent/package/usr/bin/rackatlas-agent'));
        $start = strpos($agent, self::BEGIN_MARKER);
        $end = strpos($agent, self::END_MARKER);

        if ($start === false || $end === false || $end < $start) {
            throw new RuntimeException('The files_scan function was not found in the agent script.');
        }

        return substr($agent, $start, $end - $start + strlen(self::END_MARKER));
    }
}
