<?php

namespace App\Models;

use App\Http\Controllers\CurrentTeamController;
use Database\Factories\UserFactory;
use Illuminate\Contracts\Auth\MustVerifyEmail;
use Illuminate\Contracts\Translation\HasLocalePreference;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Attributes\Hidden;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Database\Eloquent\Relations\HasMany;
use Illuminate\Database\Eloquent\Relations\HasOne;
use Illuminate\Foundation\Auth\User as Authenticatable;
use Illuminate\Notifications\Notifiable;
use Illuminate\Support\Carbon;
use Laravel\Fortify\Contracts\PasskeyUser;
use Laravel\Fortify\PasskeyAuthenticatable;
use Laravel\Fortify\TwoFactorAuthenticatable;
use Laravel\Passport\Contracts\OAuthenticatable;
use Laravel\Passport\HasApiTokens;
use Laravel\Passport\Passport;
use Spatie\Activitylog\Models\Concerns\LogsActivity;
use Spatie\Activitylog\Support\LogOptions;

/**
 * @property int $id
 * @property string $name
 * @property string $email
 * @property string|null $locale
 * @property Carbon|null $email_verified_at
 * @property bool $is_admin
 * @property bool $is_demo The shared read-only account behind the demo button
 * @property string $password
 * @property bool $password_login_enabled
 * @property bool $two_factor_required
 * @property string|null $two_factor_secret
 * @property string|null $two_factor_recovery_codes
 * @property Carbon|null $two_factor_confirmed_at
 * @property string|null $remember_token
 * @property Carbon|null $created_at
 * @property Carbon|null $updated_at
 */
#[Fillable(['name', 'email', 'password'])]
#[Hidden(['password', 'two_factor_secret', 'two_factor_recovery_codes', 'remember_token'])]
class User extends Authenticatable implements HasLocalePreference, MustVerifyEmail, OAuthenticatable, PasskeyUser
{
    /** @use HasFactory<UserFactory> */
    use HasApiTokens, HasFactory, Notifiable, PasskeyAuthenticatable, TwoFactorAuthenticatable;

    use LogsActivity;

    /**
     * Get the attributes that should be cast.
     *
     * @return array<string, string>
     */
    protected function casts(): array
    {
        return [
            'email_verified_at' => 'datetime',
            'is_admin' => 'boolean',
            'is_demo' => 'boolean',
            'password_login_enabled' => 'boolean',
            'two_factor_required' => 'boolean',
            'password' => 'hashed',
            'two_factor_confirmed_at' => 'datetime',
        ];
    }

    public function notificationPreference(): HasOne
    {
        return $this->hasOne(NotificationPreference::class);
    }

    /** @return HasMany<UserDevice, $this> */
    public function devices(): HasMany
    {
        return $this->hasMany(UserDevice::class);
    }

    /** @return HasMany<FcmToken, $this> */
    public function fcmTokens(): HasMany
    {
        return $this->hasMany(FcmToken::class);
    }

    /** @return HasMany<PushSubscription, $this> */
    public function pushSubscriptions(): HasMany
    {
        return $this->hasMany(PushSubscription::class);
    }

    /**
     * Notifications are written in the language the user picked in the app.
     */
    public function preferredLocale(): ?string
    {
        return $this->locale;
    }

    public function teams(): BelongsToMany
    {
        return $this->belongsToMany(Team::class)
            ->withPivot('role', 'permissions')
            ->withTimestamps();
    }

    /**
     * The team the user is currently working in: the one picked in the team
     * switcher, otherwise the first one by name.
     */
    public function currentTeam(): ?Team
    {
        $teamId = session(CurrentTeamController::SESSION_KEY);

        return ($teamId ? $this->teams()->whereKey($teamId)->first() : null)
            ?? $this->teams()->orderBy('name')->first();
    }

    /**
     * Take back the MCP access of the user: the OAuth access tokens and the refresh tokens that would renew them.
     * With an id of a token or of an OAuth client only that one. Returns how many access tokens were revoked.
     */
    public function revokeMcpAccess(?string $tokenId = null, ?string $clientId = null): int
    {
        $tokenIds = Passport::token()->newQuery()
            ->where('user_id', $this->getKey())
            ->where('revoked', false)
            ->when($tokenId, fn ($query, string $id) => $query->whereKey($id))
            ->when($clientId, fn ($query, string $id) => $query->where('client_id', $id))
            ->pluck('id');

        if ($tokenIds->isEmpty()) {
            return 0;
        }

        Passport::refreshToken()->newQuery()->whereIn('access_token_id', $tokenIds)->update(['revoked' => true]);

        return Passport::token()->newQuery()->whereKey($tokenIds)->update(['revoked' => true]);
    }

    public function getActivitylogOptions(): LogOptions
    {
        return LogOptions::defaults()
            ->useLogName('user')
            ->logOnly(['name', 'email', 'is_admin', 'email_verified_at'])
            ->logOnlyDirty()
            ->dontLogEmptyChanges();
    }
}
