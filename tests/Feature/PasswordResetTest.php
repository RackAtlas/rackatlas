<?php

namespace Tests\Feature;

use App\Actions\Fortify\ResetUserPassword;
use App\Models\User;
use App\Models\UserDevice;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Tests\TestCase;

class PasswordResetTest extends TestCase
{
    use LazilyRefreshDatabase;

    public function test_a_reset_ends_remembered_and_biometric_logins_of_every_device(): void
    {
        $user = User::factory()->create();
        $knownDevice = UserDevice::query()->forceCreate([
            'user_id' => $user->id,
            'token_hash' => UserDevice::hashToken('known-device'),
            'session_id' => 'session-of-known-device',
            'last_active_at' => now(),
        ]);
        $secondDevice = UserDevice::query()->forceCreate([
            'user_id' => $user->id,
            'token_hash' => UserDevice::hashToken('second-device'),
            'session_id' => 'session-of-second-device',
            'biometrics_enabled' => true,
            'last_active_at' => now(),
        ]);

        $tokenBefore = $user->remember_token;

        app(ResetUserPassword::class)->reset($user, ['password' => 'new-long-password', 'password_confirmation' => 'new-long-password']);

        $this->assertNotNull($knownDevice->fresh()->revoked_at);
        $this->assertNotNull($secondDevice->fresh()->revoked_at);
        $this->assertSame(0, $user->devices()->active()->count());
        $this->assertNotSame($tokenBefore, $user->fresh()->remember_token);
    }
}
