<?php

namespace Tests\Feature\Settings;

use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Testing\TestResponse;
use Laravel\Mcp\Server\Registrar;
use Laravel\Passport\ClientRepository;
use Laravel\Passport\Passport;
use Tests\TestCase;

class McpTokenTest extends TestCase
{
    use LazilyRefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        if (! file_exists(Passport::keyPath('oauth-private.key'))) {
            Artisan::call('passport:keys');
        }
    }

    private function callMcp(string $token): TestResponse
    {
        $this->app['auth']->forgetGuards();

        return $this->postJson('/mcp', ['jsonrpc' => '2.0', 'id' => 1, 'method' => 'tools/list'], [
            'Authorization' => 'Bearer '.$token,
            'Accept' => 'application/json, text/event-stream',
        ]);
    }

    /**
     * An access token of an OAuth client, as if the user had allowed it on the consent page.
     */
    private function connect(User $user, string $clientName): string
    {
        $client = app(ClientRepository::class)->createAuthorizationCodeGrantClient($clientName, ['https://example.com/callback'], false);
        $token = Passport::token()->forceFill([
            'id' => bin2hex(random_bytes(20)),
            'user_id' => $user->id,
            'client_id' => $client->id,
            'name' => null,
            'scopes' => [Registrar::OAUTH_SCOPE],
            'revoked' => false,
            'expires_at' => now()->addDay(),
        ]);
        $token->save();

        return (string) $client->id;
    }

    public function test_the_page_lists_the_connections_and_the_tokens(): void
    {
        $user = Team::factory()->create()->owner;
        $this->connect($user, 'Claude');
        $this->actingAs($user)->post(route('mcp.tokens.store'), ['name' => 'Backup script']);

        $this->actingAs($user)->get(route('mcp.edit'))
            ->assertOk()
            ->assertInertia(fn ($page) => $page
                ->component('settings/mcp')
                ->where('serverUrl', route('mcp'))
                ->has('connections', 1)
                ->where('connections.0.name', 'Claude')
                ->has('tokens', 1)
                ->where('tokens.0.name', 'Backup script'));
    }

    public function test_a_personal_token_is_shown_once_and_opens_the_mcp_server(): void
    {
        $user = Team::factory()->create()->owner;

        $plain = $this->createToken($user, 'Script');

        $this->actingAs($user)->get(route('mcp.edit'))->assertInertia(fn ($page) => $page->missing('flash.mcp_token'));

        $this->callMcp($plain)->assertOk()->assertSee('list-servers');
    }

    public function test_a_revoked_token_stops_working(): void
    {
        $user = Team::factory()->create()->owner;
        $plain = $this->createToken($user, 'Script');
        $tokenId = Passport::token()->newQuery()->where('user_id', $user->id)->value('id');

        $this->actingAs($user)->delete(route('mcp.tokens.destroy', $tokenId))->assertRedirect(route('mcp.edit'));

        $this->callMcp($plain)->assertUnauthorized();
    }

    public function test_disconnecting_an_application_revokes_its_tokens(): void
    {
        $user = Team::factory()->create()->owner;
        $clientId = $this->connect($user, 'Cursor');

        $this->actingAs($user)->delete(route('mcp.connections.destroy', $clientId))->assertRedirect(route('mcp.edit'));

        $this->assertSame(0, Passport::token()->newQuery()->where('user_id', $user->id)->where('revoked', false)->count());
        $this->actingAs($user)->get(route('mcp.edit'))->assertInertia(fn ($page) => $page->has('connections', 0));
    }

    public function test_nobody_revokes_the_token_of_someone_else(): void
    {
        $owner = Team::factory()->create()->owner;
        $clientId = $this->connect($owner, 'Claude');
        $tokenId = Passport::token()->newQuery()->where('user_id', $owner->id)->value('id');
        $intruder = Team::factory()->create()->owner;

        $this->actingAs($intruder)->delete(route('mcp.tokens.destroy', $tokenId))->assertNotFound();
        $this->actingAs($intruder)->delete(route('mcp.connections.destroy', $clientId))->assertNotFound();

        $this->assertSame(1, Passport::token()->newQuery()->where('user_id', $owner->id)->where('revoked', false)->count());
    }

    public function test_signing_a_user_out_as_admin_ends_the_mcp_access_too(): void
    {
        $user = Team::factory()->create()->owner;
        $this->connect($user, 'Claude');
        $admin = User::factory()->create(['is_admin' => true]);

        $this->actingAs($admin)->post(route('admin.users.sign-out', $user));

        $this->assertSame(0, Passport::token()->newQuery()->where('user_id', $user->id)->where('revoked', false)->count());
    }

    /**
     * Create a personal token on the settings page and return the plain value it shows once.
     */
    private function createToken(User $user, string $name): string
    {
        $page = $this->actingAs($user)->followingRedirects()
            ->post(route('mcp.tokens.store'), ['name' => $name])
            ->assertOk()
            ->viewData('page');

        $this->assertSame($name, $page['flash']['mcp_token']['name'] ?? null);

        return (string) $page['flash']['mcp_token']['token'];
    }
}
