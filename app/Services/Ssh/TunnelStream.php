<?php

namespace App\Services\Ssh;

use Throwable;

/**
 * Turns the tunnel of a jump host into a PHP stream, so a second SSH session can run inside it
 * without a local port or a helper process.
 */
class TunnelStream
{
    private const PROTOCOL = 'rackatlas-tunnel';

    private const DEFAULT_TIMEOUT = 30;

    /** @var resource|null */
    public $context;

    private JumpSession $session;

    private string $buffer = '';

    private bool $closed = false;

    private int $timeout = self::DEFAULT_TIMEOUT;

    /** @var array<int, resource>|null */
    private ?array $alwaysReady = null;

    /**
     * @return resource
     */
    public static function wrap(JumpSession $session): mixed
    {
        if (! in_array(self::PROTOCOL, stream_get_wrappers(), true)) {
            stream_wrapper_register(self::PROTOCOL, self::class);
        }

        $stream = fopen(self::PROTOCOL.'://jump', 'r+b', false, stream_context_create([self::PROTOCOL => ['session' => $session]]));

        // PHP throws away unread data on a write to a stream it believes it can seek. This seek fails
        // (there is no stream_seek) and that marks the stream as one that cannot.
        @fseek($stream, 0, SEEK_END);

        return $stream;
    }

    public function stream_open(string $path, string $mode, int $options, ?string &$openedPath): bool
    {
        $this->session = stream_context_get_options($this->context)[self::PROTOCOL]['session'];

        return true;
    }

    public function stream_read(int $length): string
    {
        if ($this->buffer === '' && ! $this->closed) {
            try {
                $data = $this->session->readTunnel($this->timeout);
            } catch (Throwable) {
                $data = null;
            }

            $this->closed = $data === null;
            $this->buffer = (string) $data;
        }

        $chunk = substr($this->buffer, 0, $length);
        $this->buffer = substr($this->buffer, strlen($chunk));

        return $chunk;
    }

    public function stream_write(string $data): int
    {
        try {
            return $this->session->writeTunnel($data, $this->timeout) ? strlen($data) : 0;
        } catch (Throwable) {
            $this->closed = true;

            return 0;
        }
    }

    public function stream_eof(): bool
    {
        return $this->closed && $this->buffer === '';
    }

    public function stream_set_option(int $option, int $first, ?int $second): bool
    {
        if ($option !== STREAM_OPTION_READ_TIMEOUT) {
            return false;
        }

        $this->timeout = max(1, $first + ($second > 0 ? 1 : 0));

        return true;
    }

    /**
     * stream_select() needs a real socket. It gets one that is always readable, and the read then waits.
     *
     * @return resource|false
     */
    public function stream_cast(int $castAs): mixed
    {
        if ($this->alwaysReady === null) {
            $pair = stream_socket_pair(DIRECTORY_SEPARATOR === '\\' ? STREAM_PF_INET : STREAM_PF_UNIX, STREAM_SOCK_STREAM, STREAM_IPPROTO_IP);

            if ($pair === false) {
                return false;
            }

            fwrite($pair[1], '.');
            $this->alwaysReady = $pair;
        }

        return $this->alwaysReady[0];
    }

    public function stream_close(): void
    {
        try {
            $this->session->disconnect();
        } catch (Throwable) {
            // the connection is going away anyway
        }
    }
}
