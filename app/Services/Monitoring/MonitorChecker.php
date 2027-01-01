<?php

namespace App\Services\Monitoring;

use App\Enums\MonitorType;
use App\Models\Monitor;
use GuzzleHttp\Psr7\Uri;
use Illuminate\Http\Client\Pool;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Process;
use Psr\Http\Message\RequestInterface;
use Psr\Http\Message\ResponseInterface;
use Psr\Http\Message\UriInterface;
use RuntimeException;
use Throwable;

/**
 * Asks the targets of monitors whether they are there. Web pages are asked all at once, so one
 * slow site does not hold up the others.
 */
class MonitorChecker
{
    public function __construct(private readonly TargetGuard $guard) {}

    /**
     * @param  iterable<Monitor>  $monitors
     * @return array<int, CheckResult> by monitor id
     */
    public function check(iterable $monitors): array
    {
        $results = [];
        $web = [];

        foreach ($monitors as $monitor) {
            $host = $monitor->type === MonitorType::Http ? (string) parse_url($monitor->target, PHP_URL_HOST) : $monitor->target;
            $ip = $this->guard->resolve($host);

            if ($ip === null) {
                $results[$monitor->id] = new CheckResult(false, message: 'Host not found or its address is not allowed');
            } elseif ($monitor->type === MonitorType::Http) {
                $web[$monitor->id] = [$monitor, $ip];
            } else {
                $results[$monitor->id] = $monitor->type === MonitorType::Ping
                    ? $this->ping($ip, $monitor->timeout_seconds)
                    : $this->port($ip, (int) $monitor->port, $monitor->timeout_seconds);
            }
        }

        return $results + $this->http($web);
    }

    /**
     * @param  array<int, array{0: Monitor, 1: string}>  $targets
     * @return array<int, CheckResult>
     */
    private function http(array $targets): array
    {
        if ($targets === []) {
            return [];
        }

        $times = [];

        $responses = Http::pool(function (Pool $pool) use ($targets, &$times) {
            foreach ($targets as $id => [$monitor, $ip]) {
                $url = new Uri($monitor->target);
                $port = $url->getPort() ?? ($url->getScheme() === 'https' ? 443 : 80);

                $pool->as((string) $id)
                    ->timeout($monitor->timeout_seconds)
                    ->connectTimeout($monitor->timeout_seconds)
                    ->withUserAgent(config('monitoring.user_agent'))
                    ->withHeaders([
                        'Accept' => 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
                        'Accept-Language' => 'sk,cs;q=0.9,en;q=0.8',
                    ])
                    ->withOptions([
                        'curl' => [CURLOPT_RESOLVE => ["{$url->getHost()}:{$port}:{$ip}"]],
                        'allow_redirects' => [
                            'max' => 5,
                            'protocols' => ['http', 'https'],
                            'on_redirect' => function (RequestInterface $request, ResponseInterface $response, UriInterface $next): void {
                                if ($this->guard->resolve($next->getHost()) === null) {
                                    throw new RuntimeException('Redirect to an address that is not allowed');
                                }
                            },
                        ],
                        // Only the status matters, the page is not downloaded into memory.
                        'stream' => false,
                        'sink' => fopen('/dev/null', 'w'),
                        'on_stats' => function ($stats) use ($id, &$times) {
                            $times[$id] = ($times[$id] ?? 0) + (int) round(($stats->getTransferTime() ?? 0) * 1000);
                        },
                    ])
                    ->get($monitor->target);
            }
        }, concurrency: 20);

        $results = [];

        foreach ($targets as $id => [$monitor]) {
            $response = $responses[(string) $id] ?? null;

            if (! $response instanceof Response) {
                $results[$id] = new CheckResult(false, message: $this->shorten($response instanceof Throwable ? $response->getMessage() : 'No response'));

                continue;
            }

            $status = $response->status();
            $isUp = $monitor->expected_status === null ? $status < 400 : $status === $monitor->expected_status;

            $results[$id] = new CheckResult($isUp, $times[$id] ?? null, "HTTP {$status}");
        }

        return $results;
    }

    private function ping(string $ip, int $timeout): CheckResult
    {
        // -W is in seconds on Linux and in milliseconds on macOS, which also has ping6 for IPv6.
        $mac = PHP_OS_FAMILY === 'Darwin';
        $binary = $mac && str_contains($ip, ':') ? 'ping6' : 'ping';
        $wait = $binary === 'ping6' ? [] : ['-W', (string) ($mac ? $timeout * 1000 : $timeout)];

        try {
            $process = Process::timeout($timeout + 2)->run([$binary, '-c', '1', ...$wait, $ip]);
        } catch (Throwable $e) {
            return new CheckResult(false, message: 'No reply to ping');
        }

        if (! $process->successful()) {
            return new CheckResult(false, message: $this->shorten(trim($process->errorOutput()) ?: 'No reply to ping'));
        }

        preg_match('/time[=<]([\d.]+)/', $process->output(), $time);

        return new CheckResult(true, isset($time[1]) ? (int) round((float) $time[1]) : null);
    }

    private function port(string $ip, int $port, int $timeout): CheckResult
    {
        $address = str_contains($ip, ':') ? "[{$ip}]" : $ip;
        $started = hrtime(true);
        $socket = @stream_socket_client("tcp://{$address}:{$port}", $errorCode, $error, $timeout);

        if ($socket === false) {
            return new CheckResult(false, message: $this->shorten($error ?: 'Connection failed'));
        }

        fclose($socket);

        return new CheckResult(true, (int) round((hrtime(true) - $started) / 1e6));
    }

    private function shorten(string $message): string
    {
        return mb_strimwidth($message, 0, 250, '…');
    }
}
