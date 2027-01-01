<?php

namespace App\Http\Requests;

use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class StatusPageRequest extends FormRequest
{
    public function authorize(): bool
    {
        return $this->user()->can('permit', [$this->route('statusPage')->team, 'monitors.edit']);
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $page = $this->route('statusPage');

        return [
            'title' => ['required', 'string', 'max:100'],
            'slug' => ['required', 'string', 'min:3', 'max:60', 'regex:/^[a-z0-9]+(-[a-z0-9]+)*$/', Rule::unique('status_pages', 'slug')->ignore($page->id)],
            'description' => ['nullable', 'string', 'max:500'],
            'footer' => ['nullable', 'string', 'max:200'],
            'website_url' => ['nullable', 'string', 'max:200', 'url:http,https'],
            'accent' => ['required', 'hex_color', 'size:7'],
            'theme' => ['required', Rule::in(['auto', 'light', 'dark'])],
            'history_days' => ['required', 'integer', Rule::in([0, 30, 90])],
            'show_uptime' => ['required', 'boolean'],
            'show_response_time' => ['required', 'boolean'],
            'is_published' => ['required', 'boolean'],
            // No SVG: it can carry scripts and would be served from the domain of the app.
            'logo' => ['nullable', 'file', 'mimes:png,jpg,jpeg,webp', 'max:1024'],
            'remove_logo' => ['sometimes', 'boolean'],
            'monitors' => ['present', 'array', 'max:50'],
            'monitors.*.id' => ['required', 'integer', 'distinct', Rule::exists('monitors', 'id')->where('team_id', $page->team_id)],
            'monitors.*.label' => ['nullable', 'string', 'max:100'],
            'monitors.*.section' => ['nullable', 'string', 'max:60'],
        ];
    }
}
