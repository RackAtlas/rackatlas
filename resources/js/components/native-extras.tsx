import { usePage } from '@inertiajs/react';
import { useEffect, useState } from 'react';
import WidgetTokenController from '@/actions/App/Http/Controllers/Settings/WidgetTokenController';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { useTranslation } from '@/hooks/use-translation';
import {
    appVersion,
    isNativeApp,
    refreshWidget,
    setScreenSecure,
    setWidgetTeams,
    widgetState,
} from '@/lib/native';

const WIDGET_TEAMS_KEY = 'ra_widget_teams';
const APK_URL = '/apps/app-release.apk';

const olderThan = (current: string, minimum: string): boolean => {
    const a = current.split('.').map((part) => parseInt(part, 10) || 0);
    const b = minimum.split('.').map((part) => parseInt(part, 10) || 0);

    for (let i = 0; i < Math.max(a.length, b.length); i++) {
        if ((a[i] ?? 0) !== (b[i] ?? 0)) {
            return (a[i] ?? 0) < (b[i] ?? 0);
        }
    }

    return false;
};

function xsrfToken(): string {
    const match = document.cookie.match(/(?:^|; )XSRF-TOKEN=([^;]+)/);

    return match ? decodeURIComponent(match[1]) : '';
}

/**
 * Inside the Android app only, and only when the installed build supports it: hides the app in the recent
 * screen while biometrics are on, keeps the home-screen widget supplied with a key, and an app that is too old is asked to update.
 */
export function NativeExtras() {
    const { t } = useTranslation();
    const { biometrics, minAppVersion, teams } = usePage<{
        biometrics: boolean;
        minAppVersion: string | null;
        teams: { id: number }[];
    }>().props;
    const teamSignature = teams
        .map((team) => team.id)
        .sort((a, b) => a - b)
        .join(',');
    const [outdated, setOutdated] = useState(false);

    useEffect(() => {
        if (isNativeApp()) {
            setScreenSecure(Boolean(biometrics));
        }
    }, [biometrics]);

    useEffect(() => {
        if (!isNativeApp()) {
            return;
        }

        void (async () => {
            const state = await widgetState();

            if (!state.available) {
                return;
            }

            let known: string | null = null;

            try {
                known = localStorage.getItem(WIDGET_TEAMS_KEY);
            } catch {
                // Without storage the keys are simply issued again at every start.
            }

            // Keys are issued once, and again when the user joins or leaves a team.
            if (state.configured && known === teamSignature) {
                refreshWidget();

                return;
            }

            try {
                const response = await fetch(
                    WidgetTokenController.url(),
                    {
                        method: 'POST',
                        credentials: 'same-origin',
                        headers: {
                            Accept: 'application/json',
                            'Content-Type': 'application/json',
                            'X-XSRF-TOKEN': xsrfToken(),
                        },
                        body: JSON.stringify({ device: state.installId }),
                    },
                );

                if (response.ok) {
                    const data = (await response.json()) as {
                        url: string;
                        teams: { id: number; name: string; token: string }[];
                    };

                    // Remembered only once the app really holds the keys, so a failure is retried at the next start.
                    if (await setWidgetTeams(data.teams, data.url)) {
                        try {
                            localStorage.setItem(WIDGET_TEAMS_KEY, teamSignature);
                        } catch {
                            // Harmless, see above.
                        }
                    }
                }
            } catch {
                // The widget stays unconfigured until the next start.
            }
        })();
    }, [teamSignature]);

    useEffect(() => {
        if (!isNativeApp() || !minAppVersion) {
            return;
        }

        void appVersion().then((version) => {
            if (version && olderThan(version, minAppVersion)) {
                setOutdated(true);
            }
        });
    }, [minAppVersion]);

    return (
        <Dialog open={outdated} onOpenChange={setOutdated}>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>{t('A newer app is available')}</DialogTitle>
                    <DialogDescription>
                        {t(
                            'This version of the app is out of date. Install the new one to get all features and alerts working.',
                        )}
                    </DialogDescription>
                </DialogHeader>
                <DialogFooter>
                    <Button variant="ghost" onClick={() => setOutdated(false)}>
                        {t('Later')}
                    </Button>
                    <Button asChild>
                        <a href={APK_URL}>{t('Update')}</a>
                    </Button>
                </DialogFooter>
            </DialogContent>
        </Dialog>
    );
}
