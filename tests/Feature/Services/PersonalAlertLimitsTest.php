<?php

namespace Tests\Feature\Services;

use App\Enums\ServerAuthType;
use App\Enums\ServerStatus;
use App\Enums\TeamRole;
use App\Models\DashboardPreference;
use App\Models\Server;
use App\Models\Team;
use App\Models\User;
use App\Models\UserDevice;
use App\Notifications\ServerAlertNotification;
use App\Services\Alerts\AlertEvaluator;
use App\Support\DashboardSettings;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class PersonalAlertLimitsTest extends TestCase
{
    use LazilyRefreshDatabase;

    private Server $server;

    private User $owner;

    private User $member;

    protected function setUp(): void
    {
        parent::setUp();

        Notification::fake();

        $team = Team::factory()->create();
        $this->server = $team->servers()->create([
            'name' => 'db', 'host' => 'example.com', 'port' => 22, 'username' => 'root',
            'auth_type' => ServerAuthType::Password, 'password' => 'secret',
        ]);
        $this->server->forceFill(['status' => ServerStatus::Online, 'last_seen_at' => now()])->save();

        $this->owner = $team->owner;
        $this->owner->forceFill(['email_verified_at' => now()])->save();
        $this->member = User::factory()->create(['email_verified_at' => now()]);
        $team->members()->attach($this->member->id, ['role' => TeamRole::Member->value]);
    }

    private function saveCpuLimit(User $user, int $critical, ?int $deviceId = null): void
    {
        $settings = DashboardSettings::defaults();
        $settings['thresholds']['cpu'] = ['warn' => $critical - 1, 'critical' => $critical];

        DashboardPreference::query()->create([
            'user_id' => $user->id, 'team_id' => $this->server->team_id, 'device_id' => $deviceId, 'settings' => $settings,
        ]);
    }

    private function cpu(float $percent): void
    {
        $this->server->metrics()->delete();

        foreach (range(1, 3) as $minute) {
            $this->server->metrics()->create([
                'collected_at' => now()->subMinutes($minute), 'cpu_percent' => $percent, 'cpu_cores' => 4,
                'load_1' => 1, 'load_5' => 1, 'load_15' => 1, 'memory_total' => 1000, 'memory_used' => 100,
                'swap_total' => 0, 'swap_used' => 0, 'uptime_seconds' => 1000,
            ]);
        }

        app(AlertEvaluator::class)->evaluate($this->server);
    }

    public function test_only_the_members_whose_own_limit_is_crossed_are_told(): void
    {
        $this->saveCpuLimit($this->owner, 80);

        $this->cpu(85);

        $this->assertSame([$this->owner->id], $this->server->alerts()->sole()->notified_user_ids);
        Notification::assertSentTo($this->owner, ServerAlertNotification::class, fn (ServerAlertNotification $notification) => $notification->key === 'cpu' && $notification->context['limit'] === 80);
        Notification::assertNotSentTo($this->member, ServerAlertNotification::class);
    }

    public function test_a_member_with_a_higher_limit_is_told_once_the_value_reaches_it_and_both_hear_it_is_over(): void
    {
        $this->saveCpuLimit($this->owner, 80);

        $this->cpu(85);
        $this->cpu(97);

        Notification::assertSentToTimes($this->owner, ServerAlertNotification::class, 1);
        Notification::assertSentTo($this->member, ServerAlertNotification::class, fn (ServerAlertNotification $notification) => ! $notification->resolved && $notification->context['limit'] === 95);

        $this->cpu(10);

        $this->assertNotNull($this->server->alerts()->sole()->resolved_at);
        Notification::assertSentTo($this->owner, ServerAlertNotification::class, fn (ServerAlertNotification $notification) => $notification->resolved);
        Notification::assertSentTo($this->member, ServerAlertNotification::class, fn (ServerAlertNotification $notification) => $notification->resolved);
    }

    public function test_the_resolved_message_goes_only_to_those_who_were_told(): void
    {
        $this->saveCpuLimit($this->owner, 80);

        $this->cpu(85);
        $this->cpu(10);

        Notification::assertSentToTimes($this->owner, ServerAlertNotification::class, 2);
        Notification::assertNotSentTo($this->member, ServerAlertNotification::class);
    }

    public function test_no_alert_below_every_limit_of_the_team(): void
    {
        $this->cpu(90);

        $this->assertSame(0, $this->server->alerts()->count());
        Notification::assertNothingSent();
    }

    public function test_the_dashboard_saved_last_decides_for_a_member_with_several_devices(): void
    {
        $device = UserDevice::query()->forceCreate(['user_id' => $this->owner->id, 'token_hash' => str_repeat('a', 64), 'last_active_at' => now()]);
        $this->saveCpuLimit($this->owner, 98);
        $this->travel(1)->minute();
        $this->saveCpuLimit($this->owner, 80, $device->id);

        $this->cpu(85);

        Notification::assertSentTo($this->owner, ServerAlertNotification::class);
    }
}
