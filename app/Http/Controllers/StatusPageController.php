<?php

namespace App\Http\Controllers;

use App\Http\Requests\StatusPageRequest;
use App\Models\Monitor;
use App\Models\StatusPage;
use App\Services\Monitoring\StatusPageData;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Arr;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Inertia\Inertia;
use Inertia\Response;

class StatusPageController extends Controller
{
    public function index(Request $request): Response
    {
        $team = $request->user()->currentTeam();

        return Inertia::render('status-pages/index', [
            'team' => $team?->only('id', 'name'),
            'canManage' => $team !== null && $request->user()->can('permit', [$team, 'monitors.edit']),
            'pages' => $team
                ? $team->statusPages()->withCount('monitors')->orderBy('title')->get()
                    ->map(fn (StatusPage $page) => [
                        ...$page->only('id', 'title', 'is_published', 'monitors_count'),
                        'url' => $page->publicUrl(),
                    ])
                : [],
        ]);
    }

    public function store(Request $request): RedirectResponse
    {
        $team = $request->user()->currentTeam();
        abort_unless($team !== null && $request->user()->can('permit', [$team, 'monitors.edit']), 403);

        $title = $request->validate(['title' => ['required', 'string', 'max:100']])['title'];

        if ($team->statusPages()->count() >= config('monitoring.max_status_pages_per_team')) {
            return back()->withErrors(['title' => __('A team can have at most :max status pages.', ['max' => config('monitoring.max_status_pages_per_team')])]);
        }

        $page = $team->statusPages()->create(['title' => $title, 'slug' => $this->freeSlug($title)]);

        return to_route('status-pages.edit', $page);
    }

    public function edit(Request $request, StatusPage $statusPage, StatusPageData $data): Response
    {
        $this->authorize('permit', [$statusPage->team, 'monitors.edit']);

        return Inertia::render('status-pages/edit', [
            'page' => [
                ...$statusPage->only('id', 'title', 'slug', 'description', 'footer', 'website_url', 'accent', 'theme', 'history_days', 'show_uptime', 'show_response_time', 'is_published'),
                'logo_url' => $statusPage->logoUrl(),
                'url' => $statusPage->publicUrl(),
                'domain' => [
                    'name' => $statusPage->custom_domain,
                    'verified' => $statusPage->domain_verified_at !== null,
                    'cname_target' => StatusPage::cnameTarget(),
                    'txt_name' => $statusPage->custom_domain === null ? null : $statusPage->domainRecordName(),
                    'txt_value' => $statusPage->domain_token,
                ],
                'monitors' => $statusPage->monitors->map(fn (Monitor $monitor) => [
                    'id' => $monitor->id,
                    'label' => $monitor->pivot->label,
                    'section' => $monitor->pivot->section,
                ]),
            ],
            // Every monitor of the team, with what the preview draws.
            'monitors' => $data->monitors($statusPage->team->monitors()->orderBy('name')->get()),
        ]);
    }

    public function update(StatusPageRequest $request, StatusPage $statusPage): RedirectResponse
    {
        $data = $request->validated();
        $oldLogo = $statusPage->logo_path;

        $statusPage->fill(Arr::except($data, ['logo', 'remove_logo', 'monitors']));

        if ($request->hasFile('logo')) {
            $statusPage->logo_path = $request->file('logo')->store('status-logos', 'public');
        } elseif ($request->boolean('remove_logo')) {
            $statusPage->logo_path = null;
        }

        $statusPage->save();

        if ($oldLogo !== null && $oldLogo !== $statusPage->logo_path) {
            Storage::disk('public')->delete($oldLogo);
        }

        $statusPage->monitors()->sync(collect($data['monitors'])->values()->mapWithKeys(fn (array $monitor, int $position) => [
            $monitor['id'] => ['label' => $monitor['label'] ?? null, 'section' => $monitor['section'] ?? null, 'position' => $position],
        ]));

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Status page saved.')]);

        return back();
    }

    public function destroy(StatusPage $statusPage): RedirectResponse
    {
        $this->authorize('permit', [$statusPage->team, 'monitors.edit']);

        $statusPage->delete();

        Inertia::flash('toast', ['type' => 'success', 'message' => __('Status page deleted.')]);

        return to_route('status-pages.index');
    }

    /** Addresses are shared by all teams, so a taken one gets a random ending. */
    private function freeSlug(string $title): string
    {
        $base = trim(Str::limit(Str::slug($title), 50, ''), '-');
        $slug = strlen($base) >= 3 ? $base : 'status';

        while (StatusPage::query()->where('slug', $slug)->exists()) {
            $slug = ($base ?: 'status').'-'.Str::lower(Str::random(4));
        }

        return $slug;
    }
}
