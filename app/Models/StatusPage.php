<?php

namespace App\Models;

use Database\Factories\StatusPageFactory;
use Illuminate\Database\Eloquent\Attributes\Fillable;
use Illuminate\Database\Eloquent\Factories\HasFactory;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Database\Eloquent\Relations\BelongsTo;
use Illuminate\Database\Eloquent\Relations\BelongsToMany;
use Illuminate\Support\Carbon;
use Illuminate\Support\Facades\Storage;

/**
 * A public page that shows the state of chosen monitors of a team.
 *
 * @property int $id
 * @property int $team_id
 * @property string $title
 * @property string $slug
 * @property string|null $custom_domain
 * @property string|null $domain_token
 * @property Carbon|null $domain_verified_at
 * @property string|null $description
 * @property string|null $footer
 * @property string|null $website_url
 * @property string|null $logo_path
 * @property string $accent
 * @property string $theme auto, light or dark
 * @property int $history_days
 * @property bool $show_uptime
 * @property bool $show_response_time
 * @property bool $is_published
 */
#[Fillable(['team_id', 'title', 'slug', 'description', 'footer', 'website_url', 'accent', 'theme', 'history_days', 'show_uptime', 'show_response_time', 'is_published'])]
class StatusPage extends Model
{
    /** @use HasFactory<StatusPageFactory> */
    use HasFactory;

    protected $attributes = [
        'accent' => '#10b981',
        'theme' => 'auto',
        'history_days' => 30,
        'show_uptime' => true,
        'show_response_time' => false,
        'is_published' => false,
    ];

    protected static function booted(): void
    {
        static::deleted(function (StatusPage $page) {
            if ($page->logo_path !== null) {
                Storage::disk('public')->delete($page->logo_path);
            }
        });
    }

    protected function casts(): array
    {
        return [
            'show_uptime' => 'boolean',
            'show_response_time' => 'boolean',
            'is_published' => 'boolean',
            'domain_verified_at' => 'datetime',
        ];
    }

    public function team(): BelongsTo
    {
        return $this->belongsTo(Team::class);
    }

    /** In the order they are listed on the page. */
    public function monitors(): BelongsToMany
    {
        return $this->belongsToMany(Monitor::class)
            ->withPivot('label', 'section', 'position')
            ->orderByPivot('position');
    }

    public static function appHost(): string
    {
        return strtolower((string) parse_url(config('app.url'), PHP_URL_HOST));
    }

    /** What the CNAME record of an own domain points to. */
    public static function cnameTarget(): string
    {
        return strtolower(config('monitoring.status_cname_target') ?: self::appHost());
    }

    public function domainRecordName(): string
    {
        return "_rackatlas.{$this->custom_domain}";
    }

    /** Where visitors find the page. */
    public function publicUrl(): string
    {
        return $this->domain_verified_at === null ? route('status.show', $this->slug) : "https://{$this->custom_domain}";
    }

    public function logoUrl(): ?string
    {
        return $this->logo_path === null ? null : Storage::disk('public')->url($this->logo_path);
    }
}
