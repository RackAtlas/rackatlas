<?php

namespace App\Http\Controllers\Settings;

use App\Enums\PermissionLevel;
use App\Enums\TeamPermission;
use App\Http\Controllers\Controller;
use App\Models\ApiToken;
use App\Models\Team;
use App\Support\NativeApp;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class WidgetTokenController extends Controller
{
    public const NAME = ApiToken::WIDGET_NAME;

    /**
     * Give the Android app a read-only key for the widgets on the home screen, one for every team the user may
     * look at servers of, so each widget can be set to its own team. The widget cannot use the session of the
     * web view, so it keeps these keys. Earlier keys of the same phone are replaced; keys of the user's other
     * phones stay, so two phones do not keep taking the keys from each other.
     */
    public function __invoke(Request $request): JsonResponse
    {
        abort_unless(NativeApp::isRequest($request), 403);

        $validated = $request->validate([
            'device' => ['nullable', 'string', 'max:64', 'regex:/^[A-Za-z0-9-]+$/'],
        ]);

        $user = $request->user();
        $name = self::nameFor($validated['device'] ?? null);

        ApiToken::query()->where('created_by', $user->id)->where('name', $name)->delete();

        $teams = $user->teams()->orderBy('name')->get()
            ->filter(fn (Team $team) => $team->permissionsOf($user)[TeamPermission::Servers->value]->atLeast(PermissionLevel::View))
            ->map(function (Team $team) use ($user, $name) {
                [, $plain] = ApiToken::issue($team, $user, $name, [ApiToken::SCOPE_SERVERS, ApiToken::SCOPE_ALERTS]);

                return ['id' => $team->id, 'name' => $team->name, 'token' => $plain];
            })
            ->values();

        abort_if($teams->isEmpty(), 422);

        return response()->json([
            'url' => route('api.v1.widget', [], true),
            'teams' => $teams,
        ], 201);
    }

    /**
     * The name of the keys of one phone. Builds of the app that do not say which phone they are share one name.
     */
    public static function nameFor(?string $device): string
    {
        return $device === null || $device === '' ? self::NAME : self::NAME.' · '.substr($device, 0, 8);
    }
}
