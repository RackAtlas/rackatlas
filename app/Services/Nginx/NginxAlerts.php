<?php

namespace App\Services\Nginx;

use App\Enums\AlertType;
use App\Models\Server;
use Illuminate\Support\Carbon;

/**
 * What is wrong with the web server right now: nginx does not run, far more requests than usual, many server
 * errors, or one address making a large part of the traffic. An open alert needs a clearly better value to close.
 */
class NginxAlerts
{
    /** A spike is this many times the usual traffic and at least this many requests per second. */
    private const SPIKE_FACTOR = 4;

    private const SPIKE_MIN_RPS = 5;

    /** Percent of requests answered with 5xx, and how many there must be at least. */
    private const ERROR_PERCENT = 5;

    private const ERROR_MIN = 20;

    /** Percent of all requests made by one address, and how many requests it must have made. */
    private const ADDRESS_PERCENT = 40;

    private const ADDRESS_MIN = 1000;

    /**
     * @param  array<int, string>  $openKeys
     * @return array<string, array{0: AlertType, 1: array<string, mixed>}>
     */
    public function detect(Server $server, array $openKeys): array
    {
        if (! $server->has_nginx || $server->ignoresAlert('web') || ! $this->isFresh($server)) {
            return [];
        }

        $found = [];
        $traffic = new NginxTraffic($server);

        if (in_array($server->nginx_info['state'] ?? null, ['failed', 'inactive'], true)) {
            $found['web:down'] = [AlertType::Web, ['state' => $server->nginx_info['state']]];
        }

        $now = $traffic->now();

        if ($now !== null) {
            $usual = $traffic->usualRps();
            $factor = in_array('web:spike', $openKeys, true) ? self::SPIKE_FACTOR / 2 : self::SPIKE_FACTOR;

            if ($usual !== null && $now['rps'] >= self::SPIKE_MIN_RPS && $now['rps'] >= $usual * $factor) {
                $found['web:spike'] = [AlertType::Web, ['value' => round($now['rps'], 1), 'normal' => round($usual, 1)]];
            }

            $percent = $now['requests'] > 0 ? $now['errors'] / $now['requests'] * 100 : 0;
            $open = in_array('web:errors', $openKeys, true);

            if ($percent >= ($open ? self::ERROR_PERCENT - 2 : self::ERROR_PERCENT) && ($open || $now['errors'] >= self::ERROR_MIN)) {
                $found['web:errors'] = [AlertType::Web, ['value' => (int) round($percent), 'count' => $now['errors']]];
            }
        }

        $address = $traffic->busiestAddress();

        if ($address !== null && $address['requests'] >= self::ADDRESS_MIN && $address['share'] >= self::ADDRESS_PERCENT) {
            $found['web:address'] = [AlertType::Web, ['ip' => $address['ip'], 'value' => (int) round($address['share'])]];
        }

        return $found;
    }

    /**
     * Whether nginx was reported lately; without it nothing can be said, neither that a problem is there nor gone.
     */
    public function isFresh(Server $server): bool
    {
        $checked = $server->nginx_info['checked_at'] ?? null;

        return $checked !== null && Carbon::parse($checked)->gt(now()->subMinutes(max(5, $server->silentAfterMinutes())));
    }
}
