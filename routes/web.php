<?php

use App\Http\Controllers\Admin\ActivityController as AdminActivityController;
use App\Http\Controllers\Admin\ApiLogController as AdminApiLogController;
use App\Http\Controllers\Admin\ImpersonationController as AdminImpersonationController;
use App\Http\Controllers\Admin\TeamController as AdminTeamController;
use App\Http\Controllers\Admin\UserController as AdminUserController;
use App\Http\Controllers\ApiDocsController;
use App\Http\Controllers\AppFeedbackController;
use App\Http\Controllers\ApplicationController;
use App\Http\Controllers\BackupController;
use App\Http\Controllers\CrawlerController;
use App\Http\Controllers\CronController;
use App\Http\Controllers\CurrentTeamController;
use App\Http\Controllers\DashboardController;
use App\Http\Controllers\DatabaseController;
use App\Http\Controllers\DatabaseProcessController;
use App\Http\Controllers\DemoController;
use App\Http\Controllers\DockerController;
use App\Http\Controllers\DocumentController;
use App\Http\Controllers\FeedbackController;
use App\Http\Controllers\FileManagerController;
use App\Http\Controllers\FirewallController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\IpInfoController;
use App\Http\Controllers\MetricsController;
use App\Http\Controllers\MetricsProcessesController;
use App\Http\Controllers\MonitorController;
use App\Http\Controllers\NetworkController;
use App\Http\Controllers\NginxController;
use App\Http\Controllers\OtherTeamServersController;
use App\Http\Controllers\PrivacyController;
use App\Http\Controllers\PublicStatusPageController;
use App\Http\Controllers\RedisController;
use App\Http\Controllers\RedisKeyController;
use App\Http\Controllers\Servers\LogController;
use App\Http\Controllers\Servers\ServerAgentController;
use App\Http\Controllers\Servers\ServerCategoryController;
use App\Http\Controllers\Servers\ServerController;
use App\Http\Controllers\Servers\SshKeyController;
use App\Http\Controllers\Servers\TestConnectionController;
use App\Http\Controllers\ServerUserController;
use App\Http\Controllers\Settings\LanguageController;
use App\Http\Controllers\Settings\WidgetTokenController;
use App\Http\Controllers\StatusPageController;
use App\Http\Controllers\StatusPageDomainController;
use App\Http\Controllers\UpdateController;
use Illuminate\Routing\RedirectController;
use Illuminate\Support\Facades\Route;

Route::get('/', HomeController::class)->name('home');
Route::get('privacy', PrivacyController::class)->name('privacy');
Route::get('demo', DemoController::class)->middleware('throttle:20,1')->name('demo');
Route::get('api-docs', ApiDocsController::class)->name('api-docs');
Route::post('feedback', [FeedbackController::class, 'store'])->middleware('throttle:5,60')->name('feedback.store');

// One URL per language so every language can be indexed and linked with hreflang.
Route::get('{locale}', HomeController::class)->whereIn('locale', ['sk', 'cs', 'en'])->name('home.localized');
Route::get('{locale}/privacy', PrivacyController::class)->whereIn('locale', ['sk', 'cs', 'en'])->name('privacy.localized');
Route::get('status/{slug}', PublicStatusPageController::class)->middleware('throttle:60,1')->name('status.show');
Route::get('robots.txt', [CrawlerController::class, 'robots'])->name('robots');
Route::get('sitemap.xml', [CrawlerController::class, 'sitemap'])->name('sitemap');

// Public on purpose: visitors without an account pick the language of the home page too.
Route::put('language', [LanguageController::class, 'update'])->name('language.update');

Route::prefix('app')->middleware(['auth', 'verified'])->group(function () {
    Route::get('/', [DashboardController::class, 'show'])->name('dashboard');
    Route::put('dashboard/settings', [DashboardController::class, 'update'])->name('dashboard.settings.update');
    Route::delete('dashboard/settings', [DashboardController::class, 'reset'])->name('dashboard.settings.reset');
    Route::post('dashboard/settings/copy', [DashboardController::class, 'copy'])->name('dashboard.settings.copy');
    Route::put('current-team', [CurrentTeamController::class, 'update'])->name('current-team.update');
    Route::get('other-team-servers', OtherTeamServersController::class)->name('other-team-servers');
    Route::post('feedback', AppFeedbackController::class)->middleware('throttle:5,60')->name('app.feedback.store');
    Route::post('widget-token', WidgetTokenController::class)->middleware(['throttle:12,60', 'not.impersonating'])->name('widget-token.store');

    Route::get('settings/servers', [ServerController::class, 'index'])->middleware('permission:servers.view')->name('servers.index');
    // GET only: Route::redirect() answers every method, and a cached route table then lets it swallow POST /servers.
    Route::match(['GET', 'HEAD'], 'servers', RedirectController::class)
        ->defaults('destination', '/app/settings/servers')
        ->defaults('status', 302);
    Route::get('servers/create', [ServerController::class, 'create'])->name('servers.create');
    Route::post('servers', [ServerController::class, 'store'])->name('servers.store');
    Route::post('servers/test-connection', TestConnectionController::class)
        ->middleware('throttle:20,1')
        ->name('servers.test-connection');
    Route::get('servers/{server}/agent', [ServerAgentController::class, 'show'])->name('servers.agent.show');
    Route::post('servers/{server}/agent/token', [ServerAgentController::class, 'rotate'])
        ->middleware('throttle:10,1')
        ->name('servers.agent.rotate');
    Route::get('servers/{server}', [ServerController::class, 'show'])->name('servers.show')->whereNumber('server');
    Route::get('servers/{server}/edit', [ServerController::class, 'edit'])->name('servers.edit');
    Route::put('servers/{server}', [ServerController::class, 'update'])->name('servers.update');
    Route::delete('servers/{server}/host-key', [ServerController::class, 'forgetHostKey'])->name('servers.host-key.destroy');
    Route::delete('servers/{server}', [ServerController::class, 'destroy'])->name('servers.destroy');

    Route::get('databases', [DatabaseController::class, 'index'])->middleware('permission:databases.view')->name('databases.index');
    Route::get('databases/{server}', [DatabaseController::class, 'show'])->name('databases.show')->whereNumber('server');
    Route::get('databases/{server}/processes', [DatabaseProcessController::class, 'index'])
        ->middleware('throttle:60,1')
        ->name('databases.processes.index')
        ->whereNumber('server');
    Route::post('databases/{server}/processes/{process}/kill', [DatabaseProcessController::class, 'kill'])
        ->middleware('throttle:30,1')
        ->name('databases.processes.kill')
        ->whereNumber(['server', 'process']);

    Route::get('redis', [RedisController::class, 'index'])->middleware('permission:redis.view')->name('redis.index');
    Route::prefix('redis/{server}')->whereNumber('server')->name('redis.')->group(function () {
        Route::get('/', [RedisKeyController::class, 'page'])->name('show');
        Route::get('keys', [RedisKeyController::class, 'index'])->middleware('throttle:120,1')->name('keys.index');
        Route::post('keys/delete', [RedisKeyController::class, 'destroyMany'])->middleware('throttle:30,1')->name('keys.destroy');
        Route::get('key', [RedisKeyController::class, 'show'])->middleware('throttle:300,1')->name('key.show');
        Route::post('key/rename', [RedisKeyController::class, 'rename'])->middleware('throttle:60,1')->name('key.rename');
        Route::put('key/ttl', [RedisKeyController::class, 'expire'])->middleware('throttle:60,1')->name('key.ttl');
        Route::post('key', [RedisKeyController::class, 'store'])->middleware('throttle:60,1')->name('key.store');
        Route::put('key', [RedisKeyController::class, 'update'])->middleware('throttle:60,1')->name('key.update');
        Route::delete('key', [RedisKeyController::class, 'destroy'])->middleware('throttle:60,1')->name('key.destroy');
    });

    Route::get('applications', [ApplicationController::class, 'index'])->middleware('permission:applications.view')->name('applications.index');
    Route::post('applications/{service}/status', [ApplicationController::class, 'status'])
        ->whereNumber('service')
        ->middleware('throttle:60,1')
        ->name('applications.status');
    Route::post('applications/{service}/journal', [ApplicationController::class, 'journal'])
        ->whereNumber('service')
        ->middleware('throttle:60,1')
        ->name('applications.journal');
    Route::post('applications/{service}/{action}', [ApplicationController::class, 'act'])
        ->whereNumber('service')
        ->whereIn('action', ['start', 'stop', 'restart'])
        ->middleware('throttle:30,1')
        ->name('applications.act');

    Route::get('docker', [DockerController::class, 'index'])->middleware('permission:docker.view')->name('docker.index');
    Route::post('docker/containers/{container}/logs', [DockerController::class, 'logs'])
        ->whereNumber('container')
        ->middleware('throttle:60,1')
        ->name('docker.containers.logs');
    Route::post('docker/containers/{container}/{action}', [DockerController::class, 'act'])
        ->whereNumber('container')
        ->whereIn('action', ['start', 'stop', 'restart'])
        ->middleware('throttle:30,1')
        ->name('docker.containers.act');

    Route::get('firewall', [FirewallController::class, 'index'])->middleware('permission:firewall.view')->name('firewall.index');
    Route::prefix('firewall/{server}')->whereNumber('server')->name('firewall.')->group(function () {
        Route::post('/', [FirewallController::class, 'show'])->middleware('throttle:60,1')->name('show');
        Route::middleware('throttle:30,1')->group(function () {
            Route::post('rules', [FirewallController::class, 'storeRule'])->name('rules.store');
            Route::delete('rules', [FirewallController::class, 'destroyRule'])->name('rules.destroy');
            Route::put('enabled', [FirewallController::class, 'toggle'])->name('toggle');
            Route::put('defaults', [FirewallController::class, 'defaults'])->name('defaults');
            Route::put('logging', [FirewallController::class, 'logging'])->name('logging');
            Route::post('reload', [FirewallController::class, 'reload'])->name('reload');
            Route::post('confirm', [FirewallController::class, 'confirm'])->name('confirm');
            Route::post('rollback', [FirewallController::class, 'rollback'])->name('rollback');
            Route::post('fail2ban', [FirewallController::class, 'fail2ban'])->name('fail2ban');
        });
    });

    Route::get('files', [FileManagerController::class, 'index'])->middleware('permission:files.view')->name('files.index');
    Route::prefix('files/{server}')->whereNumber('server')->name('files.')->group(function () {
        Route::middleware('throttle:120,1')->group(function () {
            Route::post('list', [FileManagerController::class, 'list'])->name('list');
            Route::post('read', [FileManagerController::class, 'read'])->name('read');
            Route::post('size', [FileManagerController::class, 'size'])->name('size');
        });
        Route::middleware('throttle:30,1')->group(function () {
            Route::post('search', [FileManagerController::class, 'search'])->name('search');
            Route::post('validate', [FileManagerController::class, 'validateConfig'])->name('validate');
            Route::post('download', [FileManagerController::class, 'download'])->name('download');
        });
        Route::middleware('throttle:60,1')->group(function () {
            Route::put('save', [FileManagerController::class, 'save'])->name('save');
            Route::post('create', [FileManagerController::class, 'create'])->name('create');
            Route::post('move', [FileManagerController::class, 'move'])->name('move');
            Route::delete('/', [FileManagerController::class, 'destroy'])->name('destroy');
            Route::put('permissions', [FileManagerController::class, 'permissions'])->name('permissions');
            Route::post('compress', [FileManagerController::class, 'compress'])->name('compress');
            Route::post('extract', [FileManagerController::class, 'extract'])->name('extract');
            Route::post('upload', [FileManagerController::class, 'upload'])->name('upload');
        });
    });

    Route::get('cron', [CronController::class, 'index'])->middleware('permission:cron.view')->name('cron.index');
    Route::post('cron/preview', [CronController::class, 'preview'])->middleware(['throttle:120,1', 'permission:cron.view'])->name('cron.preview');
    Route::prefix('cron/{server}')->whereNumber('server')->name('cron.')->group(function () {
        Route::post('/', [CronController::class, 'show'])->middleware('throttle:60,1')->name('show');
        Route::post('journal', [CronController::class, 'journal'])->middleware('throttle:60,1')->name('journal');
        Route::middleware('throttle:30,1')->group(function () {
            Route::post('jobs', [CronController::class, 'store'])->name('jobs.store');
            Route::put('jobs', [CronController::class, 'update'])->name('jobs.update');
            Route::put('jobs/enabled', [CronController::class, 'toggle'])->name('jobs.toggle');
            Route::delete('jobs', [CronController::class, 'destroy'])->name('jobs.destroy');
            Route::post('jobs/run', [CronController::class, 'run'])->name('jobs.run');
            Route::post('timers/{action}', [CronController::class, 'timer'])->whereIn('action', ['run', 'start', 'stop', 'enable', 'disable'])->name('timers.act');
        });
    });

    Route::get('updates', [UpdateController::class, 'index'])->middleware('permission:updates.view')->name('updates.index');
    Route::prefix('updates/{server}')->whereNumber('server')->name('updates.')->group(function () {
        Route::post('/', [UpdateController::class, 'show'])->middleware('throttle:60,1')->name('show');
        Route::post('job', [UpdateController::class, 'job'])->middleware('throttle:120,1')->name('job');
        Route::middleware('throttle:20,1')->group(function () {
            Route::post('start', [UpdateController::class, 'start'])->name('start');
            Route::put('hold', [UpdateController::class, 'hold'])->name('hold');
            Route::post('reboot', [UpdateController::class, 'reboot'])->name('reboot');
        });
    });

    Route::get('server-users', [ServerUserController::class, 'index'])->middleware('permission:server_users.view')->name('server-users.index');
    Route::prefix('server-users/{server}')->whereNumber('server')->name('server-users.')->group(function () {
        Route::post('/', [ServerUserController::class, 'show'])->middleware('throttle:60,1')->name('show');
        Route::middleware('throttle:30,1')->group(function () {
            Route::post('users', [ServerUserController::class, 'store'])->name('store');
            Route::put('users/{user}', [ServerUserController::class, 'update'])->name('update');
            Route::delete('users/{user}', [ServerUserController::class, 'destroy'])->name('destroy');
            Route::put('users/{user}/enabled', [ServerUserController::class, 'enabled'])->name('enabled');
            Route::put('users/{user}/password', [ServerUserController::class, 'password'])->name('password');
            Route::post('users/{user}/keys', [ServerUserController::class, 'storeKey'])->name('keys.store');
            Route::delete('users/{user}/keys', [ServerUserController::class, 'destroyKey'])->name('keys.destroy');
            Route::post('groups', [ServerUserController::class, 'storeGroup'])->name('groups.store');
            Route::delete('groups/{group}', [ServerUserController::class, 'destroyGroup'])->name('groups.destroy');
            Route::post('sessions/end', [ServerUserController::class, 'endSession'])->name('sessions.end');
            Route::put('sshd', [ServerUserController::class, 'sshd'])->name('sshd');
        });
    });

    Route::get('metrics', [MetricsController::class, 'index'])->middleware('permission:metrics.view')->name('metrics.index');
    Route::get('metrics/processes', MetricsProcessesController::class)
        ->middleware(['throttle:60,1', 'permission:metrics.view'])
        ->name('metrics.processes');

    Route::get('network', [NetworkController::class, 'index'])->middleware('permission:metrics.view')->name('network.index');

    Route::get('ip-info', IpInfoController::class)
        ->middleware(['throttle:60,1', 'permission:metrics.view'])
        ->name('ip-info');

    Route::get('nginx', [NginxController::class, 'index'])->middleware('permission:metrics.view')->name('nginx.index');
    Route::put('nginx/{server}', [NginxController::class, 'update'])->middleware('throttle:30,1')->name('nginx.update')->whereNumber('server');

    Route::get('logs', [LogController::class, 'index'])->middleware('permission:logs.view')->name('logs.index');
    Route::post('logs/resolve-all', [LogController::class, 'resolveAll'])->name('logs.resolve-all');
    Route::post('logs/{log}/resolve', [LogController::class, 'resolve'])->name('logs.resolve');
    Route::get('logs/{log}/files', [LogController::class, 'files'])->middleware('throttle:60,1')->name('logs.files');
    Route::post('logs/{log}/analyze', [LogController::class, 'analyze'])->middleware('throttle:20,1')->name('logs.analyze');
    Route::delete('logs/{log}/resolve', [LogController::class, 'reopen'])->name('logs.reopen');

    Route::get('ssh-keys', [SshKeyController::class, 'index'])->middleware('permission:ssh_keys.view')->name('ssh-keys.index');
    Route::post('ssh-keys', [SshKeyController::class, 'store'])->name('ssh-keys.store');
    Route::post('ssh-keys/{sshKey}/reveal', [SshKeyController::class, 'reveal'])
        ->middleware('throttle:5,1')
        ->name('ssh-keys.reveal');
    Route::delete('ssh-keys/{sshKey}', [SshKeyController::class, 'destroy'])->name('ssh-keys.destroy');

    Route::get('backups', [BackupController::class, 'index'])->middleware('permission:backups.view')->name('backups.index');
    Route::post('backups', [BackupController::class, 'store'])->name('backups.store');
    Route::put('backups/{backup}', [BackupController::class, 'update'])->name('backups.update');
    Route::post('backups/{backup}/regenerate', [BackupController::class, 'regenerate'])
        ->middleware('throttle:10,1')
        ->name('backups.regenerate');
    Route::delete('backups/{backup}', [BackupController::class, 'destroy'])->name('backups.destroy');

    Route::get('monitors', [MonitorController::class, 'index'])->middleware('permission:monitors.view')->name('monitors.index');
    Route::post('monitors', [MonitorController::class, 'store'])->middleware('throttle:30,1')->name('monitors.store');
    Route::put('monitors/{monitor}', [MonitorController::class, 'update'])->middleware('throttle:30,1')->name('monitors.update');
    Route::post('monitors/{monitor}/toggle', [MonitorController::class, 'toggle'])->name('monitors.toggle');
    Route::post('monitors/{monitor}/check', [MonitorController::class, 'check'])->middleware('throttle:20,1')->name('monitors.check');
    Route::delete('monitors/{monitor}', [MonitorController::class, 'destroy'])->name('monitors.destroy');

    Route::get('status-pages', [StatusPageController::class, 'index'])->middleware('permission:monitors.view')->name('status-pages.index');
    Route::post('status-pages', [StatusPageController::class, 'store'])->middleware('throttle:20,1')->name('status-pages.store');
    Route::get('status-pages/{statusPage}/edit', [StatusPageController::class, 'edit'])->name('status-pages.edit');
    Route::put('status-pages/{statusPage}', [StatusPageController::class, 'update'])->middleware('throttle:30,1')->name('status-pages.update');
    Route::put('status-pages/{statusPage}/domain', [StatusPageDomainController::class, 'update'])->middleware('throttle:20,1')->name('status-pages.domain.update');
    Route::post('status-pages/{statusPage}/domain/verify', [StatusPageDomainController::class, 'verify'])->middleware('throttle:10,1')->name('status-pages.domain.verify');
    Route::delete('status-pages/{statusPage}', [StatusPageController::class, 'destroy'])->name('status-pages.destroy');

    Route::get('documents', [DocumentController::class, 'index'])->middleware('permission:docs.view')->name('documents.index');
    Route::get('documents/create', [DocumentController::class, 'create'])->middleware('permission:docs.edit')->name('documents.create');
    Route::post('documents', [DocumentController::class, 'store'])->name('documents.store');
    Route::get('documents/{document}', [DocumentController::class, 'show'])->name('documents.show')->whereNumber('document');
    Route::get('documents/{document}/edit', [DocumentController::class, 'edit'])->name('documents.edit')->whereNumber('document');
    Route::put('documents/{document}', [DocumentController::class, 'update'])->name('documents.update')->whereNumber('document');
    Route::post('documents/{document}/review', [DocumentController::class, 'review'])->name('documents.review')->whereNumber('document');
    Route::delete('documents/{document}', [DocumentController::class, 'destroy'])->name('documents.destroy')->whereNumber('document');

    Route::post('server-categories', [ServerCategoryController::class, 'store'])->name('server-categories.store');
    Route::patch('server-categories/{serverCategory}', [ServerCategoryController::class, 'update'])->name('server-categories.update');
    Route::delete('server-categories/{serverCategory}', [ServerCategoryController::class, 'destroy'])->name('server-categories.destroy');
});

Route::post('app/impersonation/leave', [AdminImpersonationController::class, 'leave'])->middleware('auth')->name('impersonation.leave');

Route::prefix('app/admin')->name('admin.')->middleware(['auth', 'verified', 'can:access-admin'])->group(function () {
    Route::redirect('/', '/app/admin/users')->name('index');

    Route::get('activity', [AdminActivityController::class, 'index'])->name('activity.index');
    Route::get('api-logs', [AdminApiLogController::class, 'index'])->name('api-logs.index');

    Route::get('users', [AdminUserController::class, 'index'])->name('users.index');
    Route::get('users/create', [AdminUserController::class, 'create'])->name('users.create');
    Route::post('users', [AdminUserController::class, 'store'])->name('users.store');
    Route::get('users/{user}', [AdminUserController::class, 'edit'])->name('users.edit');
    Route::put('users/{user}', [AdminUserController::class, 'update'])->name('users.update');
    Route::post('users/{user}/impersonate', [AdminImpersonationController::class, 'start'])->name('users.impersonate');
    Route::post('users/{user}/sign-out', [AdminUserController::class, 'signOut'])->name('users.sign-out');
    Route::delete('users/{user}/two-factor', [AdminUserController::class, 'resetTwoFactor'])->name('users.two-factor.destroy');
    Route::delete('users/{user}', [AdminUserController::class, 'destroy'])->name('users.destroy');

    Route::get('teams', [AdminTeamController::class, 'index'])->name('teams.index');
    Route::post('teams', [AdminTeamController::class, 'store'])->name('teams.store');
    Route::get('teams/{team}', [AdminTeamController::class, 'show'])->name('teams.show');
    Route::put('teams/{team}', [AdminTeamController::class, 'update'])->name('teams.update');
    Route::put('teams/{team}/owner', [AdminTeamController::class, 'transferOwnership'])->name('teams.owner.update');
    Route::post('teams/{team}/members', [AdminTeamController::class, 'addMember'])->name('teams.members.store');
    Route::put('teams/{team}/members/{member}', [AdminTeamController::class, 'updateMember'])->name('teams.members.update');
    Route::delete('teams/{team}/members/{member}', [AdminTeamController::class, 'removeMember'])->name('teams.members.destroy');
    Route::delete('teams/{team}', [AdminTeamController::class, 'destroy'])->name('teams.destroy');
});

require __DIR__.'/settings.php';
