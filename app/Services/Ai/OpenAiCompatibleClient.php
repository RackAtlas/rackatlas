<?php

namespace App\Services\Ai;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use RuntimeException;

/**
 * The Chat Completions API of OpenAI and of every server with the same shape (OpenRouter, vLLM, LiteLLM, ...).
 */
class OpenAiCompatibleClient extends HttpAiClient
{
    protected function defaultBaseUrl(): string
    {
        return 'https://api.openai.com/v1';
    }

    protected function send(PendingRequest $request, string $system, string $prompt): Response
    {
        $apiKey = (string) config('ai.api_key');

        if ($apiKey !== '') {
            $request->withToken($apiKey);
        }

        return $request->post('/chat/completions', [
            'model' => $this->model(),
            'messages' => [
                ['role' => 'system', 'content' => $system],
                ['role' => 'user', 'content' => $prompt],
            ],
            (string) config('ai.openai.token_parameter', 'max_tokens') => (int) config('ai.max_tokens'),
            ...$this->samplingOptions(),
        ]);
    }

    protected function text(Response $response): string
    {
        $refusal = $response->json('choices.0.message.refusal');

        if (is_string($refusal) && $refusal !== '') {
            throw new RuntimeException('The AI model declined to answer: '.$refusal);
        }

        return (string) $response->json('choices.0.message.content');
    }
}
