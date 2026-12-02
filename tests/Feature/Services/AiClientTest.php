<?php

namespace Tests\Feature\Services;

use App\Services\Ai\AiClient;
use App\Services\Ai\AnthropicCompatibleClient;
use App\Services\Ai\OpenAiCompatibleClient;
use Illuminate\Http\Client\Request;
use Illuminate\Support\Facades\Http;
use RuntimeException;
use Tests\TestCase;

class AiClientTest extends TestCase
{
    /**
     * @param  array<string, mixed>  $overrides
     */
    private function configure(string $provider, array $overrides = []): AiClient
    {
        config([
            'ai.enabled' => true,
            'ai.provider' => $provider,
            'ai.base_url' => null,
            'ai.api_key' => 'secret-key',
            'ai.model' => $provider === 'anthropic' ? 'claude-sonnet-5-5' : 'gpt-test',
            'ai.max_tokens' => 1000,
            'ai.temperature' => null,
            'ai.anthropic.effort' => null,
            ...$overrides,
        ]);

        return app(AiClient::class);
    }

    public function test_the_provider_from_the_configuration_picks_the_client(): void
    {
        $this->assertInstanceOf(OpenAiCompatibleClient::class, $this->configure('openai'));
        $this->assertInstanceOf(AnthropicCompatibleClient::class, $this->configure('anthropic'));
    }

    public function test_the_client_is_off_without_a_model_or_when_switched_off(): void
    {
        $this->assertFalse($this->configure('openai', ['ai.model' => ''])->enabled());
        $this->assertFalse($this->configure('anthropic', ['ai.enabled' => false])->enabled());
        $this->assertTrue($this->configure('anthropic')->enabled());
    }

    public function test_an_openai_compatible_api_gets_a_chat_completion_request(): void
    {
        Http::fake(['api.openai.com/v1/chat/completions' => Http::response([
            'choices' => [['message' => ['role' => 'assistant', 'content' => " Nginx nestíha. \n"]]],
        ])]);

        $answer = $this->configure('openai')->complete('Be brief.', 'Why?');

        $this->assertSame('Nginx nestíha.', $answer);
        Http::assertSent(fn (Request $request) => $request->url() === 'https://api.openai.com/v1/chat/completions'
            && $request->hasHeader('Authorization', 'Bearer secret-key')
            && $request['model'] === 'gpt-test'
            && $request['max_tokens'] === 1000
            && ! isset($request['temperature'])
            && $request['messages'] === [
                ['role' => 'system', 'content' => 'Be brief.'],
                ['role' => 'user', 'content' => 'Why?'],
            ]);
    }

    public function test_an_openai_compatible_server_on_its_own_address_with_its_own_token_parameter(): void
    {
        Http::fake(['openrouter.test/api/v1/chat/completions' => Http::response([
            'choices' => [['message' => ['content' => '<think>hmm</think>OK']]],
        ])]);

        $answer = $this->configure('openai', [
            'ai.base_url' => 'https://openrouter.test/api/v1/',
            'ai.openai.token_parameter' => 'max_completion_tokens',
            'ai.temperature' => 0.2,
        ])->complete('Be brief.', 'Ping');

        $this->assertSame('OK', $answer);
        Http::assertSent(fn (Request $request) => $request->url() === 'https://openrouter.test/api/v1/chat/completions'
            && $request['max_completion_tokens'] === 1000
            && ! isset($request['max_tokens'])
            && $request['temperature'] === 0.2);
    }

    public function test_an_anthropic_compatible_api_gets_a_messages_request(): void
    {
        Http::fake(['api.anthropic.com/v1/messages' => Http::response([
            'type' => 'message',
            'stop_reason' => 'end_turn',
            'content' => [
                ['type' => 'thinking', 'thinking' => ''],
                ['type' => 'text', 'text' => 'Treba skontrolovať.'],
                ['type' => 'text', 'text' => 'Disk sa plní.'],
            ],
        ])]);

        $answer = $this->configure('anthropic', ['ai.anthropic.effort' => 'low'])->complete('Be brief.', 'Why?');

        $this->assertSame("Treba skontrolovať.\nDisk sa plní.", $answer);
        Http::assertSent(fn (Request $request) => $request->url() === 'https://api.anthropic.com/v1/messages'
            && $request->hasHeader('x-api-key', 'secret-key')
            && $request->hasHeader('anthropic-version', '2023-06-01')
            && $request['model'] === 'claude-sonnet-5-5'
            && $request['max_tokens'] === 1000
            && $request['system'] === 'Be brief.'
            && $request['messages'] === [['role' => 'user', 'content' => 'Why?']]
            && $request['output_config'] === ['effort' => 'low']
            && ! isset($request['temperature']));
    }

    public function test_an_anthropic_compatible_proxy_on_its_own_address(): void
    {
        Http::fake(['proxy.test/anthropic/v1/messages' => Http::response([
            'stop_reason' => 'end_turn',
            'content' => [['type' => 'text', 'text' => 'OK']],
        ])]);

        $this->assertSame('OK', $this->configure('anthropic', ['ai.base_url' => 'https://proxy.test/anthropic'])->complete('s', 'p'));
        Http::assertSent(fn (Request $request) => ! isset($request['output_config']));
    }

    public function test_a_refusal_is_reported_as_a_failure(): void
    {
        Http::fake(['*' => Http::response(['stop_reason' => 'refusal', 'content' => []])]);

        $this->expectException(RuntimeException::class);
        $this->configure('anthropic')->complete('s', 'p');
    }

    public function test_an_error_of_the_api_is_reported_as_a_failure(): void
    {
        Http::fake(['*' => Http::response(['error' => ['message' => 'invalid key']], 401)]);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('The AI model is not reachable');
        $this->configure('openai')->complete('s', 'p');
    }

    public function test_an_empty_answer_is_reported_as_a_failure(): void
    {
        Http::fake(['*' => Http::response(['choices' => [['message' => ['content' => '<think>only thinking</think>']]]])]);

        $this->expectException(RuntimeException::class);
        $this->expectExceptionMessage('empty answer');
        $this->configure('openai')->complete('s', 'p');
    }

    public function test_the_test_command_asks_the_configured_model(): void
    {
        Http::fake(['api.anthropic.com/v1/messages' => Http::response([
            'stop_reason' => 'end_turn',
            'content' => [['type' => 'text', 'text' => 'OK']],
        ])]);
        $this->configure('anthropic');

        $this->artisan('ai:test')->expectsOutputToContain('OK')->assertSuccessful();
    }

    public function test_the_test_command_fails_when_the_model_is_switched_off(): void
    {
        Http::fake();
        $this->configure('openai', ['ai.enabled' => false]);

        $this->artisan('ai:test')->assertFailed();
        Http::assertNothingSent();
    }
}
