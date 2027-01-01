<?php

namespace App\Http\Controllers;

use Illuminate\Http\Client\ConnectionException;
use Illuminate\Http\Client\RequestException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Http;

class IpInfoController extends Controller
{
    private const FIELDS = ['asn', 'as_name', 'as_domain', 'country_code', 'country', 'continent'];

    /**
     * Who an IP address belongs to, from ipinfo.io (Lite API, the free plan). Asked through the app,
     * so the token never reaches the browser.
     */
    public function __invoke(Request $request): JsonResponse
    {
        $ip = $request->validate(['ip' => ['required', 'ip']])['ip'];

        // Addresses of private and reserved networks mean nothing outside, so they are not sent out.
        if (filter_var($ip, FILTER_VALIDATE_IP, FILTER_FLAG_NO_PRIV_RANGE | FILTER_FLAG_NO_RES_RANGE) === false) {
            return response()->json(['ip' => $ip, 'bogon' => true]);
        }

        $token = config('services.ipinfo.token');

        if (blank($token)) {
            return response()->json(['message' => __('IP lookup is not set up. Add IPINFO_TOKEN to the .env file.')], 503);
        }

        try {
            $info = Cache::remember("ipinfo:{$ip}", now()->addDay(), fn () => Http::withToken($token)
                ->acceptJson()
                ->connectTimeout(3)
                ->timeout(6)
                ->get("https://api.ipinfo.io/lite/{$ip}")
                ->throw()
                ->json());
        } catch (ConnectionException|RequestException $exception) {
            report($exception);

            return response()->json(['message' => __('ipinfo.io did not answer. Try again later.')], 502);
        }

        return response()->json([
            'ip' => $ip,
            'bogon' => (bool) ($info['bogon'] ?? false),
            ...array_intersect_key((array) $info, array_flip(self::FIELDS)),
        ]);
    }
}
