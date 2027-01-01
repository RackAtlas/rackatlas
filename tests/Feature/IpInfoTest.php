<?php

namespace Tests\Feature;

use App\Models\Team;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Http;
use Tests\TestCase;

class IpInfoTest extends TestCase
{
    use LazilyRefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        Http::preventStrayRequests();
        config(['services.ipinfo.token' => 'test-token']);
        $this->actingAs(Team::factory()->create()->owner);
    }

    public function test_it_returns_what_ipinfo_knows_about_an_address(): void
    {
        Http::fake(['api.ipinfo.io/*' => Http::response(['ip' => '8.8.8.8', 'asn' => 'AS15169', 'country_code' => 'US', 'extra' => 'x'])]);

        $this->getJson(route('ip-info', ['ip' => '8.8.8.8']))
            ->assertOk()
            ->assertExactJson(['ip' => '8.8.8.8', 'bogon' => false, 'asn' => 'AS15169', 'country_code' => 'US']);

        Http::assertSent(fn ($request) => $request->url() === 'https://api.ipinfo.io/lite/8.8.8.8'
            && $request->hasHeader('Authorization', 'Bearer test-token'));
    }

    public function test_private_addresses_are_not_sent_out(): void
    {
        $this->getJson(route('ip-info', ['ip' => '10.0.0.5']))->assertOk()->assertJsonPath('bogon', true);

        Http::assertNothingSent();
    }

    public function test_anything_that_is_not_an_address_is_refused(): void
    {
        $this->getJson(route('ip-info', ['ip' => 'example.com']))->assertUnprocessable();
    }

    public function test_a_missing_token_is_reported(): void
    {
        config(['services.ipinfo.token' => null]);

        $this->getJson(route('ip-info', ['ip' => '8.8.8.8']))->assertStatus(503);
    }

    public function test_a_failure_of_ipinfo_is_reported(): void
    {
        Http::fake(['api.ipinfo.io/*' => Http::response([], 429)]);

        $this->getJson(route('ip-info', ['ip' => '8.8.8.8']))->assertStatus(502);
    }
}
