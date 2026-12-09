<?php

namespace App\Support;

use App\Models\Team;
use App\Models\User;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Laravel\Passport\Client;
use Laravel\Passport\Scope;
use Symfony\Component\HttpFoundation\Response;

/**
 * The page where the user lets an AI assistant (Claude, Cursor, ...) into RackAtlas over OAuth, or refuses.
 */
class OAuthConsentPage
{
    /**
     * @param  array{client: Client, user: User, scopes: array<int, Scope>, request: Request, authToken: string}  $parameters
     */
    public function __invoke(array $parameters): Response
    {
        $client = $parameters['client'];
        $user = $parameters['user'];
        $request = $parameters['request'];
        $redirectUri = (string) $request->query('redirect_uri', $client->redirect_uris[0] ?? '');

        $teams = $user->teams()->withCount('servers')->orderBy('name')->get();

        $response = Inertia::render('auth/oauth-authorize', [
            'client' => [
                'name' => $client->name,
                'redirect' => $this->displayTarget($redirectUri),
            ],
            'user' => ['name' => $user->name, 'email' => $user->email],
            'teams' => $teams->map(fn (Team $team) => [
                'name' => $team->name,
                'role' => $team->pivot->role,
                'servers_count' => $team->servers_count,
            ])->values(),
            'authToken' => $parameters['authToken'],
            'csrfToken' => csrf_token(),
            'authorizeUrl' => route('passport.authorizations.approve'),
        ])->toResponse($request);

        // After the answer the browser is sent back to the client. Chrome checks form-action against that
        // redirect too, so the policy allows the client's address; a frame may not show the page at all.
        $response->headers->set('Content-Security-Policy', implode('; ', [
            "base-uri 'self'",
            "object-src 'none'",
            "frame-ancestors 'none'",
            trim("form-action 'self' ".$this->formActionSource($redirectUri)),
        ]));

        return $response;
    }

    /**
     * Where the user is sent after the answer, shortened to what a person can check: the host, or the scheme of an app.
     */
    private function displayTarget(string $uri): ?string
    {
        $parts = parse_url($uri);

        if ($parts === false || ! isset($parts['scheme'])) {
            return null;
        }

        return in_array($parts['scheme'], ['http', 'https'], true)
            ? ($parts['host'] ?? null)
            : $parts['scheme'].'://';
    }

    /**
     * The CSP source of the redirect URI: its origin for a website, its scheme for a desktop app (cursor:, vscode:).
     * Anything that does not look like a plain origin is left out, so nothing can be smuggled into the header.
     */
    private function formActionSource(string $uri): string
    {
        $parts = parse_url($uri);
        $scheme = strtolower((string) ($parts['scheme'] ?? ''));

        if (! preg_match('/^[a-z][a-z0-9+.-]*$/', $scheme)) {
            return '';
        }

        if (! in_array($scheme, ['http', 'https'], true)) {
            return $scheme.':';
        }

        $host = (string) ($parts['host'] ?? '');

        if (! preg_match('/^(\[[0-9a-f:.]+\]|[a-z0-9.-]+)$/i', $host)) {
            return '';
        }

        return $scheme.'://'.$host.(isset($parts['port']) ? ':'.(int) $parts['port'] : '');
    }
}
