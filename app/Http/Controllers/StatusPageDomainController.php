<?php

namespace App\Http\Controllers;

use App\Models\StatusPage;
use App\Services\Monitoring\DnsRecords;
use Closure;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Str;
use Inertia\Inertia;

/**
 * The own domain of a status page. The team proves it owns the domain with a TXT record, and
 * points the domain here with a CNAME record.
 */
class StatusPageDomainController extends Controller
{
    public function update(Request $request, StatusPage $statusPage): RedirectResponse
    {
        $this->authorize('permit', [$statusPage->team, 'monitors.edit']);

        // People paste whole addresses.
        $request->merge(['domain' => Str::of((string) $request->input('domain'))->trim()->lower()->replaceMatches('#^https?://|[/?].*$|\.$#', '')->value() ?: null]);

        $domain = $request->validate(['domain' => [
            'nullable', 'string', 'max:253',
            'regex:/^([a-z0-9]([a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/',
            function (string $attribute, mixed $value, Closure $fail): void {
                $app = StatusPage::appHost();

                // The app itself and its subdomains cannot be taken over by a team.
                if ($value === $app || str_ends_with($value, ".{$app}")) {
                    $fail(__('Use a domain of your own.'));
                }
            },
        ]])['domain'];

        if ($domain !== $statusPage->custom_domain) {
            $statusPage->forceFill([
                'custom_domain' => $domain,
                'domain_token' => $domain === null ? null : Str::random(32),
                'domain_verified_at' => null,
            ])->save();
        }

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Domain saved.')]);

        return back();
    }

    public function verify(StatusPage $statusPage, DnsRecords $dns): RedirectResponse
    {
        $this->authorize('permit', [$statusPage->team, 'monitors.edit']);
        abort_if($statusPage->custom_domain === null, 404);

        if (! in_array($statusPage->domain_token, $dns->txt($statusPage->domainRecordName()), true)) {
            return back()->withErrors(['domain' => __('The TXT record was not found yet. A change of DNS can take up to an hour.')]);
        }

        // Whoever controls the DNS now owns the domain, an older claim on it ends.
        StatusPage::query()
            ->where('custom_domain', $statusPage->custom_domain)
            ->whereKeyNot($statusPage->id)
            ->update(['domain_verified_at' => null]);

        $statusPage->forceFill(['domain_verified_at' => now()])->save();

        $pointed = in_array(StatusPage::cnameTarget(), array_map(fn (string $target) => rtrim(strtolower($target), '.'), $dns->cname($statusPage->custom_domain)), true);

        Inertia::flash('toast', $pointed
            ? ['type' => 'success', 'message' => __('Domain verified.')]
            : ['type' => 'warning', 'message' => __('Domain verified, but the CNAME record does not point here yet.')]);

        return back();
    }
}
