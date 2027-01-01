import { router } from '@inertiajs/react';
import CurrentTeamController from '@/actions/App/Http/Controllers/CurrentTeamController';

const STORAGE_KEY = 'current-team-id';

export function readStoredTeamId(): number | null {
    try {
        const value = window.localStorage.getItem(STORAGE_KEY);

        return value ? Number(value) : null;
    } catch {
        return null;
    }
}

export function storeTeamId(id: number): void {
    try {
        window.localStorage.setItem(STORAGE_KEY, String(id));
    } catch {
        // Storage can be blocked; the server session still remembers the choice.
    }
}

/**
 * Switch the team worked in, optionally going to a page of that team right away. The choice is
 * remembered first, so a newly opened tab does not switch back.
 */
export function selectTeam(
    id: number,
    options: { redirect?: string; onSuccess?: () => void } = {},
): void {
    storeTeamId(id);

    router.put(
        CurrentTeamController.update.url(),
        { team_id: id, redirect: options.redirect },
        {
            preserveScroll: !options.redirect,
            preserveState: !options.redirect,
            onSuccess: options.onSuccess,
        },
    );
}
