<?php

namespace Tests\Feature;

use App\Enums\AlertType;
use App\Models\NginxTop;
use App\Models\NotificationPreference;
use App\Models\Server;
use App\Models\Team;
use App\Services\Nginx\NginxLoadReport;
use App\Services\Nginx\NginxReport;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class NginxTest extends TestCase
{
    use LazilyRefreshDatabase;

    private function agentServer(array $attributes = []): Server
    {
        $server = Team::factory()->create()->servers()->create([
            'name' => 'web', 'host' => '8.8.8.8', 'port' => 22, 'username' => 'root', 'auth_type' => 'agent',
            'has_nginx' => true, ...$attributes,
        ]);
        $server->team->owner->forceFill(['email_verified_at' => now()])->save();

        return $server;
    }

    private function send(Server $server, string $nginx)
    {
        $body = "###CPU1\ncpu  100 0 100 800 0 0 0 0 0 0\n###CPU2\ncpu  150 0 150 900 0 0 0 0 0 0\n###LOAD\n0.1 0.1 0.1 1/1 1\n###CORES\n2\n###MEM\nMemTotal: 1000 kB\nMemAvailable: 500 kB\n###UPTIME\n10\n".$nginx;

        return $this->call('POST', route('agent.ingest'), [], [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$server->issueAgentToken()], $body);
    }

    private function section(): string
    {
        return "###NGINX\nstate\tactive\nstub\t5\t1\t2\t2\nseconds\t60\nskipped\t0\n"
            ."site\tshop.sk\t120\t6000\t100\t5\t10\t5\t20\t100\t25.000\t3.000\t4\n"
            ."site\tblog\t30\t1000\t30\t0\t0\t0\t0\t0\t0.000\t0.000\t0\n"
            ."top\turl\t50\t5000\tshop.sk\t/cart\n"
            ."top\turl\t7\t700\tblog\t/post\n"
            ."top\tunknown\t1\t1\tshop.sk\tx\n"
            ."error\terror\t2\tconnect() failed while connecting to upstream\n"
            ."site\tbroken line\n";
    }

    public function test_the_agent_learns_whether_to_read_nginx(): void
    {
        $this->send($this->agentServer(), '')->assertOk()->assertJsonPath('nginx', true);
        $this->send($this->agentServer(['has_nginx' => false]), '')->assertOk()->assertJsonMissingPath('nginx');
    }

    public function test_reports_are_stored_and_summed_up(): void
    {
        $this->travelTo(now()->startOfHour()->addMinutes(10));
        $server = $this->agentServer();

        $this->send($server, $this->section())->assertOk();
        $this->travel(1)->minutes();
        $this->send($server, $this->section())->assertOk();

        $server->refresh();
        $this->assertSame('active', $server->nginx_info['state']);
        $this->assertSame(2, $server->nginx_info['errors'][0]['count']);
        $this->assertSame(4, $server->nginxSamples()->count());
        $this->assertSame(100, (int) NginxTop::query()->where('value', '/cart')->sole()->requests);

        $report = (new NginxReport($server, '1h'))->build();
        $this->assertSame(300, $report['totals']['requests']);
        $this->assertSame(0.25, $report['totals']['time_avg']);
        $this->assertSame(2.5, $report['points'][0]['requests']);
        $this->assertSame(['shop.sk', 'blog'], array_column($report['sites'], 'site'));
        $this->assertSame(['/cart', '/post'], array_column($report['tops']['url'], 'value'));

        $blog = (new NginxReport($server, '1h', 'blog'))->build();
        $this->assertSame(60, $blog['totals']['requests']);
        $this->assertSame(['/post'], array_column($blog['tops']['url'], 'value'));
    }

    public function test_nothing_is_counted_when_the_logs_cannot_be_read(): void
    {
        $server = $this->agentServer();

        $this->send($server, "###NGINX\nstate\tactive\n###NGINX_ERROR\nThe agent may not read the nginx logs.\n")->assertOk();

        $this->assertSame('The agent may not read the nginx logs.', $server->refresh()->nginx_info['error']);
        $this->assertSame(0, $server->nginxSamples()->count());
    }

    public function test_the_page_and_the_switch_belong_to_the_team(): void
    {
        $server = $this->agentServer(['has_nginx' => false]);
        $owner = $server->team->owner;
        $stranger = $this->agentServer()->team->owner;

        $this->actingAs($stranger)->put(route('nginx.update', $server), ['enabled' => true])->assertForbidden();

        $this->actingAs($owner)->put(route('nginx.update', $server), ['enabled' => true])->assertRedirect();
        $this->assertTrue($server->refresh()->has_nginx);

        $this->actingAs($owner)->get(route('nginx.index'))->assertOk();
        $this->actingAs($owner)->get(route('nginx.index', ['server' => $server->id]))->assertOk();
        $this->actingAs($stranger)->get(route('nginx.index', ['server' => $server->id]))->assertNotFound();
    }

    public function test_peaks_unique_addresses_and_countries_are_stored(): void
    {
        $server = $this->agentServer();

        $this->send($server, "###NGINX\nseconds\t60\nsite\tshop.sk\t120\t6000\t120\t0\t0\t0\t0\t0\t0.000\t0.000\t0\n"
            ."peak\tshop.sk\t9\nunique\tshop.sk\t30\npeak\t\t11\nunique\t\t34\ntop\tcountry\t5\t50\tshop.sk\tSK\n")->assertOk();

        $report = (new NginxReport($server, '1h'))->build();
        $this->assertSame(11, $report['totals']['peak']);
        $this->assertSame(34, $report['totals']['ips']);
        $this->assertSame('SK', $report['tops']['country'][0]['value']);
        $this->assertSame(30, (new NginxReport($server, '1h', 'shop.sk'))->build()['totals']['ips']);
        $this->assertSame(9, (new NginxReport($server, '1h', 'shop.sk'))->build()['points'][0]['peak']);
    }

    public function test_a_spike_server_errors_and_a_stopped_nginx_raise_alerts(): void
    {
        $this->travelTo(now()->startOfHour()->addMinutes(30));
        $server = $this->agentServer();

        foreach (range(1, 4) as $day) {
            $server->nginxSamples()->create(['site' => 'shop.sk', 'seconds' => 60, 'requests' => 60, 'collected_at' => now()->subDays($day)]);
        }

        $this->send($server, "###NGINX\nstate\tfailed\nseconds\t60\nsite\tshop.sk\t1200\t1\t1000\t0\t0\t200\t0\t0\t0.000\t0.000\t0\n"
            ."top\tip\t900\t1\tshop.sk\t203.0.113.7\n")->assertOk();

        $keys = $server->alerts()->whereNull('resolved_at')->pluck('key')->sort()->values()->all();
        $this->assertSame(['web:down', 'web:errors', 'web:spike'], $keys);

        $this->travel(10)->minutes();
        $this->send($server, "###NGINX\nstate\tactive\nseconds\t60\nsite\tshop.sk\t60\t1\t60\t0\t0\t0\t0\t0\t0.000\t0.000\t0\n")->assertOk();

        $this->assertSame(0, $server->alerts()->whereNull('resolved_at')->count());
    }

    public function test_ignored_web_warnings_stay_quiet_and_the_load_view_opens(): void
    {
        $server = $this->agentServer(['ignored_alerts' => ['web']]);

        $this->send($server, "###NGINX\nstate\tfailed\n")->assertOk();
        $this->assertSame(0, $server->alerts()->count());

        $this->actingAs($server->team->owner)->get(route('nginx.index', ['server' => $server->id, 'view' => 'load']))->assertOk();
        $this->assertSame([], (new NginxLoadReport($server, '24h'))->build()['alerts']);
    }

    public function test_web_server_warnings_have_their_own_switch(): void
    {
        $server = $this->agentServer();
        $owner = $server->team->owner;

        $this->actingAs($owner)->put(route('notifications.update'), [
            ...array_fill_keys(NotificationPreference::FLAGS, true),
            'notify_web' => false,
            'quiet_hours_enabled' => false, 'quiet_from' => '22:00', 'quiet_until' => '07:00',
        ])->assertSessionHasNoErrors();

        $preference = NotificationPreference::for($owner->refresh());

        $this->assertFalse($preference->wants(AlertType::Web, false));
        $this->assertTrue($preference->wants(AlertType::Service, false));
    }
}
