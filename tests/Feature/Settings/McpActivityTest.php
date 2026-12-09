<?php

namespace Tests\Feature\Settings;

use App\Models\McpLog;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Testing\TestResponse;
use Laravel\Passport\Passport;
use Tests\TestCase;

class McpActivityTest extends TestCase
{
    use LazilyRefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        if (! file_exists(Passport::keyPath('oauth-private.key'))) {
            Artisan::call('passport:keys');
        }
    }

    /**
     * @param  array<string, mixed>  $message
     */
    private function send(string $token, array $message): TestResponse
    {
        $this->app['auth']->forgetGuards();

        return $this->postJson('/mcp', ['jsonrpc' => '2.0', ...$message], [
            'Authorization' => 'Bearer '.$token,
            'Accept' => 'application/json, text/event-stream',
        ]);
    }

    /**
     * @param  array<string, mixed>  $arguments
     */
    private function callTool(string $token, string $tool, array $arguments = []): TestResponse
    {
        return $this->send($token, ['id' => 1, 'method' => 'tools/call', 'params' => ['name' => $tool, 'arguments' => $arguments]]);
    }

    /**
     * @return array{0: string, 1: string} The plain token and its id
     */
    private function personalToken(User $user, string $name = 'Script'): array
    {
        $page = $this->actingAs($user)->followingRedirects()
            ->post(route('mcp.tokens.store'), ['name' => $name])
            ->viewData('page');

        $id = Passport::token()->newQuery()->where('user_id', $user->id)->latest('created_at')->value('id');

        return [(string) $page['flash']['mcp_token']['token'], (string) $id];
    }

    public function test_every_call_is_written_down_with_its_tool_arguments_and_outcome(): void
    {
        $team = Team::factory()->create();
        $user = $team->owner;
        $server = $team->servers()->create(['name' => 'web', 'host' => '203.0.113.10', 'port' => 22, 'username' => 'root', 'auth_type' => 'agent']);
        [$token, $tokenId] = $this->personalToken($user);

        $this->send($token, ['id' => 1, 'method' => 'tools/list'])->assertOk();
        $this->callTool($token, 'list-servers')->assertOk();
        $this->callTool($token, 'get-server', ['server_id' => $server->id])->assertOk();
        $this->callTool($token, 'get-server', ['server_id' => 999999])->assertOk();
        $this->send($token, ['method' => 'notifications/initialized']);

        $this->app['auth']->shouldUse('web');

        $this->assertSame(4, McpLog::where('user_id', $user->id)->where('access_token_id', $tokenId)->count());

        $failed = McpLog::where('failed', true)->sole();
        $this->assertSame('get-server', $failed->tool);
        $this->assertSame(['server_id' => 999999], $failed->arguments);
        $this->assertNotNull($failed->error);

        $this->actingAs($user)->getJson(route('mcp.tokens.activity', $tokenId))
            ->assertOk()
            ->assertJsonPath('total', 4)
            ->assertJsonPath('failed', 1)
            ->assertJsonPath('tools.0.tool', 'get-server')
            ->assertJsonPath('tools.0.calls', 2)
            ->assertJsonPath('tools.0.failed', 1)
            ->assertJsonCount(3, 'tools')
            ->assertJsonCount(4, 'recent')
            ->assertJsonPath('recent.0.arguments.server_id', 999999);

        $this->actingAs($user)->get(route('mcp.edit'))
            ->assertInertia(fn ($page) => $page->where('tokens.0.calls', 4));
    }

    public function test_an_oauth_connection_shows_the_calls_of_all_its_tokens(): void
    {
        $user = Team::factory()->create()->owner;
        McpLog::factory()->count(3)->create(['user_id' => $user->id, 'client_id' => 'client-a', 'access_token_id' => 'first']);
        McpLog::factory()->create(['user_id' => $user->id, 'client_id' => 'client-a', 'access_token_id' => 'renewed', 'tool' => 'list-logs']);
        McpLog::factory()->create(['user_id' => $user->id, 'client_id' => 'client-b']);

        $this->actingAs($user)->getJson(route('mcp.connections.activity', 'client-a'))
            ->assertOk()
            ->assertJsonPath('total', 4)
            ->assertJsonPath('tools.0.tool', 'list-servers')
            ->assertJsonPath('tools.0.calls', 3);
    }

    public function test_nobody_sees_the_activity_of_someone_else(): void
    {
        $owner = Team::factory()->create()->owner;
        [, $tokenId] = $this->personalToken($owner);
        McpLog::factory()->count(2)->create(['user_id' => $owner->id, 'client_id' => 'client-a', 'access_token_id' => $tokenId]);
        $intruder = Team::factory()->create()->owner;

        $this->actingAs($intruder)->getJson(route('mcp.tokens.activity', $tokenId))->assertNotFound();
        $this->actingAs($intruder)->getJson(route('mcp.connections.activity', 'client-a'))
            ->assertOk()
            ->assertJsonPath('total', 0)
            ->assertJsonCount(0, 'recent');
    }

    public function test_old_calls_are_pruned(): void
    {
        $user = Team::factory()->create()->owner;
        McpLog::factory()->create(['user_id' => $user->id, 'created_at' => now()->subDays(McpLog::RETENTION_DAYS + 1)]);
        McpLog::factory()->create(['user_id' => $user->id]);

        $this->artisan('model:prune', ['--model' => [McpLog::class]])->assertSuccessful();

        $this->assertSame(1, McpLog::count());
    }
}
