<?php

namespace App\Services\Monitoring;

/**
 * The public DNS records of a name.
 */
class DnsRecords
{
    /**
     * @return array<int, string>
     */
    public function txt(string $name): array
    {
        return array_column(@dns_get_record($name, DNS_TXT) ?: [], 'txt');
    }

    /**
     * @return array<int, string>
     */
    public function cname(string $name): array
    {
        return array_column(@dns_get_record($name, DNS_CNAME) ?: [], 'target');
    }
}
