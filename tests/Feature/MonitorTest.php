<?php

namespace Tests\Feature;

use App\Enums\TeamRole;
use App\Models\Monitor;
use App\Models\MonitorCheck;
use App\Models\Team;
use App\Models\User;
use App\Notifications\MonitorStatusNotification;
use App\Services\Monitoring\TargetGuard;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Notification;
use Illuminate\Support\Facades\Process;
use Tests\TestCase;

class MonitorTest extends TestCase
{
    use LazilyRefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Http::preventStrayRequests();
        Process::preventStrayProcesses();
        // With Vite running, pages would ask it for server rendering.
        config(['inertia.ssr.enabled' => false]);
    }

    private function input(array $overrides = []): array
    {
        return [
            'name' => 'Shop', 'tags' => [], 'type' => 'http', 'target' => 'https://93.184.216.34',
            'interval_minutes' => 1, 'timeout_seconds' => 5, 'retries' => 1,
            ...$overrides,
        ];
    }

    public function test_a_new_monitor_is_checked_right_away_and_listed(): void
    {
        Http::fake(['*' => Http::response('ok')]);
        $team = Team::factory()->create();

        $this->actingAs($team->owner)->post(route('monitors.store'), $this->input())->assertSessionHasNoErrors();

        $this->assertSame('up', Monitor::sole()->status);
        $this->actingAs($team->owner)->get(route('monitors.index'))->assertInertia(fn ($page) => $page
            ->component('monitors/index')
            ->has('monitors', 1)
            ->has('monitors.0.checks', 1)
            ->where('monitors.0.uptime_day', 100));
    }

    public function test_websites_are_asked_like_a_browser_would_ask(): void
    {
        Http::fake(['*' => Http::response('ok')]);
        Monitor::factory()->create();

        $this->artisan('monitors:check');

        Http::assertSent(fn ($request) => str_starts_with($request->header('User-Agent')[0], 'Mozilla/5.0')
            && $request->hasHeader('Accept-Language'));
    }

    public function test_tags_are_tidied_up_and_listed(): void
    {
        Http::fake(['*' => Http::response('ok')]);
        $team = Team::factory()->create();

        $this->actingAs($team->owner)
            ->post(route('monitors.store'), $this->input(['tags' => [' prod ', 'Prod', '', 'client']]))
            ->assertSessionHasNoErrors();

        $this->assertSame(['prod', 'client'], Monitor::sole()->tags);
        $this->actingAs($team->owner)->get(route('monitors.index'))
            ->assertInertia(fn ($page) => $page->where('monitors.0.tags', ['prod', 'client']));

        $this->actingAs($team->owner)
            ->put(route('monitors.update', Monitor::sole()), $this->input(['tags' => []]))
            ->assertSessionHasNoErrors();
        $this->assertSame([], Monitor::sole()->tags);
    }

    public function test_the_team_is_told_once_when_it_goes_down_and_once_when_it_is_back(): void
    {
        Notification::fake();
        Http::fakeSequence()->push('', 500)->push('', 500)->push('', 500)->push('ok');
        $monitor = Monitor::factory()->create(['retries' => 1]);
        $owner = $monitor->team->owner;

        $this->artisan('monitors:check');
        $this->assertSame('pending', $monitor->refresh()->status);
        Notification::assertNothingSent();

        $this->travel(1)->minutes();
        $this->artisan('monitors:check');
        $this->travel(1)->minutes();
        $this->artisan('monitors:check');
        $this->assertSame('down', $monitor->refresh()->status);
        Notification::assertSentToTimes($owner, MonitorStatusNotification::class, 1);

        $this->travel(1)->minutes();
        $this->artisan('monitors:check');
        $this->assertSame('up', $monitor->refresh()->status);
        Notification::assertSentToTimes($owner, MonitorStatusNotification::class, 2);
    }

    public function test_only_due_and_active_monitors_are_checked(): void
    {
        Http::fake(['*' => Http::response('ok')]);
        Monitor::factory()->create(['interval_minutes' => 5]);
        Monitor::factory()->create(['is_active' => false]);

        $this->artisan('monitors:check')->expectsOutput('1 monitors checked.');
        $this->travel(1)->minutes();
        $this->artisan('monitors:check')->expectsOutput('0 monitors checked.');
    }

    public function test_ping_and_port_are_checked(): void
    {
        Process::fake(['*' => Process::result('64 bytes from 93.184.216.34: time=12.4 ms')]);
        config(['monitoring.allow_private' => true]);
        $server = stream_socket_server('tcp://127.0.0.1:0');
        $port = (int) substr(strrchr(stream_socket_get_name($server, false), ':'), 1);
        $ping = Monitor::factory()->create(['type' => 'ping', 'target' => '93.184.216.34']);
        $open = Monitor::factory()->create(['type' => 'port', 'target' => '127.0.0.1', 'port' => $port]);

        $this->artisan('monitors:check');

        $this->assertSame(['up', 12], [$ping->refresh()->status, $ping->response_ms]);
        $this->assertSame('up', $open->refresh()->status);
        fclose($server);
    }

    public function test_private_addresses_are_refused(): void
    {
        $team = Team::factory()->create();

        foreach (['127.0.0.1', '10.0.0.5', '169.254.169.254', '100.100.1.1', '::1'] as $ip) {
            $this->assertNull(app(TargetGuard::class)->resolve($ip), $ip);
        }

        $this->actingAs($team->owner)
            ->post(route('monitors.store'), $this->input(['target' => 'http://127.0.0.1/admin']))
            ->assertSessionHasErrors('target');
        $this->actingAs($team->owner)
            ->post(route('monitors.store'), $this->input(['type' => 'ping', 'target' => '-f']))
            ->assertSessionHasErrors('target');
    }

    public function test_a_port_monitor_needs_a_port(): void
    {
        $team = Team::factory()->create();

        $this->actingAs($team->owner)
            ->post(route('monitors.store'), $this->input(['type' => 'port', 'target' => '93.184.216.34']))
            ->assertSessionHasErrors('port');
    }

    public function test_monitors_belong_to_their_team_and_need_the_permission(): void
    {
        $monitor = Monitor::factory()->create();
        $stranger = Team::factory()->create()->owner;
        $member = User::factory()->create();
        $monitor->team->members()->attach($member, ['role' => TeamRole::Member->value]);

        $this->actingAs($stranger)->delete(route('monitors.destroy', $monitor))->assertForbidden();
        $this->actingAs($stranger)->post(route('monitors.check', $monitor))->assertForbidden();
        $this->actingAs($member)->get(route('monitors.index'))->assertOk();
        $this->actingAs($member)->post(route('monitors.toggle', $monitor))->assertForbidden();
        $this->actingAs($member)->post(route('monitors.store'), $this->input())->assertForbidden();
    }

    public function test_old_checks_are_pruned(): void
    {
        $monitor = Monitor::factory()->create();
        $monitor->checks()->create(['is_up' => true, 'checked_at' => now()->subDays(8)]);
        $monitor->checks()->create(['is_up' => true, 'checked_at' => now()]);

        $this->artisan('model:prune', ['--model' => [MonitorCheck::class]]);

        $this->assertSame(1, $monitor->checks()->count());
    }
}
