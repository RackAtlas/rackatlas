<?php

namespace App\Http\Controllers;

use App\Models\StatusPage;
use App\Services\Monitoring\StatusPageData;
use Inertia\Inertia;
use Inertia\Response;

class PublicStatusPageController extends Controller
{
    /**
     * A published status page, open to anyone who has the address.
     */
    public function __invoke(StatusPageData $data, string $slug): Response
    {
        return $this->render($data, StatusPage::query()->where('slug', $slug)->where('is_published', true)->firstOrFail());
    }

    public function render(StatusPageData $data, StatusPage $page): Response
    {
        $monitors = $page->monitors;
        $states = collect($data->monitors($monitors))->keyBy('id');

        return Inertia::render('status/show', [
            'page' => [
                ...$page->only('title', 'description', 'footer', 'website_url', 'accent', 'theme', 'history_days', 'show_uptime', 'show_response_time'),
                'logo_url' => $page->logoUrl(),
            ],
            'monitors' => $monitors->map(function ($monitor) use ($page, $states) {
                $state = $states[$monitor->id];
                $days = array_slice($state['days'], -$page->history_days);

                return [
                    'id' => $monitor->id,
                    'name' => $monitor->pivot->label ?: $monitor->name,
                    'section' => $monitor->pivot->section,
                    'status' => $state['status'],
                    'uptime' => $page->show_uptime ? ($page->history_days === 30 ? $state['uptime_30'] : $state['uptime']) : null,
                    'response_ms' => $page->show_response_time ? $state['response_ms'] : null,
                    'days' => $days,
                ];
            }),
        ]);
    }
}
