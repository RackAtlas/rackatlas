<?php

namespace App\Http\Requests\Redis;

use App\Services\Redis\RedisKeyBrowser;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;

class SaveRedisKeyRequest extends FormRequest
{
    public function authorize(): bool
    {
        return true;
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $type = $this->input('type');
        $max = RedisKeyBrowser::MAX_ITEMS;

        $value = match ($type) {
            'string' => ['present', 'nullable', 'string', 'max:'.RedisKeyBrowser::MAX_STRING_BYTES],
            default => ['required', 'array', 'min:1', 'max:'.$max],
        };

        $items = match ($type) {
            'hash' => [
                'value.*.field' => ['required', 'string', 'max:65536'],
                'value.*.value' => ['present', 'nullable', 'string', 'max:'.RedisKeyBrowser::MAX_STRING_BYTES],
            ],
            'zset' => [
                'value.*.member' => ['required', 'string', 'max:65536'],
                'value.*.score' => ['required', 'numeric'],
            ],
            'list', 'set' => [
                'value.*' => ['present', 'nullable', 'string', 'max:'.RedisKeyBrowser::MAX_STRING_BYTES],
            ],
            default => [],
        };

        return [
            'key' => ['required', 'string', 'max:2048'],
            'type' => ['required', Rule::in(RedisKeyBrowser::TYPES)],
            'ttl' => ['nullable', 'integer', 'min:1', 'max:315360000'],
            'database' => ['nullable', 'integer', 'min:0', 'max:'.RedisKeyBrowser::MAX_DATABASE],
            'value' => $value,
            ...$items,
        ];
    }

    /**
     * The numbered database the key lives in, 0 unless another one is chosen.
     */
    public function database(): int
    {
        return (int) ($this->validated('database') ?? 0);
    }

    /**
     * The value with the empty texts as strings: an empty string is a value in Redis.
     *
     * @return string|array<int, mixed>
     */
    public function redisValue(): string|array
    {
        $value = $this->validated('value');

        if (is_array($value)) {
            return array_map(fn (mixed $item) => is_array($item) ? array_map(fn (mixed $part) => (string) $part, $item) : (string) $item, $value);
        }

        return (string) $value;
    }
}
