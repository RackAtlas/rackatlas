<?php

namespace App\Models;

use App\Enums\ServerAuthType;
use App\Enums\ServerStatus;
use App\Enums\ServerType;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Attributes\Scope;
use Illuminate\Database\Eloquent\Builder;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Support\Carbon;
use Illuminate\Support\Str;
use Spatie\Activitylog\Models\Concerns\LogsActivity;
use Spatie\Activitylog\Support\LogOptions;

/**
 * @property int $id
 * @property int $team_id
 * @property ServerType $type
 * @property int|null $server_category_id
 * @property string $name
 * @property string|null $provider Hosting company the server runs at
 * @property string|null $country ISO 3166-1 alpha-2 code of the country the server is in
 * @property string $host
 * @property int $port
 * @property string|null $ssh_host_fingerprint
 * @property string $username
 * @property ServerAuthType $auth_type How the app logs in over SSH. Agent means there is no SSH access at all.
 * @property bool $uses_agent Whether the data comes from the agent although the server also has SSH access
 * @property bool $has_docker Whether Docker runs on the machine, so its containers are collected and managed
 * @property bool $has_nginx Whether the agent reads the nginx logs of the machine
 * @property array<string, mixed>|null $nginx_info State of nginx, its latest errors and why the logs cannot be read
 * @property string|null $docker_error Why the containers could not be read, until they can
 * @property Carbon|null $docker_checked_at
 * @property string|null $password
 * @property int|null $ssh_key_id
 * @property string|null $jump_host SSH server the app goes through to reach this one, e.g. the Proxmox host of a VM
 * @property int|null $jump_port
 * @property string|null $jump_username
 * @property ServerAuthType|null $jump_auth_type
 * @property string|null $jump_password
 * @property int|null $jump_ssh_key_id
 * @property string|null $jump_host_fingerprint
 * @property string|null $agent_token_hash
 * @property string|null $agent_version
 * @property array<int, string>|null $failed_units
 * @property array<int, string>|null $ignored_alerts
 * @property bool $watch_enabled Whether the server is compared with its own normal behaviour around the clock
 * @property int $report_interval Seconds between two reports of the agent
 * @property bool $in_maintenance While true the server raises no alerts and sends no notifications
 * @property array<string, mixed>|null $network_info Links (state, speed) and listening ports from the agent
 * @property array<string, string|int|bool>|null $system_info Facts the agent reports: OS, kernel, CPU model, pending updates
 * @property ServerStatus $status
 * @property Carbon|null $last_checked_at
 * @property Carbon|null $last_seen_at
 * @property array<int, string>|null $file_watch_paths Directories whose files are watched for changes
 * @property array<int, string>|null $file_watch_excludes File and directory names skipped in the watched directories
 * @property Carbon|null $file_watch_scanned_at
 * @property int|null $file_watch_count Files in the watched directories at the last scan
 * @property array<int, string>|null $file_watch_missing Watched directories that were not there at the last scan
 */
#[Fillable(['team_id', 'type', 'server_category_id', 'name', 'provider', 'country', 'host', 'port', 'username', 'auth_type', 'uses_agent', 'has_docker', 'has_nginx', 'password', 'ssh_key_id', 'jump_host', 'jump_port', 'jump_username', 'jump_auth_type', 'jump_password', 'jump_ssh_key_id', 'ignored_alerts', 'in_maintenance', 'watch_enabled', 'report_interval', 'file_watch_paths', 'file_watch_excludes'])]
#[Hidden(['password', 'jump_password', 'agent_token_hash'])]
class Server extends Model
{
    use LogsActivity;

    /**
     * @var array<string, mixed>
     */
    protected $attributes = [
        'type' => 'server',
    ];

    /** The sources of warnings a server can be told to stay quiet about. */
    public const IGNORABLE_ALERTS = ['cpu', 'ram', 'disk', 'services', 'logs', 'files', 'web'];

    /** The choices for how often a server reports, in seconds: 10 s up to 12 h. */
    public const REPORT_INTERVALS = [10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 14400, 21600, 43200];

    public const DEFAULT_REPORT_INTERVAL = 60;

    protected function casts(): array
    {
        return [
            'type' => ServerType::class,
            'auth_type' => ServerAuthType::class,
            'uses_agent' => 'boolean',
            'has_docker' => 'boolean',
            'has_nginx' => 'boolean',
            'nginx_info' => 'array',
            'docker_checked_at' => 'datetime',
            'password' => 'encrypted',
            'jump_auth_type' => ServerAuthType::class,
            'jump_password' => 'encrypted',
            'status' => ServerStatus::class,
            'last_checked_at' => 'datetime',
            'last_seen_at' => 'datetime',
            'failed_units' => 'array',
            'ignored_alerts' => 'array',
            'in_maintenance' => 'boolean',
            'watch_enabled' => 'boolean',
            'report_interval' => 'integer',
            'system_info' => 'array',
            'network_info' => 'array',
            'file_watch_paths' => 'array',
            'file_watch_excludes' => 'array',
            'file_watch_scanned_at' => 'datetime',
            'file_watch_count' => 'integer',
            'file_watch_missing' => 'array',
        ];
    }

    /**
     * Seconds between two reports. Servers that are collected over SSH are polled by the scheduler once a minute
     * at best, so they never go below that.
     */
    public function reportEvery(): int
    {
        $interval = in_array((int) $this->report_interval, self::REPORT_INTERVALS, true)
            ? (int) $this->report_interval
            : self::DEFAULT_REPORT_INTERVAL;

        return $this->collectsViaAgent() ? $interval : max(60, $interval);
    }

    /**
     * Minutes without a report after which the server counts as offline: three missed reports, never under 3 minutes.
     */
    public function silentAfterMinutes(): int
    {
        return max(3, (int) ceil($this->reportEvery() * 3 / 60));
    }

    /**
     * Whether the warnings from one source (cpu, ram, disk, services, logs) are switched off for this server.
     */
    public function ignoresAlert(string $source): bool
    {
        return in_array($source, $this->ignored_alerts ?? [], true);
    }

    /**
     * Whether this is a Linux machine, as opposed to a database that is only queried.
     */
    public function isMachine(): bool
    {
        return $this->type === ServerType::Server;
    }

    public function isMysql(): bool
    {
        return $this->type === ServerType::Mysql;
    }

    public function isRedis(): bool
    {
        return $this->type === ServerType::Redis;
    }

    /**
     * Whether the metrics come from the agent. Otherwise the app collects them over SSH.
     */
    public function collectsViaAgent(): bool
    {
        return $this->isMachine() && $this->auth_type === ServerAuthType::Agent || $this->uses_agent;
    }

    /**
     * Whether the app can log in over SSH (Docker, applications, files and the like need it);
     * a server that only reports through the agent has no SSH login details.
     */
    public function hasSshAccess(): bool
    {
        return $this->isMachine() && $this->auth_type !== ServerAuthType::Agent;
    }

    public function usesJumpHost(): bool
    {
        return filled($this->jump_host) && $this->hasSshAccess();
    }

    /**
     * Servers that are watched around the clock.
     *
     * @param  Builder<Server>  $query
     */
    #[Scope]
    protected function watched(Builder $query): void
    {
        $query->where('watch_enabled', true)->where('in_maintenance', false);
    }

    /**
     * Linux machines only, without the databases.
     *
     * @param  Builder<Server>  $query
     */
    #[Scope]
    protected function machines(Builder $query): void
    {
        $query->where('type', ServerType::Server->value);
    }

    /**
     * @param  Builder<Server>  $query
     */
    #[Scope]
    protected function mysql(Builder $query): void
    {
        $query->where('type', ServerType::Mysql->value);
    }

    /**
     * @param  Builder<Server>  $query
     */
    #[Scope]
    protected function redis(Builder $query): void
    {
        $query->where('type', ServerType::Redis->value);
    }

    /**
     * Servers that send their data through the agent, with or without SSH access.
     *
     * @param  Builder<Server>  $query
     */
    #[Scope]
    protected function viaAgent(Builder $query): void
    {
        $query->where(fn (Builder $inner) => $inner
            ->where('auth_type', ServerAuthType::Agent->value)
            ->orWhere('uses_agent', true));
    }

    public function team(): BelongsTo
    {
        return $this->belongsTo(Team::class);
    }

    public function category(): BelongsTo
    {
        return $this->belongsTo(ServerCategory::class, 'server_category_id');
    }

    public function sshKey(): BelongsTo
    {
        return $this->belongsTo(SshKey::class);
    }

    public function jumpSshKey(): BelongsTo
    {
        return $this->belongsTo(SshKey::class, 'jump_ssh_key_id');
    }

    public function metrics(): HasMany
    {
        return $this->hasMany(ServerMetric::class);
    }

    public function networkSamples(): HasMany
    {
        return $this->hasMany(ServerNetworkSample::class);
    }

    /**
     * @return HasMany<NginxSample, $this>
     */
    public function nginxSamples(): HasMany
    {
        return $this->hasMany(NginxSample::class);
    }

    public function databaseMetrics(): HasMany
    {
        return $this->hasMany(DatabaseMetric::class);
    }

    public function latestDatabaseMetric(): HasOne
    {
        return $this->hasOne(DatabaseMetric::class)->latestOfMany('collected_at');
    }

    public function redisMetrics(): HasMany
    {
        return $this->hasMany(RedisMetric::class);
    }

    public function latestRedisMetric(): HasOne
    {
        return $this->hasOne(RedisMetric::class)->latestOfMany('collected_at');
    }

    public function latestMetric(): HasOne
    {
        return $this->hasOne(ServerMetric::class)->latestOfMany('collected_at');
    }

    /**
     * @return HasMany<ServerLog, $this>
     */
    public function logs(): HasMany
    {
        return $this->hasMany(ServerLog::class);
    }

    /**
     * @return HasMany<FileChange, $this>
     */
    public function fileChanges(): HasMany
    {
        return $this->hasMany(FileChange::class);
    }

    /**
     * Whether changes of files are watched on this server: it needs at least one directory.
     */
    public function watchesFiles(): bool
    {
        return $this->isMachine() && ($this->file_watch_paths ?? []) !== [];
    }

    /**
     * Create a new agent token. The plain value is returned once, only its hash is stored.
     */
    public function issueAgentToken(): string
    {
        $token = 'ra_'.Str::random(40);

        $this->forceFill(['agent_token_hash' => hash('sha256', $token)])->save();

        return $token;
    }

    public static function findByAgentToken(string $token): ?self
    {
        return static::query()->viaAgent()
            ->where('agent_token_hash', hash('sha256', $token))
            ->first();
    }

    public function documents(): HasMany
    {
        return $this->hasMany(Document::class);
    }

    public function dockerContainers(): HasMany
    {
        return $this->hasMany(DockerContainer::class);
    }

    public function services(): HasMany
    {
        return $this->hasMany(ServerService::class);
    }

    public function alerts(): HasMany
    {
        return $this->hasMany(ServerAlert::class);
    }

    public function errors(): HasMany
    {
        return $this->hasMany(ServerError::class);
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->useLogName('server')
            ->logOnly(['type', 'name', 'provider', 'country', 'host', 'port', 'username', 'auth_type', 'uses_agent', 'has_nginx', 'server_category_id', 'ssh_key_id', 'jump_host', 'jump_port', 'jump_username', 'jump_auth_type', 'jump_ssh_key_id', 'team_id', 'ignored_alerts', 'in_maintenance', 'watch_enabled', 'report_interval', 'file_watch_paths', 'file_watch_excludes'])
            ->logOnlyDirty()
            ->dontLogEmptyChanges();
    }
}
