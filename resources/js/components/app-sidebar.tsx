import { Link, router, usePage } from '@inertiajs/react';
import {
    ArrowLeft,
    Check,
    ChevronsUpDown,
    LayoutGrid,
    Plus,
    Users,
} from 'lucide-react';
import { useEffect, useMemo } from 'react';
import AppLogo from '@/components/app-logo';
import { NavServers } from '@/components/nav-servers';
import { NavUser } from '@/components/nav-user';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import {
    Sidebar,
    SidebarContent,
    SidebarFooter,
    SidebarGroup,
    SidebarGroupLabel,
    SidebarHeader,
    SidebarMenu,
    SidebarMenuButton,
    SidebarMenuItem,
    useSidebar,
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { useIsMobile } from '@/hooks/use-mobile';
import { usePermissions } from '@/hooks/use-permissions';
import { useTranslation } from '@/hooks/use-translation';
import {
    activeTab,
    navLevelDot,
    navLevelRank,
    serverSections,
    switchHref,
    teamSections,
    useCurrentServer,
    useNavServers,
} from '@/lib/server-nav';
import type { NavLevel, NavServer, ServerSection } from '@/lib/server-nav';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import { create as createServer } from '@/routes/servers';

declare const __APP_VERSION__: string;

const labelClass =
    'mb-0.5 h-6 px-2.5 text-xs font-medium text-sidebar-foreground/50';

const itemClass =
    'h-8 gap-2.5 rounded-lg px-2.5 font-medium text-sidebar-foreground/70 transition-colors hover:text-sidebar-foreground data-[active=true]:bg-card data-[active=true]:text-foreground data-[active=true]:shadow-xs data-[active=true]:ring-1 data-[active=true]:ring-sidebar-border dark:data-[active=true]:bg-sidebar-accent [&[data-active=true]>svg]:text-primary [&>svg]:size-4 [&>svg]:text-sidebar-foreground/50';

function isTyping(target: EventTarget | null): boolean {
    const element = target as HTMLElement | null;

    return (
        !!element &&
        (element.isContentEditable ||
            ['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName))
    );
}

/** "[" and "]" step through the servers and keep the open tool. */
function useServerStepKeys(
    server: NavServer | null,
    currentTab: string | null,
) {
    const { can } = usePermissions();
    const servers = useNavServers();

    useEffect(() => {
        if (!server) {
            return;
        }

        const onKey = (event: KeyboardEvent) => {
            if (
                (event.key !== '[' && event.key !== ']') ||
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                isTyping(event.target)
            ) {
                return;
            }

            const index = servers.findIndex((s) => s.id === server.id);
            const step = event.key === ']' ? 1 : -1;
            const next =
                servers[(index + step + servers.length) % servers.length];

            if (next && next.id !== server.id) {
                event.preventDefault();
                router.visit(switchHref(next, currentTab, can));
            }
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [servers, server, currentTab, can]);
}

/**
 * What the sidebar is about: the whole team or one server. Switching here keeps the open tool when
 * the other server has it.
 */
function ScopeSwitcher({
    server,
    currentTab,
}: {
    server: NavServer | null;
    currentTab: string | null;
}) {
    const { t } = useTranslation();
    const { can } = usePermissions();
    const { state } = useSidebar();
    const isMobile = useIsMobile();
    const servers = useNavServers();

    const attention = servers.filter(
        (item) => item.level === 'offline' || item.level === 'warning',
    ).length;
    const worst = servers.reduce<NavLevel>(
        (level, item) =>
            navLevelRank[item.level] > navLevelRank[level] ? item.level : level,
        'ok',
    );

    const levelLabel: Record<NavLevel, string> = {
        ok: t('Online'),
        warning: t('Needs attention'),
        offline: t('Offline'),
        unknown: t('Not checked yet'),
        maintenance: t('Maintenance'),
    };

    return (
        <SidebarMenu>
            <SidebarMenuItem>
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <SidebarMenuButton
                            size="lg"
                            className="h-12 gap-2.5 rounded-xl border border-sidebar-border bg-card px-2 shadow-xs group-data-[collapsible=icon]:border-0 group-data-[collapsible=icon]:bg-transparent group-data-[collapsible=icon]:shadow-none hover:bg-card data-[state=open]:bg-card"
                            tooltip={{
                                children: server?.name ?? t('Whole team'),
                            }}
                            data-test="scope-switcher"
                        >
                            <span
                                className={cn(
                                    'relative flex size-8 shrink-0 items-center justify-center rounded-lg',
                                    server
                                        ? 'bg-muted text-foreground'
                                        : 'bg-primary/10 text-primary',
                                )}
                            >
                                {server ? (
                                    <span className="text-xs font-semibold uppercase">
                                        {server.name.slice(0, 2)}
                                    </span>
                                ) : (
                                    <Users className="size-4" />
                                )}
                                <span
                                    className={cn(
                                        'absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-card',
                                        navLevelDot[server?.level ?? worst],
                                    )}
                                    aria-hidden
                                />
                            </span>
                            <span className="grid min-w-0 flex-1 text-left leading-tight">
                                <span className="truncate text-sm font-semibold">
                                    {server?.name ?? t('Whole team')}
                                </span>
                                <span className="truncate text-xs text-muted-foreground">
                                    {server
                                        ? (server.host ??
                                          levelLabel[server.level])
                                        : attention > 0
                                          ? `${t('Needs attention')}: ${attention}`
                                          : t(':count servers', {
                                                count: servers.length,
                                            })}
                                </span>
                            </span>
                            <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
                        </SidebarMenuButton>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        className="max-h-[70vh] w-(--radix-dropdown-menu-trigger-width) min-w-64 overflow-y-auto rounded-xl"
                        align="start"
                        side={
                            isMobile || state !== 'collapsed'
                                ? 'bottom'
                                : 'right'
                        }
                    >
                        <DropdownMenuItem asChild>
                            <Link
                                href={dashboard()}
                                className="flex items-center gap-2"
                            >
                                <LayoutGrid className="size-4" />
                                <span className="flex-1">
                                    {t('Whole team')}
                                </span>
                                {!server && <Check className="size-4" />}
                            </Link>
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuLabel className="text-xs font-normal text-muted-foreground">
                            {t('Servers')}
                        </DropdownMenuLabel>
                        {servers.map((other) => (
                            <DropdownMenuItem key={other.id} asChild>
                                <Link
                                    href={switchHref(other, currentTab, can)}
                                    className="flex items-center gap-2"
                                >
                                    <span
                                        className={cn(
                                            'size-2 shrink-0 rounded-full',
                                            navLevelDot[other.level],
                                        )}
                                    />
                                    <span className="flex-1 truncate">
                                        {other.name}
                                    </span>
                                    {other.id === server?.id && (
                                        <Check className="size-4" />
                                    )}
                                </Link>
                            </DropdownMenuItem>
                        ))}
                        {can('servers.edit') && (
                            <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem asChild>
                                    <Link
                                        href={createServer()}
                                        className="flex items-center gap-2"
                                    >
                                        <Plus className="size-4" />
                                        {t('Add server')}
                                    </Link>
                                </DropdownMenuItem>
                            </>
                        )}
                        {server && servers.length > 1 && (
                            <p className="px-2 pt-1.5 pb-1 text-[11px] text-muted-foreground">
                                <kbd className="rounded border px-1 font-mono">
                                    [
                                </kbd>{' '}
                                <kbd className="rounded border px-1 font-mono">
                                    ]
                                </kbd>{' '}
                                {t('previous / next server')}
                            </p>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            </SidebarMenuItem>
        </SidebarMenu>
    );
}

/** Sections of links; a section with a single link is shown without a heading. */
function SectionNav({
    sections,
    isActive,
}: {
    sections: ServerSection[];
    isActive: (tabId: string, href: string) => boolean;
}) {
    const { t } = useTranslation();

    return sections.map((section) => (
        <SidebarGroup key={section.id} className="px-3 py-0 not-first:mt-3">
            {section.tabs.length > 1 && (
                <SidebarGroupLabel className={labelClass}>
                    {t(section.title)}
                </SidebarGroupLabel>
            )}
            <SidebarMenu className="gap-0.5">
                {section.tabs.map((tab) => (
                    <SidebarMenuItem key={tab.id}>
                        <SidebarMenuButton
                            asChild
                            className={itemClass}
                            isActive={isActive(tab.id, tab.href)}
                            tooltip={{ children: t(tab.title) }}
                        >
                            <Link
                                href={tab.href}
                                prefetch
                                data-test={`nav-${section.id}-${tab.id}`}
                            >
                                <tab.icon />
                                <span>{t(tab.title)}</span>
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                ))}
            </SidebarMenu>
        </SidebarGroup>
    ));
}

/**
 * The sidebar has two modes. For the team it lists the team-wide views and the servers; inside a
 * server it turns into that server's menu, so there is only ever one navigation to read.
 */
export function AppSidebar() {
    const { t } = useTranslation();
    const { can } = usePermissions();
    const { isCurrentUrl } = useCurrentUrl();
    const { url } = usePage();
    const server = useCurrentServer();

    const sections = useMemo(
        () => (server ? serverSections(server, can) : teamSections(can)),
        // can only changes with the team, which reloads the page.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [server],
    );
    const active = server ? activeTab(sections, url) : null;

    useServerStepKeys(server, active?.tab.id ?? null);

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader className="gap-3 p-3 pb-2">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
                <ScopeSwitcher
                    server={server}
                    currentTab={active?.tab.id ?? null}
                />
            </SidebarHeader>

            <SidebarContent className="pt-1 pb-3">
                {server && (
                    <SidebarGroup className="px-3 py-0">
                        <SidebarMenu>
                            <SidebarMenuItem>
                                <SidebarMenuButton
                                    asChild
                                    className="h-7 gap-2 rounded-lg px-2.5 text-xs text-sidebar-foreground/55 hover:text-sidebar-foreground [&>svg]:size-3.5"
                                    tooltip={{
                                        children: t('Back to the team'),
                                    }}
                                >
                                    <Link
                                        href={dashboard()}
                                        prefetch
                                        data-test="nav-back-to-team"
                                    >
                                        <ArrowLeft />
                                        <span>{t('Back to the team')}</span>
                                    </Link>
                                </SidebarMenuButton>
                            </SidebarMenuItem>
                        </SidebarMenu>
                    </SidebarGroup>
                )}

                <SectionNav
                    sections={sections}
                    isActive={(tabId, href) =>
                        server ? active?.tab.id === tabId : isCurrentUrl(href)
                    }
                />

                {!server && <NavServers />}
            </SidebarContent>

            <SidebarFooter className="gap-1.5 p-3 pt-2">
                <NavUser />
                <p className="px-2 text-center text-[11px] text-muted-foreground/60 group-data-[collapsible=icon]:hidden">
                    v{__APP_VERSION__}
                </p>
            </SidebarFooter>
        </Sidebar>
    );
}
