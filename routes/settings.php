<?php

use App\Http\Controllers\Settings\AcceptTeamInvitationController;
use App\Http\Controllers\Settings\ApiTokenController;
use App\Http\Controllers\Settings\DeviceController;
use App\Http\Controllers\Settings\FcmTokenController;
use App\Http\Controllers\Settings\McpController;
use App\Http\Controllers\Settings\NotificationController;
use App\Http\Controllers\Settings\NotificationDiagnosticsController;
use App\Http\Controllers\Settings\ProfileController;
use App\Http\Controllers\Settings\PushSubscriptionController;
use App\Http\Controllers\Settings\SecurityController;
use App\Http\Controllers\Settings\TeamController;
use App\Http\Controllers\Settings\TeamInvitationController;
use App\Http\Controllers\Settings\TeamMemberController;
use App\Http\Controllers\Settings\TwoFactorRequiredController;
use Illuminate\Auth\Middleware\RequirePassword;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth'])->group(function () {
    Route::redirect('app/settings', '/app/settings/profile');

    Route::get('app/settings/profile', [ProfileController::class, 'edit'])->name('profile.edit');
    Route::patch('app/settings/profile', [ProfileController::class, 'update'])->name('profile.update');

    Route::redirect('app/settings/language', '/app/settings/profile')->name('language.edit');
});

Route::middleware(['auth', 'verified'])->group(function () {
    Route::delete('app/settings/profile', [ProfileController::class, 'destroy'])->middleware('not.impersonating')->name('profile.destroy');

    Route::get('app/two-factor-required', [TwoFactorRequiredController::class, 'show'])->name('two-factor.required');

    Route::get('app/settings/security', [SecurityController::class, 'edit'])
        ->middleware(RequirePassword::class)
        ->name('security.edit');

    Route::put('app/settings/password', [SecurityController::class, 'update'])
        ->middleware(['throttle:6,1', 'not.impersonating'])
        ->name('user-password.update');

    Route::put('app/settings/password-login', [SecurityController::class, 'updatePasswordLogin'])
        ->middleware([RequirePassword::class, 'throttle:6,1', 'not.impersonating'])
        ->name('password-login.update');

    Route::redirect('app/settings/appearance', '/app/settings/profile')->name('appearance.edit');

    Route::get('app/settings/devices', [DeviceController::class, 'index'])->name('devices.index');
    Route::post('app/settings/devices/sign-out-others', [DeviceController::class, 'destroyOthers'])
        ->middleware(['throttle:10,1', 'not.impersonating'])
        ->name('devices.destroy-others');
    Route::put('app/settings/devices/current/biometrics', [DeviceController::class, 'updateBiometrics'])->name('devices.biometrics.update');
    Route::patch('app/settings/devices/{device}', [DeviceController::class, 'update'])->name('devices.update');
    Route::delete('app/settings/devices/{device}', [DeviceController::class, 'destroy'])->middleware('not.impersonating')->name('devices.destroy');

    Route::get('app/settings/mcp', [McpController::class, 'index'])->name('mcp.edit');
    Route::post('app/settings/mcp/tokens', [McpController::class, 'store'])
        ->middleware(['throttle:10,1', 'not.impersonating'])
        ->name('mcp.tokens.store');
    Route::get('app/settings/mcp/tokens/{token}/activity', [McpController::class, 'tokenActivity'])->name('mcp.tokens.activity');
    Route::delete('app/settings/mcp/tokens/{token}', [McpController::class, 'destroyToken'])->middleware('not.impersonating')->name('mcp.tokens.destroy');
    Route::get('app/settings/mcp/connections/{client}/activity', [McpController::class, 'connectionActivity'])->name('mcp.connections.activity');
    Route::delete('app/settings/mcp/connections/{client}', [McpController::class, 'destroyConnection'])->middleware('not.impersonating')->name('mcp.connections.destroy');

    Route::get('app/settings/notifications', [NotificationController::class, 'edit'])->name('notifications.edit');
    Route::put('app/settings/notifications', [NotificationController::class, 'update'])->name('notifications.update');
    Route::post('app/settings/notifications/test', [NotificationController::class, 'test'])
        ->middleware('throttle:6,1')
        ->name('notifications.test');
    Route::get('app/settings/notifications/diagnostics', [NotificationDiagnosticsController::class, 'show'])
        ->middleware('can:access-admin')
        ->name('notification-diagnostics.show');
    Route::post('app/settings/notifications/diagnostics/connectivity', [NotificationDiagnosticsController::class, 'connectivity'])
        ->middleware(['can:access-admin', 'throttle:10,1'])
        ->name('notification-diagnostics.connectivity');
    Route::post('app/settings/notifications/diagnostics/push', [NotificationDiagnosticsController::class, 'push'])
        ->middleware(['can:access-admin', 'throttle:10,1'])
        ->name('notification-diagnostics.push');
    Route::post('app/settings/notifications/push', [PushSubscriptionController::class, 'store'])
        ->middleware(['throttle:20,1', 'not.impersonating'])
        ->name('push-subscriptions.store');
    Route::post('app/settings/notifications/fcm', [FcmTokenController::class, 'store'])
        ->middleware(['throttle:20,1', 'not.impersonating'])
        ->name('fcm-tokens.store');
    Route::delete('app/settings/notifications/push/{subscription}', [PushSubscriptionController::class, 'destroy'])
        ->name('push-subscriptions.destroy');

    Route::get('app/settings/teams', [TeamController::class, 'index'])->name('teams.index');
    Route::post('app/settings/teams', [TeamController::class, 'store'])->name('teams.store');

    Route::prefix('app/settings/teams/{team}')->scopeBindings()->group(function () {
        Route::get('/', [TeamController::class, 'show'])->name('teams.show');
        Route::patch('/', [TeamController::class, 'update'])->name('teams.update');
        Route::delete('/', [TeamController::class, 'destroy'])->name('teams.destroy');

        Route::patch('members/{member}', [TeamMemberController::class, 'update'])->name('teams.members.update');
        Route::delete('members/{member}', [TeamMemberController::class, 'destroy'])->name('teams.members.destroy');

        Route::post('api-tokens', [ApiTokenController::class, 'store'])
            ->middleware('throttle:10,1')
            ->name('teams.api-tokens.store');
        Route::delete('api-tokens/{apiToken}', [ApiTokenController::class, 'destroy'])->name('teams.api-tokens.destroy');

        Route::post('invitations', [TeamInvitationController::class, 'store'])->name('teams.invitations.store');
        Route::post('invitations/{invitation}/resend', [TeamInvitationController::class, 'resend'])
            ->middleware('throttle:6,1')
            ->name('teams.invitations.resend');
        Route::delete('invitations/{invitation}', [TeamInvitationController::class, 'destroy'])->name('teams.invitations.destroy');
    });

    Route::get('app/invitations/{token}', [AcceptTeamInvitationController::class, 'show'])->name('team-invitations.show');
    Route::post('app/invitations/{token}', [AcceptTeamInvitationController::class, 'accept'])->name('team-invitations.accept');
});

Route::get('.well-known/passkey-endpoints', function () {
    return response()->json([
        'enroll' => route('security.edit'),
        'manage' => route('security.edit'),
    ]);
})->name('well-known.passkeys');

Route::get('.well-known/assetlinks.json', function () {
    $fingerprints = array_values(array_filter(array_map('trim', explode(',', (string) config('services.android_app.sha256_fingerprints')))));

    return response()->json([[
        'relation' => ['delegate_permission/common.handle_all_urls'],
        'target' => [
            'namespace' => 'android_app',
            'package_name' => config('services.android_app.package'),
            'sha256_cert_fingerprints' => $fingerprints,
        ],
    ]]);
})->name('well-known.assetlinks');
