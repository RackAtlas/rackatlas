<?php

namespace App\Http\Requests\Servers;

use App\Enums\ServerAuthType;
use App\Enums\ServerType;
use App\Exceptions\RemoteCommandException;
use App\Models\Server;
use App\Models\Team;
use App\Services\Files\FileWatch;
use App\Services\Files\RemotePath;
use App\Support\EuropeanCountries;
use Closure;
use Illuminate\Foundation\Http\FormRequest;
use Illuminate\Validation\Rule;
use Illuminate\Validation\Validator;

class ServerRequest extends FormRequest
{
    public function team(): ?Team
    {
        return $this->route('server')?->team ?? $this->user()->currentTeam();
    }

    /**
     * The kind of server. It cannot be changed after the server was created.
     */
    public function serverType(): ServerType
    {
        $existing = $this->route('server');

        return $existing instanceof Server
            ? $existing->type
            : (ServerType::tryFrom((string) $this->input('type')) ?? ServerType::Server);
    }

    public function authorize(): bool
    {
        $team = $this->team();

        return $team !== null && $this->user()->can('permit', [$team, 'servers.edit']);
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $team = $this->team();
        $isMysql = $this->serverType() === ServerType::Mysql;
        $isRedis = $this->serverType() === ServerType::Redis;
        $isDatabase = $isMysql || $isRedis;
        // A database always logs in with a password, over the network. Redis may have none.
        $isPassword = $isMysql || $this->input('auth_type') === ServerAuthType::Password->value;
        $isKey = ! $isDatabase && $this->input('auth_type') === ServerAuthType::Key->value;
        // A server with the agent reports by itself, so it needs no address or login.
        $needsAddress = $isDatabase || $this->input('auth_type') !== ServerAuthType::Agent->value;
        $existing = $this->route('server') instanceof Server;
        $usesJump = ! $isDatabase && $needsAddress && $this->boolean('use_jump_host');
        $needsJumpPassword = $usesJump && $this->input('jump_auth_type') === ServerAuthType::Password->value
            && ! ($existing && filled($this->route('server')->jump_password));

        return [
            'type' => ['nullable', Rule::enum(ServerType::class)],
            'name' => ['required', 'string', 'max:255'],
            'provider' => ['nullable', 'string', 'max:100'],
            'country' => ['nullable', 'string', Rule::in(EuropeanCountries::CODES)],
            'host' => [$needsAddress ? 'required' : 'nullable', 'string', 'max:255', 'regex:/^[A-Za-z0-9._:\-\[\]]+$/'],
            'port' => [$needsAddress ? 'required' : 'nullable', 'integer', 'between:1,65535'],
            // Redis has the user "default" when no ACL users are used, so it needs no name.
            'username' => [$needsAddress && ! $isRedis ? 'required' : 'nullable', 'string', 'max:64', 'regex:/^\S+$/'],
            'server_category_id' => ['nullable', Rule::exists('server_categories', 'id')->where('team_id', $team->id)],
            'new_category' => ['nullable', 'string', 'max:100'],
            'in_maintenance' => ['nullable', 'boolean'],
            'watch_enabled' => ['nullable', 'boolean'],
            'report_interval' => ['nullable', 'integer', Rule::in(Server::REPORT_INTERVALS)],
            'ignored_alerts' => ['nullable', 'array'],
            'ignored_alerts.*' => ['string', Rule::in(Server::IGNORABLE_ALERTS)],
            'auth_type' => [$isDatabase ? 'nullable' : 'required', Rule::enum(ServerAuthType::class)],
            'uses_agent' => ['nullable', 'boolean'],
            'has_docker' => ['nullable', 'boolean'],
            'password' => [Rule::requiredIf($isPassword && ! $existing), 'nullable', 'string', 'max:1000'],
            'ssh_key_id' => [
                Rule::requiredIf($isKey),
                'nullable',
                Rule::exists('ssh_keys', 'id')->where('team_id', $team->id),
            ],
            ...$this->jumpHostRules($team, $usesJump),
            'jump_password' => [Rule::requiredIf($needsJumpPassword), 'nullable', 'string', 'max:1000'],
            'file_watch_paths' => ['nullable', 'string', 'max:5000'],
            'file_watch_excludes' => ['nullable', 'string', 'max:5000'],
        ];
    }

    /**
     * The login of the jump host, except for its password.
     *
     * @return array<string, array<int, mixed>>
     */
    protected function jumpHostRules(Team $team, bool $usesJump): array
    {
        return [
            'use_jump_host' => ['nullable', 'boolean'],
            'jump_host' => [Rule::requiredIf($usesJump), 'nullable', 'string', 'max:255', 'regex:/^[A-Za-z0-9._:\-\[\]]+$/'],
            'jump_port' => [Rule::requiredIf($usesJump), 'nullable', 'integer', 'between:1,65535'],
            'jump_username' => [Rule::requiredIf($usesJump), 'nullable', 'string', 'max:64', 'regex:/^\S+$/'],
            'jump_auth_type' => [Rule::requiredIf($usesJump), 'nullable', Rule::in([ServerAuthType::Password->value, ServerAuthType::Key->value])],
            'jump_ssh_key_id' => [
                Rule::requiredIf($usesJump && $this->input('jump_auth_type') === ServerAuthType::Key->value),
                'nullable',
                Rule::exists('ssh_keys', 'id')->where('team_id', $team->id),
            ],
        ];
    }

    /**
     * The watched directories and skipped names come as text, one per line. Each one is checked here.
     *
     * @return array<int, Closure(Validator): void>
     */
    public function after(): array
    {
        return [
            function (Validator $validator): void {
                $paths = $this->lines('file_watch_paths');
                $excludes = $this->lines('file_watch_excludes');

                if (count($paths) > FileWatch::MAX_PATHS) {
                    $validator->errors()->add('file_watch_paths', __('Watch at most :count directories.', ['count' => FileWatch::MAX_PATHS]));
                }

                foreach ($paths as $path) {
                    if (! str_starts_with($path, '/') || preg_match('/[\x00-\x1F\x7F]/', $path) === 1 || mb_strlen($path) > 1000) {
                        $validator->errors()->add('file_watch_paths', __(':path is not an absolute path.', ['path' => mb_substr($path, 0, 100)]));
                    } elseif (in_array($this->normalizedPath($path), FileWatch::FORBIDDEN_PATHS, true)) {
                        $validator->errors()->add('file_watch_paths', __(':path cannot be watched, choose a smaller directory.', ['path' => $path]));
                    }
                }

                if (count($excludes) > FileWatch::MAX_EXCLUDES) {
                    $validator->errors()->add('file_watch_excludes', __('Skip at most :count names.', ['count' => FileWatch::MAX_EXCLUDES]));
                }

                foreach ($excludes as $name) {
                    if (in_array($name, ['.', '..', '/', '*'], true) || preg_match('/[\x00-\x1F\x7F]/', $name) === 1 || mb_strlen($name) > 200) {
                        $validator->errors()->add('file_watch_excludes', __(':name cannot be skipped.', ['name' => mb_substr($name, 0, 100)]));
                    }
                }
            },
        ];
    }

    /**
     * The watched directories, cleaned up: absolute, without "..", duplicates or a trailing slash.
     *
     * @return list<string>
     */
    public function fileWatchPaths(): array
    {
        return array_values(array_unique(array_map(fn (string $path) => $this->normalizedPath($path), $this->lines('file_watch_paths'))));
    }

    /**
     * @return list<string>
     */
    public function fileWatchExcludes(): array
    {
        return array_values(array_unique($this->lines('file_watch_excludes')));
    }

    /**
     * @return list<string>
     */
    private function lines(string $field): array
    {
        $value = $this->input($field);

        if (! is_string($value)) {
            return [];
        }

        return array_values(array_filter(array_map('trim', preg_split('/\r\n|\n|\r/', $value) ?: []), fn (string $line) => $line !== ''));
    }

    private function normalizedPath(string $path): string
    {
        try {
            return RemotePath::normalize($path);
        } catch (RemoteCommandException) {
            return $path;
        }
    }

    /**
     * @return array<string, string>
     */
    public function messages(): array
    {
        return [
            'host.regex' => __('Enter a hostname or an IP address without spaces.'),
            'username.regex' => __('The username cannot contain spaces.'),
            'jump_host.regex' => __('Enter a hostname or an IP address without spaces.'),
            'jump_username.regex' => __('The username cannot contain spaces.'),
        ];
    }
}
