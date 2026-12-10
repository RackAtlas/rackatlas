<?php

namespace App\Services\Files;

use App\Models\FileChange;
use App\Models\Server;
use App\Models\ServerLog;
use App\Services\Alerts\AlertEvaluator;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Watching the files of a server for changes. The scan itself runs on the server (the `files_scan` function of the
 * agent, also run over SSH by FileWatchSsh) and compares the metadata of every file with the previous scan. This
 * class builds its config, reads its report (the FILES section) and stores what changed: one entry in the server
 * log per scan with changes, the files hanging on it, and one notification.
 */
class FileWatch
{
    /** Skipped in every watched directory unless the server says otherwise: they change all the time on their own. */
    public const DEFAULT_EXCLUDES = ['vendor', 'node_modules', '.git', 'storage', 'cache', 'sessions', '*.log'];

    public const MAX_PATHS = 10;

    public const MAX_EXCLUDES = 30;

    /** Directories that are never watched: the kernel and device trees, and the whole disk. */
    public const FORBIDDEN_PATHS = ['/', '/proc', '/sys', '/dev', '/run'];

    /** A scan runs this often, in seconds (the agent has the same value in FILES_EVERY). */
    public const INTERVAL_SECONDS = 300;

    public const LOG_SOURCE = 'files';

    public function __construct(private readonly AlertEvaluator $alerts) {}

    /**
     * The config the scan reads: "P <directory>" per watched directory, "X <name>" per skipped name. Empty when
     * nothing is watched, which switches the scan off.
     */
    public function config(Server $server): string
    {
        if (! $server->watchesFiles()) {
            return '';
        }

        $lines = [
            ...array_map(fn (string $path) => 'P '.$path, $server->file_watch_paths ?? []),
            ...array_map(fn (string $name) => 'X '.$name, $server->file_watch_excludes ?? []),
        ];

        return implode("\n", $lines)."\n";
    }

    /**
     * Read the FILES section. Lines that do not fit the format are skipped.
     *
     * @return array{files: int, added: int, modified: int, deleted: int, baseline: bool, truncated: bool, missing: list<string>, changes: list<array<string, mixed>>}|null
     */
    public function parse(string $section): ?array
    {
        $scan = null;
        $missing = [];
        $changes = [];

        foreach (preg_split('/\r\n|\n|\r/', $section) ?: [] as $line) {
            if (preg_match('/^scan (\d+) (\d+) (\d+) (\d+) ([01]) ([01])$/', $line, $match) === 1) {
                $scan = [
                    'files' => (int) $match[1],
                    'added' => (int) $match[2],
                    'modified' => (int) $match[3],
                    'deleted' => (int) $match[4],
                    'baseline' => $match[5] === '1',
                    'truncated' => $match[6] === '1',
                ];

                continue;
            }

            if (str_starts_with($line, 'missing /')) {
                $missing[] = mb_substr(substr($line, 8), 0, 4096);

                continue;
            }

            $change = $this->change($line);

            if ($change !== null) {
                $changes[] = $change;
            }
        }

        if ($scan === null) {
            return null;
        }

        return [...$scan, 'missing' => array_slice($missing, 0, self::MAX_PATHS), 'changes' => $scan['baseline'] ? [] : $changes];
    }

    /**
     * Store a scan. Returns the log entry when files changed, otherwise null.
     *
     * @param  array{files: int, added: int, modified: int, deleted: int, baseline: bool, truncated: bool, missing: list<string>, changes: list<array<string, mixed>>}  $scan
     */
    public function store(Server $server, array $scan): ?ServerLog
    {
        $changed = ! $scan['baseline'] && ($scan['added'] + $scan['modified'] + $scan['deleted']) > 0;

        $log = DB::transaction(function () use ($server, $scan, $changed) {
            $server->forceFill([
                'file_watch_scanned_at' => now(),
                'file_watch_count' => min($scan['files'], 4294967295),
                'file_watch_missing' => $scan['missing'] ?: null,
            ])->save();

            if (! $changed) {
                return null;
            }

            $log = $server->logs()->create([
                'level' => 'error',
                'source' => self::LOG_SOURCE,
                'message' => $this->message($scan),
                'count' => 1,
                'occurred_at' => now(),
            ]);

            foreach (array_chunk($scan['changes'], 100) as $chunk) {
                FileChange::query()->insert(array_map(fn (array $change) => [
                    ...$change,
                    'server_id' => $server->id,
                    'server_log_id' => $log->id,
                    'detected_at' => now(),
                ], $chunk));
            }

            return $log;
        });

        if ($log !== null && ! $server->in_maintenance && ! $server->ignoresAlert('files')) {
            $this->alerts->notifyFiles($server, [
                'added' => $scan['added'],
                'modified' => $scan['modified'],
                'deleted' => $scan['deleted'],
                'path' => $scan['changes'][0]['path'] ?? null,
                'changes' => array_map(fn (array $change) => ['kind' => $change['kind'], 'path' => $change['path']], $scan['changes']),
            ]);
        }

        return $log;
    }

    /**
     * The text of the log entry: the counts and the first paths. The full list is in the file changes.
     *
     * @param  array{added: int, modified: int, deleted: int, truncated: bool, changes: list<array<string, mixed>>}  $scan
     */
    private function message(array $scan): string
    {
        $parts = array_filter([
            $scan['added'] > 0 ? $scan['added'].' added' : null,
            $scan['modified'] > 0 ? $scan['modified'].' modified' : null,
            $scan['deleted'] > 0 ? $scan['deleted'].' deleted' : null,
        ]);

        $paths = array_slice(array_column($scan['changes'], 'path'), 0, 3);
        $more = ($scan['added'] + $scan['modified'] + $scan['deleted']) - count($paths);

        return mb_substr('Files changed: '.implode(', ', $parts)
            .($paths !== [] ? ' ('.implode(', ', $paths).($more > 0 ? ', …' : '').')' : ''), 0, 2000);
    }

    /**
     * One change line: kind, path, size, mtime, mode, owner, group, sha256, old size, old mode, old owner, old group.
     *
     * @return array<string, mixed>|null
     */
    private function change(string $line): ?array
    {
        $fields = explode("\t", $line);

        if (count($fields) !== 12 || ! in_array($fields[0], ['A', 'M', 'D'], true) || ! str_starts_with($fields[1], '/')) {
            return null;
        }

        [$kind, $path, $size, $mtime, $mode, $owner, $group, $sha256, $previousSize, $previousMode, $previousOwner, $previousGroup] = $fields;

        return [
            'kind' => ['A' => 'added', 'M' => 'modified', 'D' => 'deleted'][$kind],
            'path' => mb_substr($path, 0, 4096),
            'size' => $this->number($size),
            'modified_at' => ctype_digit($mtime) && (int) $mtime > 0 && (int) $mtime < 4102444800 ? Carbon::createFromTimestamp((int) $mtime) : null,
            'mode' => $this->mode($mode),
            'owner' => $this->name($owner),
            'group' => $this->name($group),
            'sha256' => preg_match('/^[a-f0-9]{64}$/', $sha256) === 1 ? $sha256 : null,
            'previous_size' => $this->number($previousSize),
            'previous_mode' => $this->mode($previousMode),
            'previous_owner' => $this->name($previousOwner),
            'previous_group' => $this->name($previousGroup),
        ];
    }

    private function number(string $value): ?int
    {
        return ctype_digit($value) && strlen($value) <= 18 ? (int) $value : null;
    }

    private function mode(string $value): ?string
    {
        return preg_match('/^[0-7]{1,4}$/', $value) === 1 ? $value : null;
    }

    private function name(string $value): ?string
    {
        return $value !== '' && preg_match('/[\x00-\x1F\x7F]/', $value) !== 1 ? mb_substr($value, 0, 64) : null;
    }
}
