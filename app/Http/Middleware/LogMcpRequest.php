<?php

namespace App\Http\Middleware;

use App\Models\McpLog;
use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Laravel\Passport\AccessToken;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

/**
 * Writes down every request of an AI assistant to the MCP server (after the token was accepted): the user,
 * the client and token, the JSON-RPC method and tool with its arguments, and whether it failed.
 * Notifications (messages without an id) carry no work and are not written down.
 */
class LogMcpRequest
{
    /** Arguments longer than this (as JSON) are cut, a model may send long search texts. */
    private const MAX_ARGUMENTS_BYTES = 2000;

    public function handle(Request $request, Closure $next): Response
    {
        $start = hrtime(true);
        $response = $next($request);

        try {
            $this->record($request, $response, (int) ((hrtime(true) - $start) / 1_000_000));
        } catch (Throwable $e) {
            report($e);
        }

        return $response;
    }

    private function record(Request $request, Response $response, int $durationMs): void
    {
        $user = $request->user();
        $body = json_decode((string) $request->getContent(), true);

        if ($user === null || ! is_array($body) || array_is_list($body) || ! isset($body['id']) || ! is_string($body['method'] ?? null)) {
            return;
        }

        $token = $user->token();
        $isToolCall = $body['method'] === 'tools/call';
        $arguments = $isToolCall && is_array($body['params']['arguments'] ?? null) ? $body['params']['arguments'] : null;
        $error = $this->error($response);

        McpLog::create([
            'user_id' => $user->getAuthIdentifier(),
            'client_id' => $token instanceof AccessToken ? $token->oauth_client_id : null,
            'access_token_id' => $token instanceof AccessToken ? $token->oauth_access_token_id : null,
            'method' => Str::limit($body['method'], 100, ''),
            'tool' => $isToolCall && is_string($body['params']['name'] ?? null) ? Str::limit($body['params']['name'], 100, '') : null,
            'arguments' => $arguments !== null && strlen((string) json_encode($arguments)) <= self::MAX_ARGUMENTS_BYTES
                ? $arguments
                : ($arguments === null ? null : ['_truncated' => true]),
            'failed' => $error !== null,
            'error' => $error,
            'duration_ms' => $durationMs,
            'ip' => $request->ip(),
            'user_agent' => Str::limit((string) $request->userAgent(), 250, '') ?: null,
        ]);
    }

    /**
     * Why the request failed: a JSON-RPC error, an error result of a tool or an HTTP error. Null when it worked.
     */
    private function error(Response $response): ?string
    {
        $content = $response->getContent();
        $reply = is_string($content) ? json_decode($content, true) : null;

        $message = match (true) {
            isset($reply['error']['message']) => (string) $reply['error']['message'],
            ($reply['result']['isError'] ?? false) === true => (string) ($reply['result']['content'][0]['text'] ?? 'Tool error.'),
            $response->getStatusCode() >= 400 => 'HTTP '.$response->getStatusCode(),
            default => null,
        };

        return $message === null ? null : Str::limit($message, 480, '');
    }
}
