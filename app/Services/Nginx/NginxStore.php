<?php

namespace App\Services\Nginx;

use App\Models\NginxTop;
use App\Models\Server;

/**
 * Stores the NGINX sections of one report: the current state on the server, a sample per site and the
 * most frequent values added to their hour.
 */
class NginxStore
{
    public function __construct(private readonly NginxParser $parser) {}

    /**
     * @param  array<string, string>  $sections
     */
    public function store(Server $server, array $sections): void
    {
        if (! isset($sections['NGINX'])) {
            return;
        }

        $data = $this->parser->parse($sections['NGINX']);
        $error = trim($sections['NGINX_ERROR'] ?? '');

        $server->forceFill(['nginx_info' => [
            ...$data['info'],
            'error' => $error === '' ? null : mb_substr($error, 0, 300),
            'checked_at' => now()->toIso8601String(),
        ]])->save();

        // Without the time since the previous report (the first one) there is nothing to count yet.
        if ($data['seconds'] === null || ($error !== '' && $data['sites'] === [])) {
            return;
        }

        $this->storeSamples($server, $data);
        $this->storeTops($server, $data['tops']);
    }

    /**
     * @param  array{info: array{stub: array{active: int}|null}, seconds: int, peaks: array<string, int>, unique: array<string, int>, sites: list<array<string, int|float|string>>}  $data
     */
    private function storeSamples(Server $server, array $data): void
    {
        // A quiet minute is recorded too, so the chart shows zero and not a gap.
        $sites = $data['sites'] ?: [['site' => '']];
        $now = now();

        foreach ($sites as $site) {
            $server->nginxSamples()->create([
                ...$site,
                'seconds' => $data['seconds'],
                'peak' => $data['peaks'][$site['site']] ?? null,
                'ips' => $data['unique'][$site['site']] ?? null,
                'total_peak' => $data['peaks'][NginxParser::TOTAL] ?? null,
                'total_ips' => $data['unique'][NginxParser::TOTAL] ?? null,
                'connections' => $data['info']['stub']['active'] ?? null,
                'collected_at' => $now,
            ]);
        }
    }

    /**
     * @param  list<array{kind: string, site: string, value: string, requests: int, bytes: int}>  $tops
     */
    private function storeTops(Server $server, array $tops): void
    {
        if ($tops === []) {
            return;
        }

        $hour = now()->startOfHour();
        $rows = [];

        foreach ($tops as $top) {
            $hash = sha1($top['site']."\t".$top['value']);
            $key = $top['kind'].$hash;

            $rows[$key] = [
                ...$top,
                'server_id' => $server->id,
                'hour' => $hour->toDateTimeString(),
                'hash' => $hash,
                'requests' => $top['requests'] + ($rows[$key]['requests'] ?? 0),
                'bytes' => $top['bytes'] + ($rows[$key]['bytes'] ?? 0),
            ];
        }

        NginxTop::query()
            ->where('server_id', $server->id)
            ->where('hour', $hour->toDateTimeString())
            ->whereIn('hash', array_column($rows, 'hash'))
            ->get(['kind', 'hash', 'requests', 'bytes'])
            ->each(function (NginxTop $known) use (&$rows) {
                $key = $known->kind.$known->hash;

                if (isset($rows[$key])) {
                    $rows[$key]['requests'] += $known->requests;
                    $rows[$key]['bytes'] += $known->bytes;
                }
            });

        NginxTop::query()->upsert(array_values($rows), ['server_id', 'hour', 'kind', 'hash'], ['requests', 'bytes']);
    }
}
