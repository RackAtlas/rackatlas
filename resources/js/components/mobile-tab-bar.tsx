import { Link, router, usePage } from '@inertiajs/react';
import {
    LogOut,
    Menu,
    Settings,
    Shield,
    Smartphone,
    Users,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
    Sheet,
    SheetContent,
    SheetDescription,
    SheetTitle,
} from '@/components/ui/sheet';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { usePermissions } from '@/hooks/use-permissions';
import { useTranslation } from '@/hooks/use-translation';
import { ANDROID_APK_URL, isNativeApp } from '@/lib/native';
import {
    activeTab,
    navLevelDot,
    serverSections,
    switchHref,
    teamSections,
    useCurrentServer,
    useNavServers,
} from '@/lib/server-nav';
import type { ServerTab } from '@/lib/server-nav';
import { cn } from '@/lib/utils';
import { dashboard, logout } from '@/routes';
import { index as adminIndex } from '@/routes/admin';
import { edit as editProfile } from '@/routes/profile';
import type { Auth } from '@/types';

const OPEN_EVENT = 'rackatlas:mobile-menu';

/** The tabs that make it into the bar, in this order of preference; the rest waits in the menu. */
const TEAM_TABS = ['overview', 'metrics', 'logs', 'backups', 'terminal'];
const SERVER_TABS = [
    'overview',
    'metrics',
    'logs',
    'terminal',
    'docker',
    'applications',
    'network',
];
const BAR_SIZE = 4;

/** Open the menu sheet from anywhere, e.g. the server strip under the header. */
export function openMobileMenu(): void {
    window.dispatchEvent(new Event(OPEN_EVENT));
}

const tabClass =
    'flex min-h-14 w-full flex-col items-center justify-center gap-0.5 px-1 text-[11px] font-medium transition-colors';

const iconPill = (active: boolean) =>
    cn(
        'flex h-7 w-12 items-center justify-center rounded-full transition-colors',
        active && 'bg-primary/15',
    );

function pick(tabs: ServerTab[], preferred: string[]): ServerTab[] {
    return preferred
        .map((id) => tabs.find((tab) => tab.id === id))
        .filter((tab): tab is ServerTab => !!tab)
        .slice(0, BAR_SIZE);
}

/**
 * Thumb-reach navigation for phones, hidden from the `md` breakpoint up where the sidebar takes over.
 * Like the sidebar it follows the scope: the team's views, or the tools of the server that is open.
 * Everything else, and the switch between team and servers, sits in the menu sheet.
 */
export function MobileTabBar() {
    const { t } = useTranslation();
    const { url, props } = usePage<{ auth: Auth }>();
    const { isCurrentUrl } = useCurrentUrl();
    const { can } = usePermissions();
    const server = useCurrentServer();
    const servers = useNavServers();
    const [open, setOpen] = useState(false);

    useEffect(() => {
        const onOpen = () => setOpen(true);
        window.addEventListener(OPEN_EVENT, onOpen);

        return () => window.removeEventListener(OPEN_EVENT, onOpen);
    }, []);

    // The chip of the open scope may sit far to the right in a long list of servers.
    useEffect(() => {
        if (!open) {
            return;
        }

        const frame = window.requestAnimationFrame(() =>
            document
                .querySelector(
                    '[data-test="mobile-scope-chips"] [aria-current="true"]',
                )
                ?.scrollIntoView({ block: 'nearest', inline: 'center' }),
        );

        return () => window.cancelAnimationFrame(frame);
    }, [open]);

    const sections = useMemo(
        () => (server ? serverSections(server, can) : teamSections(can)),
        // can only changes with the team, which reloads the page.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [server],
    );
    const allTabs = sections.flatMap((section) => section.tabs);
    const barTabs = pick(allTabs, server ? SERVER_TABS : TEAM_TABS);
    const currentTabId = server
        ? (activeTab(sections, url)?.tab.id ?? null)
        : null;

    const isActive = (tab: ServerTab): boolean =>
        server ? currentTabId === tab.id : isCurrentUrl(tab.href);
    const menuActive = !barTabs.some(isActive);

    const go = () => setOpen(false);

    return (
        <>
            <nav
                aria-label={t('Platform')}
                className="fixed inset-x-0 bottom-0 z-30 border-t bg-background/90 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl backdrop-saturate-150 md:hidden native:inset-x-3 native:bottom-[calc(env(safe-area-inset-bottom)+0.25rem)] native:rounded-[1.75rem] native:border native:bg-background/70 native:pb-0 native:shadow-xl native:shadow-black/10 native:backdrop-blur-2xl"
                data-test="mobile-tab-bar"
            >
                <ul className="grid grid-cols-5">
                    {barTabs.map((tab) => {
                        const active = isActive(tab);

                        return (
                            <li key={tab.id}>
                                <Link
                                    href={tab.href}
                                    prefetch
                                    data-native-press
                                    aria-current={active ? 'page' : undefined}
                                    className={cn(
                                        tabClass,
                                        active
                                            ? 'text-primary'
                                            : 'text-muted-foreground active:text-foreground',
                                    )}
                                    data-test={`mobile-tab-${tab.id}`}
                                >
                                    <span className={iconPill(active)}>
                                        <tab.icon className="size-5" />
                                    </span>
                                    <span className="max-w-full truncate">
                                        {t(tab.title)}
                                    </span>
                                </Link>
                            </li>
                        );
                    })}
                    <li
                        className={cn(
                            barTabs.length < BAR_SIZE && 'col-start-5',
                        )}
                    >
                        <button
                            type="button"
                            onClick={() => setOpen(true)}
                            data-native-press
                            aria-haspopup="dialog"
                            aria-expanded={open}
                            data-test="mobile-more-button"
                            className={cn(
                                tabClass,
                                menuActive
                                    ? 'text-primary'
                                    : 'text-muted-foreground active:text-foreground',
                            )}
                        >
                            <span className={iconPill(menuActive)}>
                                <Menu className="size-5" />
                            </span>
                            <span className="max-w-full truncate">
                                {t('Menu')}
                            </span>
                        </button>
                    </li>
                </ul>
            </nav>

            <Sheet open={open} onOpenChange={setOpen}>
                <SheetContent
                    side="bottom"
                    className="max-h-[85svh] gap-0 overflow-y-auto rounded-t-3xl pb-[calc(env(safe-area-inset-bottom)+1rem)] md:hidden [&>button]:hidden"
                >
                    <div className="mx-auto mt-2.5 h-1 w-10 shrink-0 rounded-full bg-muted-foreground/30" />
                    <SheetTitle className="sr-only">{t('Menu')}</SheetTitle>
                    <SheetDescription className="sr-only">
                        {t('Other sections of the app')}
                    </SheetDescription>

                    {/* Scope: the whole team or one server, the same switch as at the top of the sidebar. */}
                    <div
                        className="flex shrink-0 [scrollbar-width:none] gap-2 overflow-x-auto px-4 pt-4 pb-1"
                        data-test="mobile-scope-chips"
                    >
                        <Link
                            href={dashboard()}
                            onClick={go}
                            aria-current={server ? undefined : 'true'}
                            className={cn(
                                'flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm font-medium',
                                server
                                    ? 'text-muted-foreground'
                                    : 'border-primary/50 bg-primary/10 text-primary',
                            )}
                        >
                            <Users className="size-4" />
                            {t('Whole team')}
                        </Link>
                        {servers.map((other) => (
                            <Link
                                key={other.id}
                                href={switchHref(other, currentTabId, can)}
                                onClick={go}
                                aria-current={
                                    other.id === server?.id ? 'true' : undefined
                                }
                                className={cn(
                                    'flex h-9 shrink-0 items-center gap-2 rounded-full border px-3.5 text-sm',
                                    other.id === server?.id
                                        ? 'border-primary/50 bg-primary/10 font-medium text-primary'
                                        : 'text-foreground/80',
                                )}
                            >
                                <span
                                    className={cn(
                                        'size-2 rounded-full',
                                        navLevelDot[other.level],
                                    )}
                                />
                                {other.name}
                            </Link>
                        ))}
                    </div>

                    <div className="shrink-0 space-y-5 px-4 pt-4">
                        {sections
                            .filter((section) => section.id !== 'overview')
                            .map((section) => (
                                <section key={section.id}>
                                    <h3 className="mb-2 px-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                        {t(section.title)}
                                    </h3>
                                    <ul className="grid grid-cols-3 gap-2">
                                        {section.tabs.map((tab) => {
                                            const active = isActive(tab);

                                            return (
                                                <li key={tab.id}>
                                                    <Link
                                                        href={tab.href}
                                                        prefetch
                                                        onClick={go}
                                                        data-native-press
                                                        className={cn(
                                                            'flex h-full min-h-20 flex-col items-center justify-center gap-2 rounded-2xl border bg-card p-2.5 text-center text-xs font-medium active:bg-muted',
                                                            active &&
                                                                'border-primary/50 bg-primary/10 text-primary',
                                                        )}
                                                    >
                                                        <tab.icon className="size-5" />
                                                        {t(tab.title)}
                                                    </Link>
                                                </li>
                                            );
                                        })}
                                    </ul>
                                </section>
                            ))}

                        <section>
                            <h3 className="mb-2 px-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                {t('Account')}
                            </h3>
                            <ul className="divide-y overflow-hidden rounded-2xl border bg-card text-sm">
                                <li>
                                    <Link
                                        href={editProfile()}
                                        onClick={go}
                                        className={cn(
                                            'flex items-center gap-3 px-4 py-3 active:bg-muted',
                                            url.startsWith('/app/settings') &&
                                                'text-primary',
                                        )}
                                    >
                                        <Settings className="size-4" />
                                        {t('Settings')}
                                    </Link>
                                </li>
                                {props.auth.user.is_admin && (
                                    <li>
                                        <Link
                                            href={adminIndex()}
                                            onClick={go}
                                            className="flex items-center gap-3 px-4 py-3 active:bg-muted"
                                        >
                                            <Shield className="size-4" />
                                            {t('Administration')}
                                        </Link>
                                    </li>
                                )}
                                {!isNativeApp() && (
                                    <li>
                                        <a
                                            href={ANDROID_APK_URL}
                                            download
                                            className="flex items-center gap-3 px-4 py-3 active:bg-muted"
                                        >
                                            <Smartphone className="size-4" />
                                            {t('Android app')}
                                        </a>
                                    </li>
                                )}
                                <li>
                                    <Link
                                        href={logout()}
                                        as="button"
                                        onClick={() => {
                                            go();
                                            router.flushAll();
                                        }}
                                        className="flex w-full items-center gap-3 px-4 py-3 text-left text-red-600 active:bg-muted dark:text-red-400"
                                    >
                                        <LogOut className="size-4" />
                                        {t('Log out')}
                                    </Link>
                                </li>
                            </ul>
                        </section>
                    </div>
                </SheetContent>
            </Sheet>
        </>
    );
}
