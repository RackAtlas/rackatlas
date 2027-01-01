<?php

namespace App\Http\Requests;

use App\Enums\MonitorType;
use App\Services\Monitoring\TargetGuard;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class MonitorRequest extends FormRequest
{
    public function authorize(): bool
    {
        $team = $this->route('monitor')?->team ?? $this->user()->currentTeam();

        return $team !== null && $this->user()->can('permit', [$team, 'monitors.edit']);
    }

    /** The form sends the tags as typed, with spaces and doubles left in. */
    protected function prepareForValidation(): void
    {
        if (is_array($this->input('tags'))) {
            $this->merge(['tags' => collect($this->input('tags'))
                ->map(fn (mixed $tag) => is_string($tag) ? trim($tag) : $tag)
                ->filter()
                ->unique(fn (mixed $tag) => is_string($tag) ? mb_strtolower($tag) : $tag)
                ->values()
                ->all()]);
        }
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $isHttp = $this->input('type') === MonitorType::Http->value;

        return [
            'name' => ['required', 'string', 'max:100'],
            'tags' => ['present', 'array', 'max:10'],
            'tags.*' => ['string', 'max:30', 'distinct:ignore_case'],
            'type' => ['required', Rule::enum(MonitorType::class)],
            'target' => [
                'bail', 'required', 'string', 'max:500',
                // A host name or an address; it ends up as an argument of ping, so it may not start with a dash.
                ...($isHttp ? ['url:http,https'] : ['regex:/^(?!-)[A-Za-z0-9._:-]+$/']),
                function (string $attribute, mixed $value, Closure $fail) use ($isHttp): void {
                    $host = $isHttp ? (string) parse_url($value, PHP_URL_HOST) : $value;

                    if (app(TargetGuard::class)->resolve($host) === null) {
                        $fail(__('The host was not found or it leads to a private address.'));
                    }
                },
            ],
            'port' => [Rule::requiredIf($this->input('type') === MonitorType::Port->value), 'nullable', 'integer', 'between:1,65535'],
            'interval_minutes' => ['required', 'integer', Rule::in([1, 5, 15, 60])],
            'timeout_seconds' => ['required', 'integer', 'between:1,30'],
            'retries' => ['required', 'integer', 'between:0,10'],
            'expected_status' => ['nullable', 'integer', 'between:100,599'],
        ];
    }

    /**
     * The validated fields, without those that do not belong to the type.
     *
     * @return array<string, mixed>
     */
    public function monitorAttributes(): array
    {
        $data = $this->validated();

        return [
            ...$data,
            'port' => $data['type'] === MonitorType::Port->value ? $data['port'] : null,
            'expected_status' => $data['type'] === MonitorType::Http->value ? ($data['expected_status'] ?? null) : null,
        ];
    }
}
