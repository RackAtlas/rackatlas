<?php

namespace App\Services\Ai;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use RuntimeException;

/**
 * The Messages API of Anthropic and of proxies with the same shape.
 */
class AnthropicCompatibleClient extends HttpAiClient
{
    protected function defaultBaseUrl(): string
    {
        return 'https://api.anthropic.com';
    }

    protected function send(PendingRequest $request, string $system, string $prompt): Response
    {
        $effort = (string) config('ai.anthropic.effort');

        return $request
            ->withHeaders([
                'x-api-key' => (string) config('ai.api_key'),
                'anthropic-version' => (string) config('ai.anthropic.version'),
            ])
            ->post('/v1/messages', [
                'model' => $this->model(),
                'max_tokens' => (int) config('ai.max_tokens'),
                'system' => $system,
                'messages' => [
                    ['role' => 'user', 'content' => $prompt],
                ],
                ...$this->samplingOptions(),
                ...($effort !== '' ? ['output_config' => ['effort' => $effort]] : []),
            ]);
    }

    protected function text(Response $response): string
    {
        if ($response->json('stop_reason') === 'refusal') {
            throw new RuntimeException('The AI model declined to answer.');
        }

        // Thinking blocks come before the answer; only the text blocks are the answer.
        return collect($response->json('content', []))
            ->where('type', 'text')
            ->pluck('text')
            ->implode("\n");
    }
}
