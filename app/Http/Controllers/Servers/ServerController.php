<?php

namespace App\Http\Controllers\Servers;

use App\Enums\ServerAuthType;
use App\Enums\ServerType;
use App\Http\Controllers\Controller;
use App\Http\Requests\Servers\ServerRequest;
use App\Models\Server;
use App\Models\ServerAlert;
use App\Models\ServerCategory;
use App\Models\ServerError;
use App\Models\ServerLog;
use App\Models\ServerMetric;
use App\Models\ServerMetricDisk;
use App\Models\Team;
use App\Services\Files\FileWatch;
use App\Services\Metrics\MetricsReport;
use App\Services\Network\NetworkReport;
use App\Support\DashboardSettings;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

class ServerController extends Controller
{
    /**
     * List the servers of the current team, grouped by category on the page.
     */
    public function index(Request $request): Response
    {
        $team = $request->user()->currentTeam();

        return Inertia::render('servers/index', [
            'team' => $team?->only('id', 'name'),
            'canManage' => $team !== null && $request->user()->can('permit', [$team, 'servers.edit']),
            'categories' => $team
                ? $team->serverCategories()->withCount('servers')->orderBy('name')->get()
                    ->map(fn (ServerCategory $category) => [
                        'id' => $category->id,
                        'name' => $category->name,
                        'color' => $category->color,
                        'servers_count' => $category->servers_count,
                    ])
                : [],
            'colors' => ServerCategory::COLORS,
            'servers' => $team
                ? $team->servers()->with(['category', 'sshKey', 'latestMetric.disks'])->orderBy('name')->get()
                    ->map(fn (Server $server) => [
                        'id' => $server->id,
                        'type' => $server->type->value,
                        'name' => $server->name,
                        'provider' => $server->provider,
                        'country' => $server->country,
                        'host' => $server->host,
                        'port' => $server->port,
                        'username' => $server->username,
                        'auth_type' => $server->auth_type->value,
                        'uses_agent' => $server->collectsViaAgent(),
                        'ssh_key_name' => $server->sshKey?->name,
                        'agent_version' => $server->agent_version,
                        'server_category_id' => $server->server_category_id,
                        'status' => $server->status->value,
                        'last_checked' => $server->last_checked_at?->diffForHumans(),
                        'metrics' => $this->presentMetric($server->latestMetric),
                    ])
                : [],
        ]);
    }

    /**
     * Everything the app knows about one server: its settings, current state, open problems and latest log entries.
     */
    /**
     * One page for a server: how it is doing, the history of its metrics, its network and its settings.
     * A member who may see metrics but not servers gets the measurements only.
     */
    public function show(Request $request, Server $server): Response|RedirectResponse
    {
        $canViewServer = $request->user()->can('permit', [$server->team, 'servers.view']);
        $canViewMetrics = $server->type === ServerType::Server
            && $request->user()->can('permit', [$server->team, 'metrics.view']);

        abort_unless($canViewServer || $canViewMetrics, 403);

        if ($server->isMysql()) {
            return to_route('databases.show', $server);
        }

        if ($server->isRedis()) {
            return to_route('redis.index');
        }

        $range = $request->validate([
            'range' => ['nullable', 'in:'.implode(',', array_keys(MetricsReport::RANGES))],
        ])['range'] ?? '24h';

        $server->load(['category', 'sshKey', 'latestMetric.disks']);
        $metric = $server->latestMetric;

        $props = [
            'server' => [
                'id' => $server->id,
                'name' => $server->name,
                'provider' => $server->provider,
                'country' => $server->country,
                'host' => $server->host,
                'port' => $server->port,
                'username' => $server->username,
                'auth_type' => $server->auth_type->value,
                'uses_agent' => $server->collectsViaAgent(),
                'ssh_key_name' => $server->sshKey?->name,
                'ssh_host_fingerprint' => $server->ssh_host_fingerprint,
                'jump_host' => $server->usesJumpHost() ? $server->jump_host : null,
                'jump_port' => $server->usesJumpHost() ? $server->jump_port : null,
                'agent_version' => $server->agent_version,
                'status' => $server->status->value,
                'category' => $server->category?->only('id', 'name', 'color'),
                'failed_units' => $server->failed_units ?? [],
                'ignored_alerts' => $server->ignored_alerts ?? [],
                'in_maintenance' => $server->in_maintenance,
                'watch_enabled' => $server->watch_enabled,
                'report_interval' => $server->reportEvery(),
                'system_info' => $server->system_info,
                'created_at' => $server->created_at?->toIso8601String(),
                'last_checked_at' => $server->last_checked_at?->toIso8601String(),
                'last_seen_at' => $server->last_seen_at?->toIso8601String(),
                'metrics' => $metric ? [
                    'collected_at' => $metric->collected_at->toIso8601String(),
                    'cpu_percent' => (float) $metric->cpu_percent,
                    'cpu_cores' => $metric->cpu_cores,
                    'load_1' => (float) $metric->load_1,
                    'load_5' => (float) $metric->load_5,
                    'load_15' => (float) $metric->load_15,
                    'memory_total' => $metric->memory_total,
                    'memory_used' => $metric->memory_used,
                    'swap_total' => $metric->swap_total,
                    'swap_used' => $metric->swap_used,
                    'uptime_seconds' => $metric->uptime_seconds,
                    'net_rx_bps' => $metric->net_rx_bps,
                    'net_tx_bps' => $metric->net_tx_bps,
                    'disks' => $metric->disks->map(fn (ServerMetricDisk $disk) => [
                        'mount' => $disk->mount,
                        'filesystem' => $disk->filesystem,
                        'total_bytes' => $disk->total_bytes,
                        'used_bytes' => $disk->used_bytes,
                    ])->values(),
                ] : null,
            ],
            'canManage' => request()->user()->can('permit', [$server->team, 'servers.edit']),
            'documents' => $this->documentsOf($server),
            'thresholds' => DashboardSettings::defaults()['thresholds'],
            'alerts' => $server->alerts()->latest('opened_at')->limit(10)->get()
                ->map(fn (ServerAlert $alert) => [
                    'id' => $alert->id,
                    'type' => $alert->type->value,
                    'key' => $alert->key,
                    'context' => $alert->context,
                    'opened_at' => $alert->opened_at->toIso8601String(),
                    'resolved_at' => $alert->resolved_at?->toIso8601String(),
                ]),
            'logs' => $server->logs()->open()->where('occurred_at', '>=', now()->subDays(7))->orderByDesc('occurred_at')->limit(10)->get()
                ->map(fn (ServerLog $log) => [
                    'id' => $log->id,
                    'server_id' => $log->server_id,
                    'server_name' => $server->name,
                    'level' => $log->level,
                    'source' => $log->source,
                    'message' => $log->message,
                    'count' => $log->count,
                    'occurred_at' => $log->occurred_at->toIso8601String(),
                ]),
            'errors' => $server->errors()->where('occurred_at', '>=', now()->subDays(7))->latest('occurred_at')->limit(10)->get()
                ->map(fn (ServerError $error) => [
                    'id' => $error->id,
                    'server_id' => $error->server_id,
                    'server_name' => $server->name,
                    'type' => $error->type->value,
                    'message' => $error->message,
                    'occurred_at' => $error->occurred_at->toIso8601String(),
                ]),
            'generated_at' => now()->toIso8601String(),
            'canViewServer' => $canViewServer,
            'canViewMetrics' => $canViewMetrics,
            'range' => $range,
            'ranges' => array_keys(MetricsReport::RANGES),
            'current' => $canViewMetrics ? MetricsReport::current($server) : null,
        ];

        // Without the permission to see servers, nothing about how this one is set up leaves the app.
        if (! $canViewServer) {
            $props['server'] = [
                ...$props['server'],
                'provider' => null,
                'country' => null,
                'host' => null,
                'port' => null,
                'username' => null,
                'ssh_key_name' => null,
                'ssh_host_fingerprint' => null,
                'jump_host' => null,
                'jump_port' => null,
                'system_info' => null,
                'category' => null,
            ];
            $props = [...$props, 'documents' => null, 'alerts' => [], 'logs' => [], 'errors' => []];
        }

        if ($canViewMetrics) {
            $props['report'] = Inertia::defer(fn () => (new MetricsReport($server, $range))->build(), 'metrics');
            $props['network'] = Inertia::defer(fn () => (new NetworkReport($server, $range))->build(), 'network');
        }

        return Inertia::render('servers/show', $props);
    }

    /**
     * Show the "add server" wizard.
     */
    public function create(Request $request): Response|RedirectResponse
    {
        $team = $request->user()->currentTeam();

        if ($team === null) {
            return $this->needsTeam();
        }

        $this->authorize('permit', [$team, 'servers.edit']);

        return Inertia::render('servers/wizard', $this->wizardProps($team));
    }

    /**
     * Save a new server.
     */
    public function store(ServerRequest $request): RedirectResponse
    {
        $team = $request->team();

        $server = $team->servers()->create([...$this->attributes($request, $team), 'in_maintenance' => $request->boolean('in_maintenance'), 'watch_enabled' => $request->boolean('watch_enabled')]);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Server added.')]);

        return $this->afterSave($server);
    }

    /**
     * Show the wizard filled with an existing server.
     */
    public function edit(Server $server): Response
    {
        $this->authorize('permit', [$server->team, 'servers.edit']);

        return Inertia::render('servers/wizard', [
            ...$this->wizardProps($server->team),
            'server' => [
                'id' => $server->id,
                'type' => $server->type->value,
                'name' => $server->name,
                'provider' => $server->provider,
                'country' => $server->country,
                'host' => $server->host,
                'port' => $server->port,
                'username' => $server->username,
                'auth_type' => $server->auth_type->value,
                'uses_agent' => $server->uses_agent,
                'has_docker' => $server->has_docker,
                'ssh_key_id' => $server->ssh_key_id,
                'jump_host' => $server->jump_host,
                'jump_port' => $server->jump_port,
                'jump_username' => $server->jump_username,
                'jump_auth_type' => $server->jump_auth_type?->value,
                'jump_ssh_key_id' => $server->jump_ssh_key_id,
                'jump_host_fingerprint' => $server->jump_host_fingerprint,
                'server_category_id' => $server->server_category_id,
                'ssh_host_fingerprint' => $server->ssh_host_fingerprint,
                'ignored_alerts' => $server->ignored_alerts ?? [],
                'in_maintenance' => $server->in_maintenance,
                'watch_enabled' => $server->watch_enabled,
                'report_interval' => $server->report_interval,
                'file_watch_paths' => implode("\n", $server->file_watch_paths ?? []),
                'file_watch_excludes' => implode("\n", $server->file_watch_excludes ?? FileWatch::DEFAULT_EXCLUDES),
                'file_watch_scanned_at' => $server->file_watch_scanned_at?->toIso8601String(),
                'file_watch_count' => $server->file_watch_count,
                'file_watch_missing' => $server->file_watch_missing ?? [],
            ],
        ]);
    }

    /**
     * Forget the pinned host key, after the server was reinstalled. The next connection pins the new one.
     */
    public function forgetHostKey(Server $server): RedirectResponse
    {
        $this->authorize('permit', [$server->team, 'servers.edit']);

        $server->forceFill(['ssh_host_fingerprint' => null, 'jump_host_fingerprint' => null])->save();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('The stored host key was reset.')]);

        return back();
    }

    /**
     * Update a server. An empty password keeps the stored one.
     */
    public function update(ServerRequest $request, Server $server): RedirectResponse
    {
        $attributes = $this->attributes($request, $server->team);

        // The type is fixed once the server exists.
        unset($attributes['type']);
        $attributes['in_maintenance'] = $request->boolean('in_maintenance');
        $attributes['watch_enabled'] = $request->boolean('watch_enabled');

        if ($attributes['auth_type'] === ServerAuthType::Password->value && empty($attributes['password'])) {
            unset($attributes['password']);
        }

        if (($attributes['jump_auth_type'] ?? null) === ServerAuthType::Password->value && empty($attributes['jump_password'])) {
            unset($attributes['jump_password']);
        }

        $jumpChanged = $server->jump_host !== ($attributes['jump_host'] ?? null)
            || (int) $server->jump_port !== (int) ($attributes['jump_port'] ?? null);

        if ($jumpChanged) {
            $server->jump_host_fingerprint = null;
        }

        // The same private address behind another jump host is another machine.
        if ($jumpChanged || $server->host !== $attributes['host'] || (int) $server->port !== (int) $attributes['port']) {
            $server->ssh_host_fingerprint = null;
        }

        $server->update($attributes);

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Server updated.')]);

        $response = $this->afterSave($server);

        // Saved from a step in the middle of the wizard: stay there, unless a new agent token has to be shown.
        return $request->boolean('stay') && ! session()->has('agent_token') ? back() : $response;
    }

    /**
     * Delete a server.
     */
    public function destroy(Server $server): RedirectResponse
    {
        $this->authorize('permit', [$server->team, 'servers.edit']);

        $server->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Server deleted.')]);

        return to_route('servers.index');
    }

    /**
     * @return array<string, mixed>
     */
    private function wizardProps(Team $team): array
    {
        return [
            'team' => $team->only('id', 'name'),
            'server' => null,
            'categories' => $team->serverCategories()->orderBy('name')->get(['id', 'name', 'color']),
            'sshKeys' => $team->sshKeys()->orderBy('name')->get(['id', 'name', 'algorithm', 'fingerprint', 'public_key']),
            'fileWatchDefaults' => FileWatch::DEFAULT_EXCLUDES,
        ];
    }

    /**
     * Build the model attributes from the validated request.
     *
     * @return array<string, mixed>
     */
    private function attributes(ServerRequest $request, Team $team): array
    {
        $data = $request->validated();

        $categoryId = $data['server_category_id'] ?? null;

        if (filled($data['new_category'] ?? null)) {
            $categoryId = $team->serverCategories()
                ->firstOrCreate(['name' => trim($data['new_category'])])->id;
        }

        if ($request->serverType() === ServerType::Redis) {
            return [
                'type' => ServerType::Redis->value,
                'name' => $data['name'],
                'provider' => filled($data['provider'] ?? null) ? trim($data['provider']) : null,
                'country' => $data['country'] ?? null,
                'host' => $data['host'],
                'port' => $data['port'] ?? 6379,
                'username' => filled($data['username'] ?? null) ? $data['username'] : null,
                'server_category_id' => $categoryId,
                'auth_type' => ServerAuthType::Password->value,
                'uses_agent' => false,
                'has_docker' => false,
                'password' => $data['password'] ?? null,
                'ssh_key_id' => null,
                'ignored_alerts' => null,
            ];
        }

        if ($request->serverType() === ServerType::Mysql) {
            return [
                'type' => ServerType::Mysql->value,
                'name' => $data['name'],
                'provider' => filled($data['provider'] ?? null) ? trim($data['provider']) : null,
                'country' => $data['country'] ?? null,
                'host' => $data['host'],
                'port' => $data['port'] ?? 3306,
                'username' => $data['username'],
                'server_category_id' => $categoryId,
                'auth_type' => ServerAuthType::Password->value,
                'uses_agent' => false,
                'has_docker' => false,
                'password' => $data['password'] ?? null,
                'ssh_key_id' => null,
                'ignored_alerts' => null,
            ];
        }

        $usesPassword = $data['auth_type'] === ServerAuthType::Password->value;
        $usesKey = $data['auth_type'] === ServerAuthType::Key->value;

        return [
            'type' => ServerType::Server->value,
            'name' => $data['name'],
            'provider' => filled($data['provider'] ?? null) ? trim($data['provider']) : null,
            'country' => $data['country'] ?? null,
            'host' => $data['host'] ?? null,
            'port' => $data['port'] ?? 22,
            'username' => $data['username'] ?? null,
            'server_category_id' => $categoryId,
            'auth_type' => $data['auth_type'],
            'uses_agent' => $data['auth_type'] !== ServerAuthType::Agent->value && ($data['uses_agent'] ?? false),
            'has_docker' => (bool) ($data['has_docker'] ?? false),
            'report_interval' => (int) ($data['report_interval'] ?? Server::DEFAULT_REPORT_INTERVAL),
            'password' => $usesPassword ? ($data['password'] ?? null) : null,
            'ssh_key_id' => $usesKey ? $data['ssh_key_id'] : null,
            ...$this->jumpAttributes($data),
            'ignored_alerts' => array_values(array_unique($data['ignored_alerts'] ?? [])) ?: null,
            'file_watch_paths' => $request->fileWatchPaths() ?: null,
            'file_watch_excludes' => $request->fileWatchPaths() !== [] ? $request->fileWatchExcludes() : null,
        ];
    }

    /**
     * The jump host of a server with SSH access, or empty columns when there is none.
     *
     * @param  array<string, mixed>  $data
     * @return array<string, mixed>
     */
    private function jumpAttributes(array $data): array
    {
        $usesJump = $data['auth_type'] !== ServerAuthType::Agent->value && ($data['use_jump_host'] ?? false);
        $usesKey = $usesJump && $data['jump_auth_type'] === ServerAuthType::Key->value;

        return [
            'jump_host' => $usesJump ? $data['jump_host'] : null,
            'jump_port' => $usesJump ? (int) $data['jump_port'] : null,
            'jump_username' => $usesJump ? $data['jump_username'] : null,
            'jump_auth_type' => $usesJump ? $data['jump_auth_type'] : null,
            'jump_password' => $usesJump && ! $usesKey ? ($data['jump_password'] ?? null) : null,
            'jump_ssh_key_id' => $usesKey ? $data['jump_ssh_key_id'] : null,
        ];
    }

    /**
     * @return array<string, mixed>|null
     */
    private function presentMetric(?ServerMetric $metric): ?array
    {
        if ($metric === null) {
            return null;
        }

        return [
            'cpu_percent' => (float) $metric->cpu_percent,
            'memory_percent' => $metric->memory_total > 0
                ? round($metric->memory_used / $metric->memory_total * 100, 1)
                : 0,
            'disk_percent' => $metric->disks->max(fn (ServerMetricDisk $disk) => $disk->usedPercent()) ?? 0,
            'collected' => $metric->collected_at->diffForHumans(),
        ];
    }

    /**
     * A server that sends its data through the agent needs its token, which is shown once on the install page.
     */
    private function afterSave(Server $server): RedirectResponse
    {
        if ($server->isMysql() || $server->isRedis()) {
            return to_route('servers.index');
        }

        if (! $server->collectsViaAgent()) {
            $server->forceFill(['agent_token_hash' => null])->save();

            return to_route('servers.index');
        }

        if ($server->agent_token_hash === null) {
            session()->flash('agent_token', $server->issueAgentToken());
        }

        return to_route('servers.agent.show', $server);
    }

    private function needsTeam(): RedirectResponse
    {
        Inertia::flash('toast', ['type' => 'error', 'message' => __('Create a team first, servers belong to a team.')]);

        return to_route('teams.index');
    }

    /**
     * The documentation of the server, or null when the user may not read it.
     *
     * @return array{items: array<int, array<string, mixed>>, canCreate: bool}|null
     */
    private function documentsOf(Server $server): ?array
    {
        $user = request()->user();

        if (! $user->can('permit', [$server->team, 'docs.view'])) {
            return null;
        }

        return [
            'items' => $server->documents()->orderBy('title')->get(['id', 'title', 'template', 'status', 'reviewed_at'])
                ->map(fn ($document) => [
                    'id' => $document->id,
                    'title' => $document->title,
                    'template' => $document->template,
                    'status' => $document->status->value,
                ])->all(),
            'canCreate' => $user->can('permit', [$server->team, 'docs.edit']),
        ];
    }
}
