<?php

namespace App\Services\Nginx;

/**
 * Reads the NGINX section of the agent (see nginx_section in agent/package/usr/bin/rackatlas-agent). The fields are
 * separated by tabs. Every line is optional and a line that does not look right is skipped, because the section
 * comes from a machine we do not control and holds what any visitor of its website can send.
 */
class NginxParser
{
    public const KINDS = ['url', 'ip', 'agent', 'referrer', 'method', 'code', 'notfound', 'servererror', 'slow', 'country'];

    private const MAX_SITES = 40;

    private const MAX_TOPS = 400;

    /** The keys of peaks and unique addresses of the whole server. */
    public const TOTAL = '';

    private const MAX_ERRORS = 20;

    /**
     * @return array{info: array{state: string|null, version: string|null, stub: array{active: int, reading: int, writing: int, waiting: int}|null, skipped: int, errors: list<array{level: string, count: int, message: string}>}, seconds: int|null, peaks: array<string, int>, unique: array<string, int>, sites: list<array<string, int|float|string>>, tops: list<array{kind: string, site: string, value: string, requests: int, bytes: int}>}
     */
    public function parse(string $section): array
    {
        $info = ['state' => null, 'version' => null, 'stub' => null, 'skipped' => 0, 'errors' => []];
        $seconds = null;
        $sites = [];
        $tops = [];
        $peaks = [];
        $unique = [];

        foreach (explode("\n", $section) as $line) {
            $parts = explode("\t", mb_scrub(rtrim($line, "\r")));
            $kind = array_shift($parts);

            if ($kind === 'state' && count($parts) === 1 && preg_match('/^[a-z-]{2,20}$/', $parts[0]) === 1) {
                $info['state'] = $parts[0];
            } elseif ($kind === 'version' && count($parts) === 1) {
                $info['version'] = mb_substr($parts[0], 0, 60);
            } elseif ($kind === 'stub' && count($parts) === 4 && $this->numbers($parts)) {
                $info['stub'] = array_combine(['active', 'reading', 'writing', 'waiting'], array_map('intval', $parts));
            } elseif ($kind === 'seconds' && count($parts) === 1 && $this->numbers($parts)) {
                $seconds = min(max((int) $parts[0], 1), 4294967295);
            } elseif ($kind === 'skipped' && count($parts) === 1 && $this->numbers($parts)) {
                $info['skipped'] = (int) $parts[0];
            } elseif (($kind === 'peak' || $kind === 'unique') && count($parts) === 2 && $this->numbers([$parts[1]]) && count($peaks) + count($unique) < self::MAX_SITES * 4) {
                $value = min((int) $parts[1], 4294967295);

                if ($kind === 'peak') {
                    $peaks[mb_substr($parts[0], 0, 100)] = $value;
                } else {
                    $unique[mb_substr($parts[0], 0, 100)] = $value;
                }
            } elseif ($kind === 'site' && count($parts) === 12 && count($sites) < self::MAX_SITES) {
                $site = $this->site($parts);

                if ($site !== null) {
                    $sites[] = $site;
                }
            } elseif ($kind === 'top' && count($parts) === 5 && count($tops) < self::MAX_TOPS
                && in_array($parts[0], self::KINDS, true) && $this->numbers([$parts[1], $parts[2]])) {
                $tops[] = [
                    'kind' => $parts[0],
                    'site' => mb_substr($parts[3], 0, 100),
                    'value' => mb_substr($parts[4], 0, 255),
                    'requests' => (int) $parts[1],
                    'bytes' => (int) $parts[2],
                ];
            } elseif ($kind === 'error' && count($parts) === 3 && count($info['errors']) < self::MAX_ERRORS
                && in_array($parts[0], ['warn', 'error', 'crit', 'alert', 'emerg'], true) && $this->numbers([$parts[1]])) {
                $info['errors'][] = ['level' => $parts[0], 'count' => (int) $parts[1], 'message' => mb_substr($parts[2], 0, 300)];
            }
        }

        return ['info' => $info, 'seconds' => $seconds, 'peaks' => $peaks, 'unique' => $unique, 'sites' => $sites, 'tops' => $tops];
    }

    /**
     * @param  list<string>  $parts  name, requests, bytes, 2xx, 3xx, 4xx, 5xx, bots, timed, time sum, time max, slow
     * @return array<string, int|float|string>|null
     */
    private function site(array $parts): ?array
    {
        $counts = [...array_slice($parts, 1, 8), $parts[11]];

        if (! $this->numbers($counts) || ! is_numeric($parts[9]) || ! is_numeric($parts[10])) {
            return null;
        }

        [$requests, $bytes, $status2xx, $status3xx, $status4xx, $status5xx, $bots, $timed, $slow] = array_map('intval', $counts);

        return [
            'site' => mb_substr($parts[0], 0, 100),
            'requests' => $requests,
            'bytes' => $bytes,
            'status_2xx' => $status2xx,
            'status_3xx' => $status3xx,
            'status_4xx' => $status4xx,
            'status_5xx' => $status5xx,
            'bots' => $bots,
            'timed_requests' => $timed,
            'time_sum' => max((float) $parts[9], 0),
            'time_max' => max((float) $parts[10], 0),
            'slow' => $slow,
        ];
    }

    /**
     * @param  array<int, string>  $values
     */
    private function numbers(array $values): bool
    {
        foreach ($values as $value) {
            if (! ctype_digit($value) || strlen($value) > 18) {
                return false;
            }
        }

        return true;
    }
}
