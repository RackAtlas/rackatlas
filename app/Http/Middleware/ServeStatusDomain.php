<?php

namespace App\Http\Middleware;

use App\Http\Controllers\PublicStatusPageController;
use App\Models\StatusPage;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * On the own domain of a status page there is the page and nothing else of the app.
 */
class ServeStatusDomain
{
    public function handle(Request $request, Closure $next): Response
    {
        $host = strtolower($request->getHost());

        if ($host === StatusPage::appHost()) {
            return $next($request);
        }

        $page = StatusPage::query()->where('custom_domain', $host)->whereNotNull('domain_verified_at')->first();

        if ($page === null) {
            return $next($request);
        }

        abort_unless($page->is_published && $request->isMethod('GET') && $request->path() === '/', 404);

        return app()->call([app(PublicStatusPageController::class), 'render'], ['page' => $page])->toResponse($request);
    }
}
