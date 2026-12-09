<?php

namespace Tests\Feature\Mcp;

use App\Enums\TeamRole;
use App\Mcp\Servers\RackAtlasServer;
use App\Mcp\Tools\GetDocument;
use App\Mcp\Tools\GetServer;
use App\Mcp\Tools\ListBackups;
use App\Mcp\Tools\ListFileChanges;
use App\Mcp\Tools\ListLogs;
use App\Mcp\Tools\ListServers;
use App\Mcp\Tools\ListSshKeys;
use App\Mcp\Tools\ListTeams;
use App\Models\Backup;
use App\Models\Document;
use App\Models\FileChange;
use App\Models\Server;
use App\Models\Team;
use App\Models\User;
use App\Services\Ssh\ConnectionTester;
use App\Services\Ssh\RemoteShell;
use App\Services\Ssh\ServerMetricsCollector;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Artisan;
use Illuminate\Support\Facades\File;
use Illuminate\Support\Str;
use Laravel\Mcp\Server\Registrar;
use Laravel\Mcp\Server\Tool;
use Laravel\Passport\Passport;
use Tests\TestCase;

class McpServerTest extends TestCase
{
    use LazilyRefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        // The keys are not in the repository; a fresh checkout (CI) creates its own.
        if (! file_exists(Passport::keyPath('oauth-private.key'))) {
            Artisan::call('passport:keys');
        }
    }

    /**
     * @param  array<string, string>|null  $permissions
     */
    private function member(Team $team, ?array $permissions = null, TeamRole $role = TeamRole::Member): User
    {
        $user = User::factory()->create();
        $team->members()->attach($user->id, [
            'role' => $role->value,
            'permissions' => $permissions === null ? null : json_encode($permissions),
        ]);

        return $user;
    }

    private function server(Team $team, string $name = 'web', string $authType = 'agent'): Server
    {
        return $team->servers()->create([
            'name' => $name, 'host' => '203.0.113.10', 'port' => 22, 'username' => 'root',
            'auth_type' => $authType,
        ]);
    }

    /**
     * @return array<string, string>
     */
    private function mcpHeaders(string $token): array
    {
        return [
            'Authorization' => 'Bearer '.$token,
            'Accept' => 'application/json, text/event-stream',
        ];
    }

    /**
     * @param  array<string, mixed>  $params
     * @return array<string, mixed>
     */
    private function rpc(string $method, array $params = []): array
    {
        return ['jsonrpc' => '2.0', 'id' => 1, 'method' => $method, 'params' => $params];
    }

    public function test_the_endpoint_needs_a_token_and_points_the_client_to_oauth(): void
    {
        $response = $this->postJson('/mcp', $this->rpc('tools/list'));

        $response->assertUnauthorized();
        $this->assertStringContainsString('resource_metadata=', (string) $response->headers->get('WWW-Authenticate'));

        // A client that does not ask for JSON first still gets the 401, not the login page.
        $this->call('POST', '/mcp', [], [], [], ['HTTP_ACCEPT' => 'text/event-stream', 'CONTENT_TYPE' => 'application/json'], (string) json_encode($this->rpc('tools/list')))
            ->assertUnauthorized();

        $this->getJson('/.well-known/oauth-protected-resource/mcp')
            ->assertOk()
            ->assertJsonPath('scopes_supported', [Registrar::OAUTH_SCOPE]);

        $this->getJson('/.well-known/oauth-authorization-server')
            ->assertOk()
            ->assertJsonPath('authorization_endpoint', route('passport.authorizations.authorize'))
            ->assertJsonPath('token_endpoint', route('passport.token'))
            ->assertJsonPath('registration_endpoint', route('mcp.oauth.register'))
            ->assertJsonPath('code_challenge_methods_supported', ['S256']);
    }

    public function test_a_client_registers_signs_in_with_oauth_and_reads_the_servers(): void
    {
        $team = Team::factory()->create();
        $this->server($team, 'web-1');
        $user = $team->owner;
        $redirect = 'https://claude.ai/api/mcp/auth_callback';

        $clientId = $this->postJson('/oauth/register', ['client_name' => 'Claude', 'redirect_uris' => [$redirect]])
            ->assertCreated()
            ->json('client_id');

        $verifier = Str::random(64);
        $challenge = rtrim(strtr(base64_encode(hash('sha256', $verifier, true)), '+/', '-_'), '=');

        $consent = $this->actingAs($user)->get('/oauth/authorize?'.http_build_query([
            'client_id' => $clientId,
            'redirect_uri' => $redirect,
            'response_type' => 'code',
            'scope' => Registrar::OAUTH_SCOPE,
            'state' => 'xyz',
            'code_challenge' => $challenge,
            'code_challenge_method' => 'S256',
        ]));

        $consent->assertOk()->assertInertia(fn ($page) => $page
            ->component('auth/oauth-authorize')
            ->where('client.name', 'Claude')
            ->where('client.redirect', 'claude.ai')
            ->has('teams', 1));
        $this->assertStringContainsString("form-action 'self' https://claude.ai", (string) $consent->headers->get('Content-Security-Policy'));
        $this->assertStringContainsString("frame-ancestors 'none'", (string) $consent->headers->get('Content-Security-Policy'));

        $approved = $this->post('/oauth/authorize', ['auth_token' => $consent->viewData('page')['props']['authToken']]);
        $approved->assertRedirect();
        parse_str((string) parse_url((string) $approved->headers->get('Location'), PHP_URL_QUERY), $query);
        $this->assertSame('xyz', $query['state']);

        $tokens = $this->postJson('/oauth/token', [
            'grant_type' => 'authorization_code',
            'client_id' => $clientId,
            'redirect_uri' => $redirect,
            'code_verifier' => $verifier,
            'code' => $query['code'],
        ])->assertOk()->json();

        $this->app['auth']->forgetGuards();

        $this->postJson('/mcp', $this->rpc('tools/call', ['name' => 'list-servers', 'arguments' => []]), $this->mcpHeaders($tokens['access_token']))
            ->assertOk()
            ->assertSee('web-1');
    }

    public function test_a_declined_request_sends_the_user_back_without_a_code(): void
    {
        $team = Team::factory()->create();
        $redirect = 'https://claude.ai/api/mcp/auth_callback';
        $clientId = $this->postJson('/oauth/register', ['client_name' => 'Claude', 'redirect_uris' => [$redirect]])->json('client_id');

        $consent = $this->actingAs($team->owner)->get('/oauth/authorize?'.http_build_query([
            'client_id' => $clientId, 'redirect_uri' => $redirect, 'response_type' => 'code',
            'scope' => Registrar::OAUTH_SCOPE, 'state' => 'abc',
            'code_challenge' => str_repeat('a', 43), 'code_challenge_method' => 'S256',
        ]))->assertOk();

        $declined = $this->delete('/oauth/authorize', ['auth_token' => $consent->viewData('page')['props']['authToken']]);

        $declined->assertRedirect();
        $this->assertStringContainsString('error=access_denied', (string) $declined->headers->get('Location'));
        $this->assertStringNotContainsString('code=', (string) $declined->headers->get('Location'));
    }

    public function test_a_guest_signs_in_before_the_consent_page(): void
    {
        $redirect = 'https://claude.ai/api/mcp/auth_callback';
        $clientId = $this->postJson('/oauth/register', ['client_name' => 'Claude', 'redirect_uris' => [$redirect]])->json('client_id');

        $this->get('/oauth/authorize?'.http_build_query([
            'client_id' => $clientId, 'redirect_uri' => $redirect, 'response_type' => 'code',
            'scope' => Registrar::OAUTH_SCOPE, 'code_challenge' => str_repeat('a', 43), 'code_challenge_method' => 'S256',
        ]))->assertRedirect(route('login'));
    }

    public function test_a_token_without_the_mcp_scope_is_refused(): void
    {
        $user = Team::factory()->create()->owner;
        $this->actingAs($user)->post(route('mcp.tokens.store'), ['name' => 'Script']);
        $token = $user->createToken('Other', [])->accessToken;

        $this->app['auth']->forgetGuards();

        $this->postJson('/mcp', $this->rpc('tools/list'), $this->mcpHeaders($token))->assertForbidden();
    }

    public function test_every_tool_is_listed_and_only_reads(): void
    {
        $user = Team::factory()->create()->owner;

        RackAtlasServer::actingAs($user)->tools()
            ->assertRegistered([ListTeams::class, ListServers::class, GetServer::class, ListLogs::class, ListSshKeys::class]);

        $tools = (new ListServers)->toArray();
        $this->assertTrue($tools['annotations']['readOnlyHint']);
        $this->assertFalse($tools['annotations']['destructiveHint']);
    }

    public function test_teams_show_the_role_and_the_permissions(): void
    {
        $team = Team::factory()->create(['name' => 'Ops']);
        $member = $this->member($team, ['logs' => 'none']);

        RackAtlasServer::actingAs($member)->tool(ListTeams::class)
            ->assertOk()
            ->assertSee(['Ops', '"role":"member"', '"logs":"none"', '"servers":"view"']);
    }

    public function test_servers_of_other_teams_stay_hidden(): void
    {
        $mine = Team::factory()->create();
        $other = Team::factory()->create();
        $this->server($mine, 'my-web');
        $foreign = $this->server($other, 'their-db');

        RackAtlasServer::actingAs($mine->owner)->tool(ListServers::class)
            ->assertOk()
            ->assertSee('my-web')
            ->assertDontSee('their-db');

        RackAtlasServer::actingAs($mine->owner)->tool(GetServer::class, ['server_id' => $foreign->id])
            ->assertHasErrors(['No server with this id that you may see.']);
    }

    public function test_a_part_closed_for_a_member_is_left_out(): void
    {
        $team = Team::factory()->create();
        $server = $this->server($team);
        $server->logs()->create(['level' => 'error', 'source' => 'nginx', 'message' => 'upstream timed out', 'count' => 1, 'occurred_at' => now()]);
        Backup::factory()->create(['team_id' => $team->id, 'name' => 'Nightly dump']);

        $closed = $this->member($team, ['logs' => 'none', 'backups' => 'none']);
        $open = $this->member($team);

        RackAtlasServer::actingAs($closed)->tool(ListLogs::class)->assertOk()->assertDontSee('upstream timed out');
        RackAtlasServer::actingAs($closed)->tool(ListBackups::class)->assertOk()->assertDontSee('Nightly dump');

        RackAtlasServer::actingAs($open)->tool(ListLogs::class)->assertOk()->assertSee('upstream timed out');
        RackAtlasServer::actingAs($open)->tool(ListBackups::class)->assertOk()->assertSee('Nightly dump');
    }

    /**
     * The MCP server must never reach a server: no code of it may use the SSH layer or a remote connection.
     */
    public function test_no_mcp_code_depends_on_a_connection_to_a_server(): void
    {
        $forbidden = [
            'App\Services\Ssh\\', 'phpseclib', 'RemoteShell', 'ConnectionTester', 'ServerMetricsCollector',
            'FileManagerSsh', 'FirewallSsh', 'CronSsh', 'UpdatesSsh', 'UsersSsh', 'DockerSsh', 'ServiceSsh',
            'RedisConnector', 'MysqlMetricsCollector', 'RedisKeyBrowser',
        ];

        foreach (File::allFiles(app_path('Mcp')) as $file) {
            foreach ($forbidden as $needle) {
                $this->assertStringNotContainsString($needle, $file->getContents(), $file->getRelativePathname().' must not use '.$needle.'.');
            }
        }
    }

    public function test_calling_every_tool_opens_no_connection_to_a_server(): void
    {
        $this->mock(ServerMetricsCollector::class)->shouldNotReceive('connect', 'connectSftp', 'collect');
        $this->mock(RemoteShell::class)->shouldNotReceive('run', 'upload', 'reachable');
        $this->mock(ConnectionTester::class)->shouldNotReceive('test');

        $team = Team::factory()->create();
        $server = $this->server($team, 'web', 'password');
        $document = Document::factory()->create(['team_id' => $team->id]);
        $arguments = ['server_id' => $server->id, 'document_id' => $document->id];

        $tools = (new \ReflectionProperty(RackAtlasServer::class, 'tools'))->getDefaultValue();
        $this->assertCount(15, $tools);

        foreach ($tools as $toolClass) {
            /** @var Tool $tool */
            $tool = app($toolClass);
            $accepted = (array) $tool->toArray()['inputSchema']['properties'];

            RackAtlasServer::actingAs($team->owner)
                ->tool($toolClass, array_intersect_key($arguments, $accepted))
                ->assertOk();
        }
    }

    public function test_ssh_keys_never_reveal_the_private_key(): void
    {
        $team = Team::factory()->create();
        $team->sshKeys()->create([
            'name' => 'deploy', 'algorithm' => 'ed25519', 'fingerprint' => 'SHA256:abc',
            'public_key' => 'ssh-ed25519 AAAA deploy', 'private_key' => 'PRIVATE-KEY-MATERIAL',
        ]);

        RackAtlasServer::actingAs($team->owner)->tool(ListSshKeys::class)
            ->assertOk()
            ->assertSee('ssh-ed25519 AAAA deploy')
            ->assertDontSee('PRIVATE-KEY-MATERIAL');
    }

    public function test_a_document_of_another_team_is_not_found(): void
    {
        $document = Document::factory()->create();
        $user = Team::factory()->create()->owner;

        RackAtlasServer::actingAs($user)->tool(GetDocument::class, ['document_id' => $document->id])
            ->assertHasErrors(['No document with this id that you may see.']);

        RackAtlasServer::actingAs($document->team->owner)->tool(GetDocument::class, ['document_id' => $document->id])
            ->assertOk()
            ->assertSee($document->title);
    }

    public function test_file_changes_show_what_changed_only_to_those_who_may_see_logs(): void
    {
        $team = Team::factory()->create();
        $server = $this->server($team);
        $server->forceFill(['file_watch_paths' => ['/var/www'], 'file_watch_count' => 42])->save();
        $modified = FileChange::factory()->create([
            'server_id' => $server->id, 'kind' => 'modified', 'path' => '/var/www/index.php',
            'mode' => '777', 'previous_mode' => '644',
        ]);
        FileChange::factory()->create([
            'server_id' => $server->id, 'server_log_id' => $modified->server_log_id, 'kind' => 'added', 'path' => '/var/www/shell.php',
        ]);
        FileChange::factory()->create(['kind' => 'deleted', 'path' => '/srv/other-team.php']);

        $closed = $this->member($team, ['logs' => 'none']);

        RackAtlasServer::actingAs($team->owner)->tool(ListFileChanges::class)
            ->assertOk()
            ->assertSee(['/var/www/index.php', '"previous_mode":"644"', '/var/www/shell.php', '"log_id":'.$modified->server_log_id])
            ->assertDontSee('/srv/other-team.php');

        RackAtlasServer::actingAs($team->owner)->tool(ListFileChanges::class, ['kind' => 'added'])
            ->assertOk()
            ->assertSee('/var/www/shell.php')
            ->assertDontSee('/var/www/index.php');

        RackAtlasServer::actingAs($closed)->tool(ListFileChanges::class)
            ->assertOk()
            ->assertDontSee('/var/www/index.php');

        RackAtlasServer::actingAs($team->owner)->tool(GetServer::class, ['server_id' => $server->id])
            ->assertOk()
            ->assertSee(['"file_watch":', '/var/www', '"files":42']);
    }

    public function test_file_changes_follow_the_status_of_their_log_entry(): void
    {
        $team = Team::factory()->create();
        $server = $this->server($team);
        $open = FileChange::factory()->create(['server_id' => $server->id, 'path' => '/etc/open.conf']);
        $resolved = FileChange::factory()->create(['server_id' => $server->id, 'path' => '/etc/resolved.conf']);
        $resolved->log->update(['resolved_at' => now()]);

        RackAtlasServer::actingAs($team->owner)->tool(ListFileChanges::class, ['status' => 'open'])
            ->assertOk()
            ->assertSee('/etc/open.conf')
            ->assertDontSee('/etc/resolved.conf');

        RackAtlasServer::actingAs($team->owner)->tool(ListFileChanges::class, ['log_id' => $resolved->server_log_id])
            ->assertOk()
            ->assertSee('/etc/resolved.conf')
            ->assertDontSee('/etc/open.conf');
    }
}
