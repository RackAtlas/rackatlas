<?php

namespace App\Services\Ssh;

use App\Enums\ServerAuthType;
use App\Enums\ServerErrorType;
use App\Enums\ServerStatus;
use App\Exceptions\HostKeyMismatchException;
use App\Exceptions\JumpHostException;
use App\Exceptions\MetricsCollectionException;
use App\Models\Server;
use App\Models\ServerMetric;
use Illuminate\Support\Facades\DB;
use phpseclib4\Crypt\PublicKeyLoader;
use phpseclib4\Net\SFTP;
use phpseclib4\Net\SSH2;
use Throwable;

class ServerMetricsCollector
{
    private const CONNECT_TIMEOUT = 10;

    private const COMMAND_TIMEOUT = 20;

    public function __construct(private readonly MetricsParser $parser) {}

    /**
     * Collect and store the metrics of one server. Every failure is written to the
     * server_errors table and the server is marked offline.
     */
    public function collect(Server $server): ?ServerMetric
    {
        try {
            $data = $this->parser->parse($this->run($server));

            $metric = $this->store($server, $data);

            $server->forceFill([
                'status' => ServerStatus::Online,
                'last_checked_at' => now(),
                'last_seen_at' => now(),
            ])->save();

            return $metric;
        } catch (MetricsCollectionException $e) {
            $this->recordError($server, $e->type, $e->getMessage());
        } catch (Throwable $e) {
            $this->recordError($server, ServerErrorType::Unknown, $e->getMessage(), [
                'exception' => $e::class,
            ]);
        }

        return null;
    }

    public function recordError(Server $server, ServerErrorType $type, string $message, array $context = []): void
    {
        $server->errors()->create([
            'type' => $type,
            'message' => mb_substr($message, 0, 2000),
            'context' => $context ?: null,
            'occurred_at' => now(),
        ]);

        $server->forceFill([
            'status' => ServerStatus::Offline,
            'last_checked_at' => now(),
        ])->save();
    }

    /**
     * @throws MetricsCollectionException
     */
    public function connect(Server $server): SSH2
    {
        return $this->open($server, SSH2::class);
    }

    /**
     * The same login as connect(), but as an SFTP session for moving files.
     *
     * @throws MetricsCollectionException
     */
    public function connectSftp(Server $server): SFTP
    {
        return $this->open($server, SFTP::class);
    }

    /**
     * @template TConnection of SSH2
     *
     * @param  class-string<TConnection>  $class
     * @return TConnection
     *
     * @throws MetricsCollectionException
     */
    private function open(Server $server, string $class): SSH2
    {
        $credential = $this->credential($server);

        $jump = JumpHost::forServer($server);

        try {
            $tunnel = null;

            if ($jump === null) {
                $ssh = new $class(PublicHost::resolve($server->host), $server->port, self::CONNECT_TIMEOUT);
            } else {
                // Behind a jump host the address is resolved there and may well be a private one.
                $session = JumpSession::open($jump, self::CONNECT_TIMEOUT);
                $tunnel = $session->openTunnel($server->host, $server->port, self::CONNECT_TIMEOUT);
                $ssh = new $class($tunnel, $server->port, self::CONNECT_TIMEOUT);
            }

            $ssh->setTimeout(self::COMMAND_TIMEOUT);

            $fingerprint = HostKeyVerifier::fingerprint($ssh);
            HostKeyVerifier::assertTrusted($server->ssh_host_fingerprint, $fingerprint);

            $loggedIn = $ssh->login($server->username, $credential);
        } catch (JumpHostException $e) {
            throw new MetricsCollectionException($e->type, $e->getMessage());
        } catch (HostKeyMismatchException $e) {
            throw new MetricsCollectionException(ServerErrorType::Connection, $e->getMessage());
        } catch (Throwable $e) {
            throw new MetricsCollectionException(
                ServerErrorType::Connection,
                __('Could not connect to :host on port :port.', ['host' => $server->host, 'port' => $server->port], 'en').' '.$e->getMessage(),
            );
        }

        if (! $loggedIn) {
            throw new MetricsCollectionException(
                ServerErrorType::Authentication,
                $server->auth_type === ServerAuthType::Key
                    ? __('The server rejected the SSH key.', [], 'en')
                    : __('Authentication failed. Check the username and password.', [], 'en'),
            );
        }

        if ($server->ssh_host_fingerprint === null) {
            $server->forceFill(['ssh_host_fingerprint' => $fingerprint])->save();
        }

        if ($jump !== null && $server->jump_host_fingerprint === null) {
            $server->forceFill(['jump_host_fingerprint' => $session->fingerprint()])->save();
        }

        return $ssh;
    }

    /**
     * @throws MetricsCollectionException
     */
    private function run(Server $server): string
    {
        $ssh = $this->connect($server);

        try {
            $output = $ssh->exec('sh -c '.escapeshellarg(MetricsParser::SCRIPT));
        } catch (Throwable $e) {
            throw new MetricsCollectionException(ServerErrorType::Command, 'The command failed: '.$e->getMessage());
        } finally {
            $ssh->disconnect();
        }

        if (! is_string($output) || trim($output) === '') {
            throw new MetricsCollectionException(ServerErrorType::Command, 'The server returned no output (timeout?).');
        }

        return $output;
    }

    /**
     * @throws MetricsCollectionException
     */
    private function credential(Server $server): mixed
    {
        if ($server->auth_type === ServerAuthType::Password) {
            return (string) $server->password;
        }

        $key = $server->sshKey;

        try {
            return PublicKeyLoader::load($key->private_key, $key->passphrase ?: false);
        } catch (Throwable) {
            throw new MetricsCollectionException(ServerErrorType::Key, __('The SSH key could not be used.', [], 'en'));
        }
    }

    /**
     * @param  array<string, mixed>  $data
     */
    public function store(Server $server, array $data): ServerMetric
    {
        $disks = $data['disks'];
        unset($data['disks']);

        return DB::transaction(function () use ($server, $data, $disks) {
            $metric = $server->metrics()->create([...$data, 'collected_at' => now()]);

            if ($disks !== []) {
                $metric->disks()->createMany($disks);
            }

            return $metric;
        });
    }
}
