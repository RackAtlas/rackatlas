<?php

namespace App\Notifications;

use App\Enums\AlertType;
use App\Models\User;
use App\Notifications\Concerns\UsesPreferredChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;
use Illuminate\Support\HtmlString;

/**
 * Something is wrong on a server (or it is fine again). The text is built when the
 * notification is sent, so it is written in the language of each recipient.
 */
class ServerAlertNotification extends Notification implements ShouldQueue
{
    use Queueable, UsesPreferredChannels;

    public int $tries = 3;

    /**
     * @return array<int, int>
     */
    public function backoff(): array
    {
        return [30, 120];
    }

    /**
     * @param  array<string, mixed>  $context
     */
    public function __construct(
        public readonly string $serverName,
        public readonly AlertType $type,
        public readonly string $key,
        public readonly array $context,
        public readonly bool $resolved = false,
    ) {
        $this->afterCommit();
    }

    /**
     * An outage, a failed service, a critical log entry or a broken database is worth waking somebody up.
     * High resource use, an anomaly, changed files (mostly a deploy) and every "resolved" message can wait.
     */
    public function isCritical(): bool
    {
        return ! $this->resolved && ! in_array($this->type, [AlertType::Resource, AlertType::Anomaly, AlertType::Files], true);
    }

    public function title(): string
    {
        $title = match (true) {
            $this->type === AlertType::Offline => __(':server is offline', ['server' => $this->serverName]),
            $this->type === AlertType::Service => __(':server: a service failed', ['server' => $this->serverName]),
            $this->type === AlertType::Log => __(':server: critical error in the log', ['server' => $this->serverName]),
            $this->type === AlertType::Files => __(':server: files changed', ['server' => $this->serverName]),
            $this->key === 'web:down' => __(':server: nginx is not running', ['server' => $this->serverName]),
            $this->key === 'web:spike' => __(':server: unusually high web traffic', ['server' => $this->serverName]),
            $this->key === 'web:errors' => __(':server: the website returns server errors', ['server' => $this->serverName]),
            $this->key === 'web:address' => __(':server: one address makes much of the traffic', ['server' => $this->serverName]),
            $this->key === 'db:connections' => __(':server: database connections almost exhausted', ['server' => $this->serverName]),
            $this->key === 'db:replication' => __(':server: database replication is broken', ['server' => $this->serverName]),
            $this->key === 'db:lag' => __(':server: database replica is lagging', ['server' => $this->serverName]),
            str_starts_with($this->key, 'redis:memory:') => __(':server: Redis memory almost full', ['server' => $this->serverName]),
            str_starts_with($this->key, 'redis:replication:') => __(':server: Redis replication is down', ['server' => $this->serverName]),
            str_starts_with($this->key, 'redis:persistence:') => __(':server: Redis cannot save to disk', ['server' => $this->serverName]),
            str_starts_with($this->key, 'redis:cluster:') => __(':server: Redis cluster is not healthy', ['server' => $this->serverName]),
            $this->type === AlertType::Anomaly && str_starts_with($this->key, 'forecast:disk:') => __(':server: disk will be full soon', ['server' => $this->serverName]),
            $this->type === AlertType::Anomaly => __(':server: unusual behaviour', ['server' => $this->serverName]),
            $this->key === 'cpu' => __(':server: high CPU usage', ['server' => $this->serverName]),
            $this->key === 'ram' => __(':server: high memory usage', ['server' => $this->serverName]),
            default => __(':server: disk is almost full', ['server' => $this->serverName]),
        };

        return $this->resolved ? __('Resolved: :title', ['title' => $title]) : $title;
    }

    public function body(): string
    {
        $context = $this->context;

        if ($this->resolved) {
            return __('The problem is gone.');
        }

        return match (true) {
            $this->type === AlertType::Offline => __('No data from the server for :minutes minutes.', ['minutes' => $context['minutes'] ?? '?']),
            $this->type === AlertType::Service => __('The systemd unit :unit failed.', ['unit' => $context['unit'] ?? '?']),
            $this->type === AlertType::Log => (string) ($context['message'] ?? ''),
            $this->type === AlertType::Files => trim(__('Added: :added, modified: :modified, deleted: :deleted.', [
                'added' => $context['added'] ?? 0, 'modified' => $context['modified'] ?? 0, 'deleted' => $context['deleted'] ?? 0,
            ]).' '.($context['path'] ?? '')),
            $this->key === 'web:down' => __('The state of the nginx service is :state.', ['state' => $context['state'] ?? '?']),
            $this->key === 'web:spike' => __(':value requests per second, usually :normal at this time.', ['value' => $context['value'] ?? '?', 'normal' => $context['normal'] ?? '?']),
            $this->key === 'web:errors' => __(':value% of the requests of the last minutes ended with a 5xx error (:count).', ['value' => $context['value'] ?? '?', 'count' => $context['count'] ?? '?']),
            $this->key === 'web:address' => __('The address :ip made :value% of all requests in the last hours.', ['ip' => $context['ip'] ?? '?', 'value' => $context['value'] ?? '?']),
            $this->key === 'db:connections' => __('Using :value% of the allowed connections (limit :limit%).', ['value' => $context['value'] ?? '?', 'limit' => $context['limit'] ?? '?']),
            $this->key === 'db:replication' => trim(__('The replica stopped reading or applying changes from the source.').' '.($context['error'] ?? '')),
            $this->key === 'db:lag' => __('The replica is :seconds seconds behind the source.', ['seconds' => $context['seconds'] ?? '?']),
            str_starts_with($this->key, 'redis:memory:') => __('Redis on port :port uses :value% of its memory limit (limit :limit%).', ['port' => $context['port'] ?? '?', 'value' => $context['value'] ?? '?', 'limit' => $context['limit'] ?? '?']),
            str_starts_with($this->key, 'redis:replication:') => __('Redis on port :port lost the connection to its master.', ['port' => $context['port'] ?? '?']),
            str_starts_with($this->key, 'redis:persistence:') => __('The last save of Redis on port :port to disk failed.', ['port' => $context['port'] ?? '?']),
            str_starts_with($this->key, 'redis:cluster:') => __('The state of the Redis cluster on port :port is :state.', ['port' => $context['port'] ?? '?', 'state' => $context['state'] ?? '?']),
            $this->type === AlertType::Anomaly && str_starts_with($this->key, 'forecast:disk:') => __('Disk :mount will be full in about :days days at the current pace.', ['mount' => $context['mount'] ?? '?', 'days' => $context['days'] ?? '?']),
            $this->type === AlertType::Anomaly => __(':metric is :value, normally :normal.', ['metric' => $this->metricLabel((string) ($context['metric'] ?? '')), 'value' => $context['value'] ?? '?', 'normal' => $context['normal'] ?? '?']),
            $this->key === 'cpu' => __('CPU usage is :value% (limit :limit%).', ['value' => $context['value'] ?? '?', 'limit' => $context['limit'] ?? '?']),
            $this->key === 'ram' => __('Memory usage is :value% (limit :limit%).', ['value' => $context['value'] ?? '?', 'limit' => $context['limit'] ?? '?']),
            default => __('Disk :mount is :value% full (limit :limit%).', ['mount' => $context['mount'] ?? '?', 'value' => $context['value'] ?? '?', 'limit' => $context['limit'] ?? '?']),
        };
    }

    private function metricLabel(string $metric): string
    {
        return match ($metric) {
            'cpu' => __('CPU usage (%)'),
            'ram' => __('Memory usage (%)'),
            'load' => __('Load per core'),
            'net_rx' => __('Incoming traffic (B/s)'),
            'net_tx' => __('Outgoing traffic (B/s)'),
            default => $metric,
        };
    }

    public function toMail(User $notifiable): MailMessage
    {
        $message = (new MailMessage)
            ->subject($this->title())
            ->level($this->resolved ? 'success' : 'error')
            ->greeting($this->title())
            ->line($this->body())
            ->action(
                $this->type === AlertType::Files ? __('Show the changes') : __('Open the dashboard'),
                $this->type === AlertType::Files ? route('logs.index') : route('dashboard'),
            );

        if ($this->type === AlertType::Log && ($this->context['count'] ?? 1) > 1) {
            $message->line(__(':count critical entries in the last minutes.', ['count' => $this->context['count']]));
        }

        if ($this->type === AlertType::Files && ! $this->resolved) {
            $this->addChangedFiles($message);
        }

        return $message->line(__('You can change which notifications you get in Settings → Notifications.'));
    }

    /**
     * Every changed path the scan reported, grouped by kind. A path is put in a code span, which the Markdown
     * renderer escapes, so a file name can never add markup to the mail.
     */
    private function addChangedFiles(MailMessage $message): void
    {
        $changes = collect($this->context['changes'] ?? [])->filter(fn ($change) => is_array($change) && is_string($change['path'] ?? null));

        $groups = [
            'added' => __('Added files'),
            'modified' => __('Modified files'),
            'deleted' => __('Deleted files'),
        ];

        foreach ($groups as $kind => $label) {
            $paths = $changes->where('kind', $kind)->pluck('path');

            if ($paths->isEmpty()) {
                continue;
            }

            $list = $paths->map(fn (string $path) => '- `'.str_replace('`', "'", preg_replace('/[\x00-\x1F\x7F]/', '', $path)).'`')->implode("\n");

            $message->line(new HtmlString('**'.e($label).' ('.$paths->count().')**'."\n\n".$list));
        }

        $unlisted = (int) ($this->context['added'] ?? 0) + (int) ($this->context['modified'] ?? 0) + (int) ($this->context['deleted'] ?? 0) - $changes->count();

        if ($unlisted > 0) {
            $message->line(__(':count more changes are not listed.', ['count' => $unlisted]));
        }
    }

    /**
     * @return array<string, mixed>
     */
    public function toWebPush(User $notifiable): array
    {
        return [
            'title' => $this->title(),
            'body' => $this->body(),
            'url' => $this->type === AlertType::Files ? route('logs.index', [], false) : route('dashboard', [], false),
            'tag' => 'alert-'.$this->type->value.'-'.md5($this->serverName.$this->key),
            'critical' => $this->isCritical(),
        ];
    }
}
