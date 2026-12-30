<?php

namespace App\Services\Ssh;

use App\Enums\ServerErrorType;
use App\Exceptions\HostKeyMismatchException;
use App\Exceptions\JumpHostException;
use phpseclib4\Common\Functions\Strings;
use phpseclib4\Net\SSH2;
use phpseclib4\Net\SSH2\MessageType;
use RuntimeException;
use Throwable;

/**
 * The SSH session on a jump host. phpseclib has no port forwarding of its own, so this adds the
 * "direct-tcpip" channel of RFC 4254 (what `ssh -J` uses) on top of its channel handling.
 */
class JumpSession extends SSH2
{
    /** A channel number phpseclib does not use itself. */
    private const TUNNEL_CHANNEL = 100;

    private string $fingerprint = '';

    private bool $tunnelOpen = false;

    /**
     * Log in to the jump host. Its host key is checked before the credential is sent.
     *
     * @throws JumpHostException
     */
    public static function open(JumpHost $jump, int $timeout): self
    {
        $replace = ['host' => $jump->host, 'port' => $jump->port];

        try {
            $credential = $jump->credential();
        } catch (Throwable) {
            throw new JumpHostException(ServerErrorType::Key, 'The SSH key of the jump host could not be used.');
        }

        try {
            $session = new self(PublicHost::resolve($jump->host), $jump->port, $timeout);
            $session->setTimeout($timeout);
            $session->fingerprint = HostKeyVerifier::fingerprint($session);
            HostKeyVerifier::assertTrusted($jump->pinnedFingerprint, $session->fingerprint);
            $loggedIn = $session->login($jump->username, $credential);
        } catch (HostKeyMismatchException) {
            throw new JumpHostException(ServerErrorType::Connection, 'The host key of the jump host has changed. If it was reinstalled, reset the stored host key; otherwise someone may be impersonating it.');
        } catch (Throwable) {
            throw new JumpHostException(ServerErrorType::Connection, 'Could not connect to the jump host :host on port :port.', $replace);
        }

        if (! $loggedIn) {
            throw new JumpHostException(
                ServerErrorType::Authentication,
                $jump->usesKey() ? 'The jump host rejected the SSH key.' : 'Authentication on the jump host failed. Check the username and password.',
            );
        }

        return $session;
    }

    public function fingerprint(): string
    {
        return $this->fingerprint;
    }

    /**
     * A stream to host:port as seen from the jump host. Closing it ends the session on the jump host.
     *
     * @return resource
     *
     * @throws JumpHostException
     */
    public function openTunnel(string $host, int $port, int $timeout): mixed
    {
        try {
            $this->setTimeout($timeout);
            $this->window_size_server_to_client[self::TUNNEL_CHANNEL] = $this->window_size;
            $this->send_binary_packet(Strings::packSSH2(
                'CsN3sNsN',
                MessageType::CHANNEL_OPEN,
                'direct-tcpip',
                self::TUNNEL_CHANNEL,
                $this->window_size,
                0x4000,
                trim($host, '[]'),
                $port,
                '127.0.0.1',
                0,
            ));
            $this->channel_status[self::TUNNEL_CHANNEL] = MessageType::CHANNEL_OPEN;
            $this->is_timeout = false;
            $this->get_channel_packet(self::TUNNEL_CHANNEL);

            if ($this->isTimeout()) {
                throw new RuntimeException('Timed out.');
            }
        } catch (Throwable) {
            throw new JumpHostException(ServerErrorType::Connection, 'The jump host could not reach :host on port :port.', ['host' => $host, 'port' => $port]);
        }

        $this->channel_status[self::TUNNEL_CHANNEL] = MessageType::CHANNEL_DATA;
        $this->tunnelOpen = true;

        return TunnelStream::wrap($this);
    }

    /**
     * The next bytes from the other end: "" when nothing came in time, null when the tunnel is closed.
     */
    public function readTunnel(int $timeout): ?string
    {
        if (! $this->tunnelOpen) {
            return null;
        }

        $this->setTimeout($timeout);
        $this->is_timeout = false;
        $data = $this->get_channel_packet(self::TUNNEL_CHANNEL);

        if (is_string($data)) {
            return $data;
        }

        if ($this->isTimeout()) {
            return '';
        }

        $this->tunnelOpen = false;

        return null;
    }

    public function writeTunnel(#[\SensitiveParameter] string $data, int $timeout): bool
    {
        if (! $this->tunnelOpen) {
            return false;
        }

        $this->setTimeout($timeout);
        $this->send_channel_packet(self::TUNNEL_CHANNEL, $data);

        return true;
    }
}
