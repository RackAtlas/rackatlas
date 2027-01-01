<?php

namespace Tests\Feature;

use App\Enums\TeamRole;
use App\Models\Monitor;
use App\Models\MonitorDay;
use App\Models\StatusPage;
use App\Models\Team;
use App\Models\User;
use Illuminate\Foundation\Testing\LazilyRefreshDatabase;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Tests\TestCase;

class StatusPageTest extends TestCase
{
    use LazilyRefreshDatabase;

    protected function setUp(): void
    {
        parent::setUp();

        config(['inertia.ssr.enabled' => false]);
        Storage::fake('public');
    }

    private function input(StatusPage $page, array $overrides = []): array
    {
        return [
            'title' => 'Acme', 'slug' => $page->slug, 'accent' => '#3b82f6', 'theme' => 'dark',
            'history_days' => 30, 'show_uptime' => true, 'show_response_time' => false,
            'is_published' => true, 'monitors' => [],
            ...$overrides,
        ];
    }

    public function test_a_page_is_created_with_a_free_address(): void
    {
        $team = Team::factory()->create();
        StatusPage::factory()->create(['slug' => 'acme']);

        $this->actingAs($team->owner)->post(route('status-pages.store'), ['title' => 'Acme'])->assertRedirect();

        $page = $team->statusPages()->sole();
        $this->assertStringStartsWith('acme-', $page->slug);
        $this->assertFalse($page->is_published);
        $this->actingAs($team->owner)->get(route('status-pages.edit', $page))->assertOk();
    }

    public function test_it_is_customised_with_a_logo_and_ordered_monitors(): void
    {
        $page = StatusPage::factory()->create();
        [$first, $second] = Monitor::factory()->count(2)->create(['team_id' => $page->team_id]);

        $this->actingAs($page->team->owner)->put(route('status-pages.update', $page), $this->input($page, [
            'logo' => UploadedFile::fake()->image('logo.png'),
            'monitors' => [['id' => $second->id, 'label' => 'Shop', 'section' => 'Web'], ['id' => $first->id]],
        ]))->assertSessionHasNoErrors();

        $page->refresh();
        Storage::disk('public')->assertExists($page->logo_path);
        $this->assertSame([$second->id, $first->id], $page->monitors->pluck('id')->all());

        $logo = $page->logo_path;
        $this->actingAs($page->team->owner)->put(route('status-pages.update', $page), $this->input($page, ['remove_logo' => true]));
        Storage::disk('public')->assertMissing($logo);
    }

    public function test_a_monitor_of_another_team_cannot_be_shown(): void
    {
        $page = StatusPage::factory()->create();

        $this->actingAs($page->team->owner)
            ->put(route('status-pages.update', $page), $this->input($page, ['monitors' => [['id' => Monitor::factory()->create()->id]]]))
            ->assertSessionHasErrors('monitors.0.id');
    }

    public function test_anyone_sees_a_published_page_without_targets_or_errors(): void
    {
        $page = StatusPage::factory()->create(['history_days' => 30]);
        $monitor = Monitor::factory()->create(['team_id' => $page->team_id, 'name' => 'internal-name', 'target' => 'https://secret.example']);
        $monitor->forceFill(['status' => 'down', 'message' => 'secret error'])->save();
        MonitorDay::count($monitor->id, true);
        MonitorDay::count($monitor->id, false);
        $page->monitors()->attach($monitor, ['label' => 'Shop']);

        $response = $this->get(route('status.show', $page->slug))->assertOk()->assertInertia(fn ($view) => $view
            ->component('status/show')
            ->where('monitors.0.name', 'Shop')
            ->where('monitors.0.status', 'down')
            ->where('monitors.0.uptime', 50)
            ->has('monitors.0.days', 30));

        $response->assertDontSee('secret')->assertDontSee('internal-name')->assertHeader('X-Robots-Tag', 'noindex, nofollow');
    }

    public function test_by_default_it_draws_the_single_checks_like_the_list_of_monitors(): void
    {
        $page = StatusPage::factory()->create();
        $monitor = Monitor::factory()->create(['team_id' => $page->team_id]);

        foreach (range(1, 45) as $minute) {
            $monitor->checks()->create(['is_up' => $minute !== 45, 'checked_at' => now()->subMinutes(46 - $minute)]);
        }

        $page->monitors()->attach($monitor);

        $this->get(route('status.show', $page->slug))->assertInertia(fn ($view) => $view
            ->has('monitors.0.days', 40)
            ->where('monitors.0.days.0.uptime', 100)
            ->where('monitors.0.days.39.uptime', 0)
            // The response times are switched off for this page.
            ->missing('monitors.0.days.0.response_ms')
            ->where('monitors.0.uptime', 97.5));
    }

    public function test_a_draft_is_not_public(): void
    {
        $page = StatusPage::factory()->create(['is_published' => false]);

        $this->get(route('status.show', $page->slug))->assertNotFound();
    }

    public function test_only_those_who_may_edit_monitors_manage_pages(): void
    {
        $page = StatusPage::factory()->create();
        $member = User::factory()->create();
        $page->team->members()->attach($member, ['role' => TeamRole::Member->value]);
        $stranger = Team::factory()->create()->owner;

        foreach ([$member, $stranger] as $user) {
            $this->actingAs($user)->get(route('status-pages.edit', $page))->assertForbidden();
            $this->actingAs($user)->put(route('status-pages.update', $page), $this->input($page))->assertForbidden();
            $this->actingAs($user)->delete(route('status-pages.destroy', $page))->assertForbidden();
        }

        $this->actingAs($member)->get(route('status-pages.index'))->assertOk();
    }
}
