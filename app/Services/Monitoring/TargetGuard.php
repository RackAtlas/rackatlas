<?php

namespace App\Services\Monitoring;

/**
 * Decides which address a monitor may talk to.
 */
class TargetGuard
{
    /**
     * The address to connect to, or null when the host does not resolve or leads into a private
     * network. Connecting to exactly this address keeps a second DNS answer from changing the target.
     */
    public function resolve(string $host): ?string
    {
        $host = trim($host, '[]');
        $addresses = filter_var($host, FILTER_VALIDATE_IP) ? [$host] : $this->lookup($host);

        if ($addresses === [] || (! config('monitoring.allow_private') && array_filter($addresses, fn (string $ip) => ! $this->isPublic($ip)) !== [])) {
            return null;
        }

        return $addresses[0];
    }

    public function isPublic(string $ip): bool
    {
        return filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) !== false
            // Carrier-grade NAT, also used by VPNs such as Tailscale.
            && ! preg_match('/^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./', $ip);
    }

    /**
     * IPv4 first: not every server has a working IPv6 route.
     *
     * @return array<int, string>
     */
    protected function lookup(string $host): array
    {
        return [
            ...(gethostbynamel($host) ?: []),
            ...array_column(@dns_get_record($host, DNS_AAAA) ?: [], 'ipv6'),
        ];
    }
}
