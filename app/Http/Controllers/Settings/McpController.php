<?php

namespace App\Http\Controllers\Settings;

use App\Http\Controllers\Controller;
use App\Models\McpLog;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Inertia\Inertia;
use Inertia\Response;
use Laravel\Mcp\Server\Registrar;
use Laravel\Passport\ClientRepository;
use Laravel\Passport\Passport;
use Laravel\Passport\Token;
use RuntimeException;

/**
 * The MCP access of the signed-in user: the AI assistants connected over OAuth and the personal tokens for
 * clients that cannot sign in with OAuth. Every one of them reads with the permissions of the user.
 */
class McpController extends Controller
{
    /** How many of the latest calls the activity shows one by one. */
    private const RECENT_CALLS = 100;

    public function index(Request $request): Response
    {
        $tokens = $this->activeTokens($request);

        [$personal, $oauth] = $tokens->partition(fn (Token $token) => $token->client?->hasGrantType('personal_access') === true);

        $since = now()->subDays(McpLog::RETENTION_DAYS);
        $logs = McpLog::query()->where('user_id', $request->user()->getKey())->where('created_at', '>=', $since);
        $callsByClient = (clone $logs)->whereNotNull('client_id')->groupBy('client_id')->selectRaw('client_id, count(*) as calls')->pluck('calls', 'client_id');
        $callsByToken = (clone $logs)->whereIn('access_token_id', $personal->pluck('id'))->groupBy('access_token_id')->selectRaw('access_token_id, count(*) as calls')->pluck('calls', 'access_token_id');

        return Inertia::render('settings/mcp', [
            'serverUrl' => route('mcp'),
            'connections' => $oauth->groupBy('client_id')->map(fn (Collection $tokens) => [
                'client_id' => (string) $tokens->first()->client_id,
                'name' => $tokens->first()->client?->name ?? __('Unknown application'),
                'connected_at' => $tokens->min('created_at')?->toIso8601String(),
                'last_active_at' => $tokens->max('created_at')?->toIso8601String(),
                'expires_at' => $tokens->map(fn (Token $token) => $token->refreshToken?->expires_at ?? $token->expires_at)->max()?->toIso8601String(),
                'calls' => (int) ($callsByClient[$tokens->first()->client_id] ?? 0),
            ])->sortByDesc('last_active_at')->values(),
            'tokens' => $personal->sortByDesc('created_at')->map(fn (Token $token) => [
                'id' => (string) $token->id,
                'name' => $token->name,
                'created_at' => $token->created_at?->toIso8601String(),
                'expires_at' => $token->expires_at?->toIso8601String(),
                'calls' => (int) ($callsByToken[$token->id] ?? 0),
            ])->values(),
            'logRetentionDays' => McpLog::RETENTION_DAYS,
        ]);
    }

    /**
     * A personal token for a client without OAuth. The plain value is shown once, right after this request.
     */
    public function store(Request $request, ClientRepository $clients): RedirectResponse
    {
        $validated = $request->validate(['name' => ['required', 'string', 'max:100']]);

        $this->ensurePersonalAccessClient($clients);

        $name = trim($validated['name']);
        $result = $request->user()->createToken($name, [Registrar::OAUTH_SCOPE]);

        Inertia::flash('mcp_token', ['name' => $name, 'token' => $result->accessToken]);
        Inertia::flash('toast', ['type' => 'success', 'message' => __('MCP token created.')]);

        return to_route('mcp.edit');
    }

    /**
     * Disconnect an application that signed in over OAuth: all its tokens of this user stop working.
     */
    public function destroyConnection(Request $request, string $client): RedirectResponse
    {
        abort_if($request->user()->revokeMcpAccess(clientId: $client) === 0, 404);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('The application was disconnected.')]);

        return to_route('mcp.edit');
    }

    public function destroyToken(Request $request, string $token): RedirectResponse
    {
        abort_if($request->user()->revokeMcpAccess(tokenId: $token) === 0, 404);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('MCP token revoked.')]);

        return to_route('mcp.edit');
    }

    /**
     * What an OAuth connection called over MCP: counts per tool and the latest calls. Only the user's own calls.
     */
    public function connectionActivity(Request $request, string $client): JsonResponse
    {
        return response()->json($this->activity(McpLog::query()
            ->where('user_id', $request->user()->getKey())
            ->where('client_id', $client)));
    }

    /**
     * What a personal token called over MCP. A token of another user is not found.
     */
    public function tokenActivity(Request $request, string $token): JsonResponse
    {
        $owned = Passport::token()->newQuery()->whereKey($token)->where('user_id', $request->user()->getKey())->exists();
        abort_unless($owned, 404);

        return response()->json($this->activity(McpLog::query()
            ->where('user_id', $request->user()->getKey())
            ->where('access_token_id', $token)));
    }

    /**
     * @param  Builder<McpLog>  $query
     * @return array{total: int, failed: int, retention_days: int, tools: array<int, array{tool: string, calls: int, failed: int, last_at: string}>, recent: array<int, array<string, mixed>>}
     */
    private function activity(Builder $query): array
    {
        $query->where('created_at', '>=', now()->subDays(McpLog::RETENTION_DAYS));

        $tools = (clone $query)
            ->selectRaw('coalesce(tool, method) as name, count(*) as calls, sum(case when failed then 1 else 0 end) as failures, max(created_at) as last_at')
            ->groupBy('name')
            ->orderByDesc('calls')
            ->get()
            ->map(fn (McpLog $row) => [
                'tool' => (string) $row->getAttribute('name'),
                'calls' => (int) $row->getAttribute('calls'),
                'failed' => (int) $row->getAttribute('failures'),
                'last_at' => Carbon::parse($row->getAttribute('last_at'))->toIso8601String(),
            ])
            ->values()
            ->all();

        $recent = (clone $query)->latest('id')->limit(self::RECENT_CALLS)->get()->map(fn (McpLog $log) => [
            'id' => $log->id,
            'tool' => $log->tool ?? $log->method,
            'arguments' => $log->arguments,
            'failed' => $log->failed,
            'error' => $log->error,
            'duration_ms' => $log->duration_ms,
            'ip' => $log->ip,
            'created_at' => $log->created_at->toIso8601String(),
        ])->values()->all();

        return [
            'total' => array_sum(array_column($tools, 'calls')),
            'failed' => array_sum(array_column($tools, 'failed')),
            'retention_days' => McpLog::RETENTION_DAYS,
            'tools' => $tools,
            'recent' => $recent,
        ];
    }

    /**
     * The tokens that still give access: not revoked, and not expired unless a refresh token can renew them.
     *
     * @return Collection<int, Token>
     */
    private function activeTokens(Request $request): Collection
    {
        return Passport::token()->newQuery()
            ->where('user_id', $request->user()->getKey())
            ->where('revoked', false)
            ->where(fn ($query) => $query
                ->where('expires_at', '>', now())
                ->orWhereHas('refreshToken', fn ($query) => $query->where('revoked', false)->where('expires_at', '>', now())))
            ->with(['client', 'refreshToken'])
            ->get();
    }

    /**
     * Personal tokens are issued by a client of their own, created the first time somebody needs one.
     */
    private function ensurePersonalAccessClient(ClientRepository $clients): void
    {
        try {
            $clients->personalAccessClient('users');
        } catch (RuntimeException) {
            $clients->createPersonalAccessGrantClient(config('app.name').' MCP', 'users');
        }
    }
}
