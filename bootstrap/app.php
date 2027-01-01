<?php

use App\Http\Middleware\BlockDemoChanges;
use App\Http\Middleware\BlockWhileImpersonating;
use App\Http\Middleware\EnsureApiScope;
use App\Http\Middleware\EnsureTeamPermission;
use App\Http\Middleware\HandleAppearance;
use App\Http\Middleware\HandleInertiaRequests;
use App\Http\Middleware\NoIndexPrivatePages;
use App\Http\Middleware\RememberMobileLogin;
use App\Http\Middleware\RequireTwoFactor;
use App\Http\Middleware\SecurityHeaders;
use App\Http\Middleware\ServeStatusDomain;
use App\Http\Middleware\SetLocale;
use App\Http\Middleware\SignInBiometricDevice;
use App\Http\Middleware\TrackDevice;
use App\Http\Middleware\TrustCloudflareProxies;
use App\Http\Middleware\VerifyTurnstile;
use Illuminate\Contracts\Auth\Middleware\AuthenticatesRequests;
use Illuminate\Foundation\Application;
use Illuminate\Foundation\Configuration\Exceptions;
use Illuminate\Foundation\Configuration\Middleware;
use Illuminate\Http\Middleware\AddLinkHeadersForPreloadedAssets;
use Illuminate\Http\Middleware\TrustProxies;
use Illuminate\Http\Request;

return Application::configure(basePath: dirname(__DIR__))
    ->withRouting(
        web: __DIR__.'/../routes/web.php',
        api: __DIR__.'/../routes/api.php',
        commands: __DIR__.'/../routes/console.php',
        health: '/up',
    )
    ->withMiddleware(function (Middleware $middleware): void {
        // The site is behind Cloudflare: only its addresses are trusted proxies (list kept up to date nightly).
        $middleware->replace(TrustProxies::class, TrustCloudflareProxies::class);

        $middleware->alias([
            'api.scope' => EnsureApiScope::class,
            'permission' => EnsureTeamPermission::class,
            'not.impersonating' => BlockWhileImpersonating::class,
        ]);

        $middleware->append(SecurityHeaders::class);

        $middleware->encryptCookies(except: ['appearance', 'sidebar_state']);

        // A file saved from the file manager keeps its exact bytes: leading spaces and the final newline matter.
        $middleware->trimStrings(except: [fn (Request $request) => $request->is('app/files/*/save', 'app/redis/*/key', 'app/redis/*/key/*', 'app/redis/*/keys/delete')]);

        // The same for a value saved to Redis: an empty string is a value, not a missing one.
        $middleware->convertEmptyStringsToNull(except: [fn (Request $request) => $request->is('app/redis/*/key', 'app/redis/*/key/*', 'app/redis/*/keys/delete')]);

        // The biometric device must be signed in before the auth middleware looks for a user.
        $middleware->prependToPriorityList(before: AuthenticatesRequests::class, prepend: SignInBiometricDevice::class);

        $middleware->web(append: [
            'throttle:web',
            SignInBiometricDevice::class,
            'auth.session',
            HandleAppearance::class,
            SetLocale::class,
            TrackDevice::class,
            RequireTwoFactor::class,
            BlockDemoChanges::class,
            RememberMobileLogin::class,
            NoIndexPrivatePages::class,
            VerifyTurnstile::class,
            HandleInertiaRequests::class,
            ServeStatusDomain::class,
            AddLinkHeadersForPreloadedAssets::class,
        ]);
    })
    ->withExceptions(function (Exceptions $exceptions): void {
        $exceptions->shouldRenderJsonWhen(
            // The MCP endpoint answers machines only: a missing token is a 401 that points to OAuth, never the login page.
            fn (Request $request) => $request->is('api/*', 'mcp', 'oauth/token', 'oauth/register') || $request->expectsJson(),
        );
    })->create();
