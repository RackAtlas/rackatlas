<?php

namespace App\Exceptions;

use App\Enums\ServerErrorType;
use RuntimeException;

/**
 * The jump host is the problem, not the server behind it. The message is a translation key,
 * so it can be shown in the language of the user or stored in English.
 */
class JumpHostException extends RuntimeException
{
    /**
     * @param  array<string, string|int>  $replace
     */
    public function __construct(
        public readonly ServerErrorType $type,
        private readonly string $key,
        private readonly array $replace = [],
    ) {
        parent::__construct($this->translated('en'));
    }

    public function translated(?string $locale = null): string
    {
        return __($this->key, $this->replace, $locale);
    }
}
