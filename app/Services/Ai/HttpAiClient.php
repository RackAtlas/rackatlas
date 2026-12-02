<?php

namespace App\Services\Ai;

use Illuminate\Http\Client\PendingRequest;
use Illuminate\Http\Client\Response;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Throwable;

/**
 * The shared part of the clients: configuration, the HTTP request and turning failures into one exception.
 */
abstract class HttpAiClient implements AiClient
{
    public function enabled(): bool
    {
        return (bool) config('ai.enabled') && $this->model() !== '';
    }

    public function model(): string
    {
        return (string) config('ai.model');
    }

    public function complete(string $system, string $prompt): string
    {
        try {
            $response = $this->send($this->request(), $system, $prompt)->throw();
        } catch (Throwable $e) {
            throw new RuntimeException('The AI model is not reachable: '.$e->getMessage(), previous: $e);
        }

        $text = trim((string) preg_replace('/<think>.*?<\/think>/s', '', $this->text($response)));

        if ($text === '') {
            throw new RuntimeException('The AI model returned an empty answer.');
        }

        return $text;
    }

    /**
     * The endpoint of the provider when AI_BASE_URL is empty.
     */
    abstract protected function defaultBaseUrl(): string;

    /**
     * Send the question to the API of the provider.
     */
    abstract protected function send(PendingRequest $request, string $system, string $prompt): Response;

    /**
     * Read the text of the answer from the response of the provider.
     *
     * @throws RuntimeException when the provider declined to answer
     */
    abstract protected function text(Response $response): string;

    protected function request(): PendingRequest
    {
        $baseUrl = rtrim((string) (config('ai.base_url') ?: $this->defaultBaseUrl()), '/');

        return Http::baseUrl($baseUrl)
            ->timeout((int) config('ai.timeout'))
            ->acceptJson()
            ->asJson();
    }

    /**
     * Options that are sent only when they are configured.
     *
     * @return array<string, float>
     */
    protected function samplingOptions(): array
    {
        $temperature = config('ai.temperature');

        return $temperature === null ? [] : ['temperature' => (float) $temperature];
    }
}
