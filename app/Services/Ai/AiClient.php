<?php

namespace App\Services\Ai;

use RuntimeException;

/**
 * A language model behind an external API. The model only explains, it never decides whether something is an alert.
 */
interface AiClient
{
    /**
     * Whether a model is configured and switched on.
     */
    public function enabled(): bool;

    /**
     * The name of the model that answers, stored next to every explanation.
     */
    public function model(): string;

    /**
     * Ask one question with system instructions and get the plain text of the answer.
     *
     * @throws RuntimeException when the model cannot be reached or answers nothing
     */
    public function complete(string $system, string $prompt): string;
}
