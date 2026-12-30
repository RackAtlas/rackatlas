<?php

namespace App\Services\Ssh;

use App\Enums\ServerAuthType;
use App\Models\Server;
use App\Models\SshKey;
use phpseclib4\Crypt\PublicKeyLoader;
use Throwable;

/** The login of the SSH server through which another server is reached. */
class JumpHost
{
    public function __construct(
        public readonly string $host,
        public readonly int $port,
        public readonly string $username,
        #[\SensitiveParameter] private readonly ?string $password = null,
        private readonly ?SshKey $key = null,
        public readonly ?string $pinnedFingerprint = null,
    ) {}

    public static function forServer(Server $server): ?self
    {
        if (! $server->usesJumpHost()) {
            return null;
        }

        $usesKey = $server->jump_auth_type === ServerAuthType::Key;

        return new self(
            $server->jump_host,
            $server->jump_port ?? 22,
            (string) $server->jump_username,
            $usesKey ? null : $server->jump_password,
            $usesKey ? $server->jumpSshKey : null,
            $server->jump_host_fingerprint,
        );
    }

    public function usesKey(): bool
    {
        return $this->key !== null;
    }

    /**
     * @throws Throwable when the SSH key cannot be read
     */
    public function credential(): mixed
    {
        return $this->key
            ? PublicKeyLoader::load($this->key->private_key, $this->key->passphrase ?: false)
            : (string) $this->password;
    }
}
