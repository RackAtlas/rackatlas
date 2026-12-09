<?php

namespace App\Providers;

use App\Listeners\DisableBiometricsOnLogout;
use App\Listeners\LogAuthActivity;
use App\Listeners\RemoveFcmTokensOnLogout;
use App\Models\User;
use App\Services\Ai\AiClient;
use App\Services\Ai\AnthropicCompatibleClient;
use App\Services\Ai\OpenAiCompatibleClient;
use App\Support\OAuthConsentPage;
use Carbon\CarbonImmutable;
use Illuminate\Auth\Events\Failed;
use Illuminate\Auth\Events\Login;
use Illuminate\Auth\Events\Logout;
use Illuminate\Auth\Events\PasswordReset;
use Illuminate\Cache\RateLimiting\Limit;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Date;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\Facades\RateLimiter;
use Illuminate\Support\ServiceProvider;
use Illuminate\Validation\Rules\Password;
use Laravel\Passkeys\Passkey;
use Laravel\Passport\Passport;

class AppServiceProvider extends ServiceProvider
{
    /**
     * Register any application services.
     */
    public function register(): void
    {
        // The MCP clients use the authorization code flow; the device flow is not offered (and has no pages).
        Passport::$deviceCodeGrantEnabled = false;

        $this->app->bind(AiClient::class, fn (): AiClient => match (config('ai.provider')) {
            'anthropic' => new AnthropicCompatibleClient,
            default => new OpenAiCompatibleClient,
        });
    }

    /**
     * Bootstrap any application services.
     */
    public function boot(): void
    {
        $this->configureDefaults();
        $this->configureLockoutProtection();
        $this->configureAgentRateLimiting();
        $this->configureWebRateLimiting();
        $this->configureMcp();

        Event::listen(Login::class, [LogAuthActivity::class, 'login']);
        Event::listen(Logout::class, [LogAuthActivity::class, 'logout']);
        Event::listen(Logout::class, DisableBiometricsOnLogout::class);
        Event::listen(Logout::class, RemoveFcmTokensOnLogout::class);
        Event::listen(Failed::class, [LogAuthActivity::class, 'failed']);
        Event::listen(PasswordReset::class, [LogAuthActivity::class, 'passwordReset']);

        Gate::define('access-admin', fn (User $user) => $user->is_admin);
    }

    /**
     * Configure default behaviors for production-ready applications.
     */
    protected function configureDefaults(): void
    {
        Date::use(CarbonImmutable::class);

        DB::prohibitDestructiveCommands(
            app()->isProduction(),
        );

        Password::defaults(fn (): ?Password => app()->isProduction()
            ? Password::min(12)
                ->mixedCase()
                ->letters()
                ->numbers()
                ->symbols()
                ->uncompromised()
            : null,
        );
    }

    /**
     * An agent reports once a minute (with up to two retries). The address limit leaves room for many
     * servers behind one address and runs before the token is looked up. The limits per wrong token and
     * per server (after the token was accepted) are in the AuthenticateAgent middleware.
     */
    protected function configureAgentRateLimiting(): void
    {
        RateLimiter::for('agent', fn (Request $request) => Limit::perMinute(300)->by('agent-ip|'.$request->ip()));
    }

    /**
     * A ceiling for every page and form of the website. The routes with a sensitive action (login,
     * password, keys) have stricter limits of their own. Writes are limited more than reads.
     */
    protected function configureWebRateLimiting(): void
    {
        RateLimiter::for('web', function (Request $request) {
            $user = $request->user();
            $key = $user ? 'user|'.$user->getAuthIdentifier() : 'ip|'.$request->ip();
            $write = ! $request->isMethodSafe();

            $limits = [
                Limit::perMinute($user ? ($write ? 120 : 300) : ($write ? 30 : 120))
                    ->by('web-'.($write ? 'write' : 'read').'|'.$key),
            ];

            if ($write && $request->routeIs(
                'password.confirm.store', 'profile.destroy', 'two-factor.confirm',
                'teams.invitations.store', 'ssh-keys.store', 'teams.store', 'servers.store',
            )) {
                $limits[] = Limit::perMinute(6)->by('sensitive|'.$request->route()->getName().'|'.$key);
            }

            return $limits;
        });
    }

    /**
     * The MCP server signs its clients in with OAuth (Passport). An access token lives a day and is renewed with
     * the refresh token, so a connection that is not used for 90 days ends on its own. A request limit per user
     * keeps an assistant in a loop from hammering the database and the servers (some tools use SSH).
     */
    protected function configureMcp(): void
    {
        Passport::authorizationView((new OAuthConsentPage)(...));
        Passport::tokensExpireIn(now()->addDay());
        Passport::refreshTokensExpireIn(now()->addDays(90));
        Passport::personalAccessTokensExpireIn(now()->addYear());

        RateLimiter::for('mcp', fn (Request $request) => Limit::perMinute(120)->by('mcp|'.($request->user()?->getAuthIdentifier() ?? $request->ip())));
    }

    /**
     * Removing the last passkey turns password sign-in back on, so nobody locks themselves out.
     */
    private function configureLockoutProtection(): void
    {
        Passkey::deleting(function (Passkey $passkey): void {
            $user = $passkey->user;

            if ($user instanceof User && ! $user->password_login_enabled
                && $user->passkeys()->whereKeyNot($passkey->getKey())->doesntExist()) {
                $user->forceFill(['password_login_enabled' => true])->save();
            }
        });
    }
}
