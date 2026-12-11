import { Link, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    ChevronLeft,
    ChevronsUpDown,
    Search,
    Shield,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { Breadcrumbs } from '@/components/breadcrumbs';
import { openCommandPalette } from '@/components/command-palette';
import { FeedbackDialog } from '@/components/feedback-dialog';
import { TeamSwitcher } from '@/components/team-switcher';
import { openMobileMenu } from '@/components/mobile-tab-bar';
import { SidebarTrigger } from '@/components/ui/sidebar';
import { useTranslation } from '@/hooks/use-translation';
import { navLevelDot, useCurrentServer } from '@/lib/server-nav';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import { index as adminIndex } from '@/routes/admin';
import type { BreadcrumbItem as BreadcrumbItemType } from '@/types';

/** Title bar of the mobile shell: frosted glass under the status bar, a back button, the page title. */
function NativeTopBar({ breadcrumbs }: { breadcrumbs: BreadcrumbItemType[] }) {
    const { t } = useTranslation();
    const title = breadcrumbs.at(-1)?.title;
    const parent = breadcrumbs.length > 1 ? breadcrumbs.at(-2) : undefined;

    return (
        <header className="sticky top-0 z-20 hidden shrink-0 border-b border-border/40 bg-background/70 pt-[env(safe-area-inset-top)] backdrop-blur-2xl backdrop-saturate-150 native:block">
            <div className="relative flex h-11 items-center justify-between px-2">
                <div className="flex min-w-0 basis-1/4 items-center">
                    {parent && (
                        <Link
                            href={parent.href}
                            data-native-press
                            className="-ml-1 flex min-w-0 items-center text-primary"
                        >
                            <ChevronLeft className="size-7 shrink-0" />
                            <span className="truncate text-[15px]">
                                {t(parent.title)}
                            </span>
                        </Link>
                    )}
                </div>
                <h1 className="pointer-events-none absolute inset-x-1/4 truncate text-center text-[17px] leading-none font-semibold">
                    {title ? t(title) : ''}
                </h1>
                <div className="flex min-w-0 basis-1/4 justify-end">
                    <TeamSwitcher />
                </div>
            </div>
        </header>
    );
}

/** Opens the command palette; the one search for servers, pages and actions. */
function SearchButton() {
    const { t } = useTranslation();
    const [isMac, setIsMac] = useState(true);

    useEffect(() => {
        setIsMac(/Mac|iPhone|iPad/.test(navigator.platform));
    }, []);

    return (
        <button
            type="button"
            onClick={openCommandPalette}
            className="flex h-9 items-center gap-2 rounded-lg border border-input bg-card px-2.5 text-sm text-muted-foreground shadow-xs transition-colors hover:border-foreground/25 hover:text-foreground md:w-64 lg:w-80"
            aria-label={t('Search')}
            data-test="header-search"
        >
            <Search className="size-4 shrink-0" />
            <span className="hidden flex-1 text-left md:inline">
                {t('Search…')}
            </span>
            <kbd className="hidden rounded border bg-muted px-1.5 font-mono text-[10px] md:inline">
                {isMac ? '⌘K' : 'Ctrl K'}
            </kbd>
        </button>
    );
}

/**
 * On small screens the sidebar is folded away, so this strip says which server the page is about, leads
 * back to the team and opens the menu with the server's tools and the switch to other servers.
 */
function MobileServerBar() {
    const { t } = useTranslation();
    const server = useCurrentServer();

    if (!server) {
        return null;
    }

    return (
        <div
            className="flex items-center gap-1 border-b bg-muted/30 px-2 py-1.5 md:hidden"
            data-test="mobile-server-bar"
        >
            <Link
                href={dashboard()}
                className="flex size-9 shrink-0 items-center justify-center rounded-lg text-muted-foreground active:bg-muted"
                aria-label={t('Back to the team')}
                title={t('Back to the team')}
            >
                <ArrowLeft className="size-4" />
            </Link>
            <button
                type="button"
                onClick={openMobileMenu}
                className="flex min-w-0 flex-1 items-center gap-2.5 rounded-lg px-2 py-1 text-left active:bg-muted"
                aria-label={t('Server menu')}
            >
                <span
                    className={cn(
                        'size-2.5 shrink-0 rounded-full',
                        navLevelDot[server.level],
                    )}
                />
                <span className="grid min-w-0 flex-1 leading-tight">
                    <span className="truncate text-sm font-semibold">
                        {server.name}
                    </span>
                    {server.host && (
                        <span className="truncate font-mono text-[11px] text-muted-foreground">
                            {server.host}
                        </span>
                    )}
                </span>
                <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
            </button>
        </div>
    );
}

function AdminLink() {
    const { t } = useTranslation();
    const { props, url } = usePage<{
        auth: { user: { is_admin?: boolean } };
    }>();

    if (!props.auth.user.is_admin) {
        return null;
    }

    return (
        <Link
            href={adminIndex()}
            data-test="admin-link"
            className={cn(
                'flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-sm font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-accent-foreground',
                url.startsWith('/app/admin') &&
                    'bg-accent text-accent-foreground',
            )}
        >
            <Shield className="size-4" />
            <span className="hidden sm:inline">{t('Administration')}</span>
        </Link>
    );
}

export function AppSidebarHeader({
    breadcrumbs = [],
}: {
    breadcrumbs?: BreadcrumbItemType[];
}) {
    return (
        <>
            <NativeTopBar breadcrumbs={breadcrumbs} />
            <header className="sticky top-0 z-20 flex h-14 shrink-0 items-center gap-3 border-b bg-background/90 px-4 backdrop-blur-xl transition-[width,height] ease-linear md:rounded-t-2xl md:px-6 native:hidden">
                <div className="flex min-w-0 flex-1 items-center gap-2">
                    <SidebarTrigger className="-ml-1 hidden md:inline-flex" />
                    <Breadcrumbs breadcrumbs={breadcrumbs} />
                </div>
                <SearchButton />
                <div className="flex min-w-0 shrink-0 items-center gap-2">
                    <FeedbackDialog />
                    <AdminLink />
                    <TeamSwitcher />
                </div>
            </header>
            <MobileServerBar />
        </>
    );
}
