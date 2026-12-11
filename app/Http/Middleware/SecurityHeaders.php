<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Vite;
use Symfony\Component\HttpFoundation\Response;

class SecurityHeaders
{
    /**
     * Adds the browser security headers to every response. X-Content-Type-Options, Referrer-Policy and
     * X-Frame-Options are already sent by public/.htaccess.
     */
    public function handle(Request $request, Closure $next): Response
    {
        // The inline scripts of the page carry this nonce; any other inline script is refused by the browser.
        $nonce = Vite::useCspNonce();

        $response = $next($request);

        $headers = [
            'Permissions-Policy' => 'camera=(), microphone=(), geolocation=(), payment=(), usb=(), interest-cohort=()',
            'Cross-Origin-Opener-Policy' => 'same-origin',
        ];

        if ($request->isSecure()) {
            $headers['Strict-Transport-Security'] = 'max-age=31536000; includeSubDomains';
        }

        // The Vite dev server (hot file) serves scripts and styles from another origin.
        if (! file_exists(public_path('hot'))) {
            $headers['Content-Security-Policy'] = "base-uri 'self'; object-src 'none'; frame-ancestors 'self'; form-action 'self'; script-src 'self' 'nonce-{$nonce}' https://challenges.cloudflare.com";
            $headers['Content-Security-Policy-Report-Only'] = $this->fullPolicy();
        }

        foreach ($headers as $name => $value) {
            if (! $response->headers->has($name)) {
                $response->headers->set($name, $value);
            }
        }

        return $response;
    }

    /**
     * The strict policy. It is only reported in the browser console for now; once nothing legitimate is
     * reported, send it as Content-Security-Policy.
     */
    private function fullPolicy(): string
    {
        return implode('; ', [
            "default-src 'self'",
            "script-src 'self' 'nonce-".Vite::cspNonce()."' https://challenges.cloudflare.com",
            "style-src 'self' 'unsafe-inline' https://fonts.bunny.net",
            'font-src \'self\' data: https://fonts.bunny.net',
            "img-src 'self' data: blob: https:",
            "connect-src 'self'",
            'frame-src https://challenges.cloudflare.com',
            "worker-src 'self' blob:",
            "manifest-src 'self'",
        ]);
    }
}
