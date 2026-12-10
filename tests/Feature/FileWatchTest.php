<?php

namespace Tests\Feature;

use App\Enums\AlertType;
use App\Enums\TeamRole;
use App\Models\FileChange;
use App\Models\Server;
use App\Models\ServerLog;
use App\Models\Team;
use App\Models\User;
use App\Notifications\ServerAlertNotification;
use App\Services\Files\FileWatch;
use App\Services\Files\FileWatchSsh;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Support\Facades\Notification;
use Tests\TestCase;

class FileWatchTest extends TestCase
{
    use LazilyRefreshDatabase;

    private function agentServer(array $attributes = []): Server
    {
        $server = Team::factory()->create()->servers()->create([
            'name' => 'web', 'host' => '8.8.8.8', 'port' => 22, 'username' => 'root', 'auth_type' => 'agent',
            'file_watch_paths' => ['/www/wwwroot'], 'file_watch_excludes' => ['vendor', '*.log'],
            ...$attributes,
        ]);
        $server->team->owner->forceFill(['email_verified_at' => now()])->save();

        return $server;
    }

    private function report(string $files = ''): string
    {
        $report = "###CPU1\ncpu  100 0 100 800 0 0 0 0 0 0\n###CPU2\ncpu  150 0 150 900 0 0 0 0 0 0\n###LOAD\n0.1 0.1 0.1 1/1 1\n###CORES\n2\n###MEM\nMemTotal: 1000 kB\nMemAvailable: 500 kB\n###UPTIME\n10\n";

        return $files === '' ? $report : $report."###FILES\n".$files;
    }

    private function send(Server $server, string $body)
    {
        return $this->call('POST', route('agent.ingest'), [], [], [], ['HTTP_AUTHORIZATION' => 'Bearer '.$server->issueAgentToken()], $body);
    }

    private function changes(): string
    {
        return implode("\n", [
            'scan 1520 1 1 1 0 0',
            "A\t/www/wwwroot/shop/shell.php\t2048\t1765280000\t644\twww\twww\t".str_repeat('a', 64)."\t\t\t\t",
            "M\t/www/wwwroot/shop/index.php\t900\t1765280000\t600\twww\twww\t".str_repeat('b', 64)."\t800\t644\twww\twww",
            "D\t/www/wwwroot/shop/old file.txt\t\t\t\t\t\t-\t12\t644\troot\troot",
            "X\tnot a change line",
        ])."\n";
    }

    public function test_the_agent_learns_which_directories_to_watch(): void
    {
        $watched = $this->agentServer();
        $other = $this->agentServer(['file_watch_paths' => null]);

        $config = base64_decode($this->send($watched, $this->report())->assertOk()->json('files_watch'));
        $this->assertSame("P /www/wwwroot\nX vendor\nX *.log\n", $config);

        $this->send($other, $this->report())->assertOk()->assertJsonPath('files_watch', '');
    }

    public function test_the_first_scan_is_only_the_baseline(): void
    {
        Notification::fake();
        $server = $this->agentServer();

        $this->send($server, $this->report("scan 1520 0 0 0 1 0\nmissing /www/backup\n"))->assertOk();

        $server->refresh();
        $this->assertSame(1520, $server->file_watch_count);
        $this->assertNotNull($server->file_watch_scanned_at);
        $this->assertSame(['/www/backup'], $server->file_watch_missing);
        $this->assertSame(0, $server->logs()->count());
        Notification::assertNothingSent();
    }

    public function test_changed_files_are_logged_and_the_team_is_told(): void
    {
        Notification::fake();
        $server = $this->agentServer();

        $this->send($server, $this->report($this->changes()))->assertOk();

        $log = $server->logs()->sole();
        $this->assertSame(FileWatch::LOG_SOURCE, $log->source);
        $this->assertStringStartsWith('Files changed: 1 added, 1 modified, 1 deleted (/www/wwwroot/shop/shell.php', $log->message);

        $changes = $log->fileChanges()->orderBy('id')->get();
        $this->assertSame(['added', 'modified', 'deleted'], $changes->pluck('kind')->all());
        $this->assertSame(str_repeat('a', 64), $changes[0]->sha256);
        $this->assertSame(800, $changes[1]->previous_size);
        $this->assertSame('644', $changes[1]->previous_mode);
        $this->assertSame('/www/wwwroot/shop/old file.txt', $changes[2]->path);
        $this->assertNull($changes[2]->sha256);

        Notification::assertSentTo($server->team->owner, ServerAlertNotification::class, function (ServerAlertNotification $notification) {
            return $notification->type === AlertType::Files
                && ! $notification->isCritical()
                && str_contains($notification->body(), '/www/wwwroot/shop/shell.php');
        });
    }

    public function test_the_mail_lists_every_changed_path(): void
    {
        Notification::fake();
        $server = $this->agentServer();

        $this->send($server, $this->report($this->changes()))->assertOk();

        Notification::assertSentTo($server->team->owner, ServerAlertNotification::class, function (ServerAlertNotification $notification) use ($server) {
            $mail = (string) $notification->toMail($server->team->owner)->render();

            return str_contains($mail, 'Added files (1)')
                && str_contains($mail, '<code>/www/wwwroot/shop/shell.php</code>')
                && str_contains($mail, 'Modified files (1)')
                && str_contains($mail, '<code>/www/wwwroot/shop/index.php</code>')
                && str_contains($mail, 'Deleted files (1)')
                && str_contains($mail, '<code>/www/wwwroot/shop/old file.txt</code>')
                && ! str_contains($mail, 'more changes are not listed');
        });
    }

    public function test_the_mail_escapes_paths_and_counts_the_changes_it_could_not_list(): void
    {
        $notification = new ServerAlertNotification('web', AlertType::Files, 'files', [
            'added' => 250, 'modified' => 0, 'deleted' => 0, 'path' => '/www/<b>x</b>.php',
            'changes' => [['kind' => 'added', 'path' => '/www/<b>x</b>.php'], ['kind' => 'added', 'path' => '/www/a`<i>b</i>`.php']],
        ]);

        $mail = (string) $notification->toMail(User::factory()->create())->render();

        $this->assertStringContainsString('<code>/www/&lt;b&gt;x&lt;/b&gt;.php</code>', $mail);
        $this->assertStringContainsString('<code>/www/a\'&lt;i&gt;b&lt;/i&gt;\'.php</code>', $mail);
        $this->assertStringNotContainsString('<b>x</b>', $mail);
        $this->assertStringContainsString('248 more changes are not listed.', $mail);
    }

    public function test_every_scan_with_changes_sends_its_own_notification(): void
    {
        Notification::fake();
        $server = $this->agentServer();

        $this->send($server, $this->report($this->changes()))->assertOk();
        $this->send($server, $this->report("scan 1521 1 0 0 0 0\nA\t/www/wwwroot/shop/second.php\t10\t1765280000\t644\twww\twww\t".str_repeat('c', 64)."\t\t\t\t\n"))->assertOk();

        Notification::assertSentToTimes($server->team->owner, ServerAlertNotification::class, 2);
        Notification::assertSentTo($server->team->owner, ServerAlertNotification::class, fn (ServerAlertNotification $notification) => ($notification->context['changes'] ?? []) === [['kind' => 'added', 'path' => '/www/wwwroot/shop/second.php']]);
    }

    public function test_changes_during_maintenance_are_logged_without_a_notification(): void
    {
        Notification::fake();
        $server = $this->agentServer(['in_maintenance' => true]);

        $this->send($server, $this->report($this->changes()))->assertOk();

        $this->assertSame(3, $server->fileChanges()->count());
        Notification::assertNothingSent();
    }

    public function test_a_user_can_switch_off_the_notifications_about_files(): void
    {
        Notification::fake();
        $server = $this->agentServer();
        $server->team->owner->notificationPreference()->create(['notify_files' => false]);

        $this->send($server, $this->report($this->changes()))->assertOk();

        $this->assertSame(1, $server->logs()->count());
        Notification::assertNothingSent();
    }

    public function test_a_scan_of_a_server_that_stopped_watching_is_dropped(): void
    {
        $server = $this->agentServer(['file_watch_paths' => null]);

        $this->send($server, $this->report($this->changes()))->assertOk();

        $this->assertSame(0, FileChange::query()->count());
    }

    public function test_the_directories_are_saved_from_the_server_form(): void
    {
        $server = $this->agentServer();

        $this->actingAs($server->team->owner)->put(route('servers.update', $server), [
            'name' => 'web', 'auth_type' => 'agent',
            'file_watch_paths' => "/www/wwwroot/\n\n/etc/nginx/../nginx\n/www/wwwroot",
            'file_watch_excludes' => "vendor\nstorage/framework\n",
        ])->assertSessionHasNoErrors();

        $server->refresh();
        $this->assertSame(['/www/wwwroot', '/etc/nginx'], $server->file_watch_paths);
        $this->assertSame(['vendor', 'storage/framework'], $server->file_watch_excludes);

        $this->actingAs($server->team->owner)->put(route('servers.update', $server), [
            'name' => 'web', 'auth_type' => 'agent', 'file_watch_paths' => '', 'file_watch_excludes' => 'vendor',
        ])->assertSessionHasNoErrors();

        $this->assertNull($server->refresh()->file_watch_paths);
        $this->assertFalse($server->watchesFiles());
    }

    public function test_the_whole_disk_and_relative_paths_cannot_be_watched(): void
    {
        $server = $this->agentServer();

        foreach (['/', '/proc', 'www/wwwroot', '/var/../'] as $path) {
            $this->actingAs($server->team->owner)->put(route('servers.update', $server), [
                'name' => 'web', 'auth_type' => 'agent', 'file_watch_paths' => $path,
            ])->assertSessionHasErrors('file_watch_paths');
        }

        $this->actingAs($server->team->owner)->put(route('servers.update', $server), [
            'name' => 'web', 'auth_type' => 'agent', 'file_watch_paths' => '/www', 'file_watch_excludes' => '*',
        ])->assertSessionHasErrors('file_watch_excludes');
    }

    public function test_the_changed_files_of_an_entry_are_shown_to_the_team_only(): void
    {
        $server = $this->agentServer();
        $this->send($server, $this->report($this->changes()))->assertOk();
        $log = $server->logs()->sole();

        $this->actingAs($server->team->owner)->getJson(route('logs.files', $log))
            ->assertOk()
            ->assertJsonCount(3, 'changes')
            ->assertJsonPath('changes.0.kind', 'added')
            ->assertJsonPath('changes.0.path', '/www/wwwroot/shop/shell.php');

        $stranger = User::factory()->create();
        $this->actingAs($stranger)->getJson(route('logs.files', $log))->assertForbidden();

        $viewer = User::factory()->create();
        $server->team->members()->attach($viewer->id, ['role' => TeamRole::Member->value, 'permissions' => json_encode(['logs' => 'none'])]);
        $this->actingAs($viewer)->getJson(route('logs.files', $log))->assertForbidden();
    }

    public function test_changed_files_are_kept_longer_than_other_log_entries(): void
    {
        $server = $this->agentServer();
        $files = $server->logs()->create(['level' => 'error', 'source' => FileWatch::LOG_SOURCE, 'message' => 'Files changed', 'count' => 1, 'occurred_at' => now()->subDays(30)]);
        $other = $server->logs()->create(['level' => 'error', 'source' => 'kernel', 'message' => 'oops', 'count' => 1, 'occurred_at' => now()->subDays(30)]);
        $old = $server->logs()->create(['level' => 'error', 'source' => FileWatch::LOG_SOURCE, 'message' => 'Files changed', 'count' => 1, 'occurred_at' => now()->subDays(91)]);
        FileChange::factory()->create(['server_id' => $server->id, 'server_log_id' => $old->id]);

        $this->artisan('model:prune', ['--model' => [ServerLog::class]])->assertSuccessful();

        $this->assertModelExists($files);
        $this->assertModelMissing($other);
        $this->assertModelMissing($old);
        $this->assertSame(0, FileChange::query()->count());
    }

    public function test_the_ssh_scan_runs_the_function_of_the_agent(): void
    {
        $server = $this->agentServer(['auth_type' => 'password', 'password' => 'x']);
        $script = app(FileWatchSsh::class)->script($server, app(FileWatch::class)->config($server));

        $this->assertStringStartsWith('FILES_SUDO="$S"', $script);
        $this->assertStringContainsString('files_scan() {', $script);
        $this->assertStringContainsString(FileWatchSsh::END_MARKER, $script);
        $this->assertStringContainsString(base64_encode("P /www/wwwroot\nX vendor\nX *.log\n"), $script);
        $this->assertStringContainsString('/.cache/rackatlas/files-'.$server->id.'.list"', $script);
    }

    public function test_the_log_page_filters_the_changed_files_apart_from_the_errors(): void
    {
        $server = $this->agentServer();
        $files = $server->logs()->create(['level' => 'error', 'source' => FileWatch::LOG_SOURCE, 'message' => 'Files changed', 'count' => 1, 'occurred_at' => now()]);
        $error = $server->logs()->create(['level' => 'error', 'source' => 'kernel', 'message' => 'oops', 'count' => 1, 'occurred_at' => now()]);
        $owner = $server->team->owner;

        $this->actingAs($owner)->get(route('logs.index', ['level' => 'files']))
            ->assertInertia(fn ($page) => $page->has('logs.data', 1)->where('logs.data.0.id', $files->id)->where('filters.level', 'files'));

        $this->actingAs($owner)->get(route('logs.index', ['level' => 'error']))
            ->assertInertia(fn ($page) => $page->has('logs.data', 1)->where('logs.data.0.id', $error->id));

        $this->actingAs($owner)->post(route('logs.resolve-all'), ['level' => 'files'])->assertRedirect();

        $this->assertNotNull($files->refresh()->resolved_at);
        $this->assertNull($error->refresh()->resolved_at);
    }
}
