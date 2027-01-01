<?php

namespace App\Services\Monitoring;

final readonly class CheckResult
{
    public function __construct(
        public bool $isUp,
        public ?int $responseMs = null,
        public ?string $message = null,
    ) {}
}
