<?php

namespace App\Http\Controllers;

use App\Models\StatusPage;
use App\Services\Monitoring\StatusPageData;
use Illuminate\Support\Arr;
use Inertia\Inertia;
use Inertia\Response;

class PublicStatusPageController extends Controller
{
    /**
     * A published status page, open to anyone who has the address.
     */
    public function __invoke(StatusPageData $data, string $slug): Response
    {
        $page = StatusPage::query()->where('slug', $slug)->where('is_published', true)->firstOrFail();
        $monitors = $page->monitors;
        $states = collect($data->monitors($monitors))->keyBy('id');

        return Inertia::render('status/show', [
            'page' => [
                ...$page->only('title', 'description', 'footer', 'website_url', 'accent', 'theme', 'history_days', 'show_uptime', 'show_response_time'),
                'logo_url' => $page->logoUrl(),
            ],
            'monitors' => $monitors->map(function ($monitor) use ($page, $states) {
                $state = $states[$monitor->id];
                [$days, $uptime] = match ($page->history_days) {
                    0 => [$state['recent'], $state['uptime_recent']],
                    30 => [array_slice($state['days'], -30), $state['uptime_30']],
                    default => [$state['days'], $state['uptime']],
                };

                return [
                    'id' => $monitor->id,
                    'name' => $monitor->pivot->label ?: $monitor->name,
                    'section' => $monitor->pivot->section,
                    'status' => $state['status'],
                    'uptime' => $page->show_uptime ? $uptime : null,
                    'response_ms' => $page->show_response_time ? $state['response_ms'] : null,
                    // The response time of single checks stays private together with the current one.
                    'days' => $page->show_response_time ? $days : array_map(fn (array $day) => Arr::except($day, 'response_ms'), $days),
                ];
            }),
        ]);
    }
}
