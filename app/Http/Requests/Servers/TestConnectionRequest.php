<?php

namespace App\Http\Requests\Servers;

use App\Enums\ServerAuthType;
use App\Enums\ServerType;
use App\Models\Team;
use Illuminate\Validation\Rule;

class TestConnectionRequest extends ServerRequest
{
    public function team(): ?Team
    {
        return $this->user()->currentTeam();
    }

    /**
     * @return array<string, array<int, mixed>>
     */
    public function rules(): array
    {
        $team = $this->team();
        $isDatabase = in_array($this->input('type'), [ServerType::Mysql->value, ServerType::Redis->value], true);
        $isRedis = $this->input('type') === ServerType::Redis->value;

        $usesJump = ! $isDatabase && $this->boolean('use_jump_host');

        return [
            ...$this->jumpHostRules($team, $usesJump),
            'jump_password' => ['nullable', 'string', 'max:1000'],
            'type' => ['nullable', Rule::enum(ServerType::class)],
            'host' => ['required', 'string', 'max:255', 'regex:/^[A-Za-z0-9._:\-\[\]]+$/'],
            'port' => ['required', 'integer', 'between:1,65535'],
            'username' => [$isRedis ? 'nullable' : 'required', 'string', 'max:64', 'regex:/^\S+$/'],
            'auth_type' => [$isDatabase ? 'nullable' : 'required', Rule::enum(ServerAuthType::class)],
            'password' => ['nullable', 'string', 'max:1000'],
            'ssh_key_id' => ['nullable', Rule::exists('ssh_keys', 'id')->where('team_id', $team->id)],
            'server_id' => ['nullable', Rule::exists('servers', 'id')->where('team_id', $team->id)],
        ];
    }
}
