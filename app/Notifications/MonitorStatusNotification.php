<?php

namespace App\Notifications;

use App\Models\User;
use App\Notifications\Concerns\UsesPreferredChannels;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Notifications\Messages\MailMessage;
use Illuminate\Notifications\Notification;

/**
 * A monitored target stopped answering, or answers again. The text is built when the notification
 * is sent, so it is written in the language of each recipient.
 */
class MonitorStatusNotification extends Notification implements ShouldQueue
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

    public function __construct(
        public readonly int $monitorId,
        public readonly string $monitorName,
        public readonly bool $isUp,
        public readonly ?string $detail = null,
    ) {
        $this->afterCommit();
    }

    /** Only an outage may wake the phone in the quiet hours. */
    public function isCritical(): bool
    {
        return ! $this->isUp;
    }

    public function title(): string
    {
        return $this->isUp
            ? __(':name is up again', ['name' => $this->monitorName])
            : __(':name is down', ['name' => $this->monitorName]);
    }

    public function body(): string
    {
        return $this->isUp
            ? __('The monitor answers again.')
            : __('The monitor does not answer: :detail', ['detail' => $this->detail ?? '–']);
    }

    public function toMail(User $notifiable): MailMessage
    {
        return (new MailMessage)
            ->subject($this->title())
            ->level($this->isUp ? 'success' : 'error')
            ->greeting($this->title())
            ->line($this->body())
            ->action(__('Open the monitors'), route('monitors.index'))
            ->line(__('You can change which notifications you get in Settings → Notifications.'));
    }

    /**
     * @return array<string, mixed>
     */
    public function toWebPush(User $notifiable): array
    {
        return [
            'title' => $this->title(),
            'body' => $this->body(),
            'url' => route('monitors.index', [], false),
            'tag' => 'monitor-'.$this->monitorId,
        ];
    }
}
