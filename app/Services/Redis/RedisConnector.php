<?php

namespace App\Services\Redis;

use App\Services\Ssh\PublicHost;
use Predis\Client;

/**
 * Opens connections to Redis. The address is resolved once and has to be public, like for every other
 * connection the app opens to a customer's machine.
 */
class RedisConnector
{
    public const TIMEOUT = 8;

    public function connect(string $host, int $port, ?string $username, ?string $password, int $database = 0): Client
    {
        $parameters = [
            'scheme' => 'tcp',
            'host' => trim(PublicHost::resolve($host), '[]'),
            'port' => $port,
            'timeout' => self::TIMEOUT,
            'read_write_timeout' => self::TIMEOUT,
        ];

        // Predis selects the database right after connecting.
        if ($database > 0) {
            $parameters['database'] = $database;
        }

        if (filled($password)) {
            $parameters['password'] = $password;

            if (filled($username)) {
                $parameters['username'] = $username;
            }
        }

        $client = new Client($parameters);
        // Connecting here throws on a wrong address or password, so the callers get the error at once.
        $client->connect();

        return $client;
    }
}
