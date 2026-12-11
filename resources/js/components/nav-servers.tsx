import { Link } from '@inertiajs/react';
import {
    ChevronRight,
    Database,
    MemoryStick,
    Plus,
    Server,
    Star,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    SidebarGroup,
    SidebarGroupAction,
    SidebarGroupLabel,
    SidebarInput,
    SidebarMenu,
    SidebarMenuAction,
    SidebarMenuButton,
    SidebarMenuItem,
} from '@/components/ui/sidebar';
import { usePermissions } from '@/hooks/use-permissions';
import { useTranslation } from '@/hooks/use-translation';
import {
    navLevelDot,
    navLevelRank,
    serverSections,
    useCurrentServer,
    useNavServers,
} from '@/lib/server-nav';
import type { NavServer } from '@/lib/server-nav';
import { dotClass } from '@/lib/server-colors';
import { cn } from '@/lib/utils';
import { create as createServer } from '@/routes/servers';

/** Below this the servers are listed plainly, without groups, pins or a filter. */
const GROUP_FROM = 10;
const RECENT_LIMIT = 5;
const PINNED_KEY = 'rackatlas.sidebar.pinned';
const RECENT_KEY = 'rackatlas.sidebar.recent';
const GROUPS_KEY = 'rackatlas.sidebar.open-groups';
const NO_CATEGORY = 'none';

const typeIcon = {
    server: Server,
    mysql: Database,
    redis: MemoryStick,
};

const labelClass =
    'mb-0.5 h-6 px-2.5 text-xs font-medium text-sidebar-foreground/50';

function readIds(key: string): number[] {
    try {
        const value = JSON.parse(localStorage.getItem(key) ?? '[]');

        return Array.isArray(value) ? value.filter(Number.isInteger) : [];
    } catch {
        return [];
    }
}

function readStrings(key: string): string[] {
    try {
        const value = JSON.parse(localStorage.getItem(key) ?? '[]');

        return Array.isArray(value) ? value.map(String) : [];
    } catch {
        return [];
    }
}

function write(key: string, value: unknown): void {
    try {
        localStorage.setItem(key, JSON.stringify(value));
    } catch {
        // Storage is not available: the sidebar just forgets it.
    }
}

const needsAttention = (server: NavServer) =>
    server.level === 'offline' || server.level === 'warning';

function ServerItem({
    server,
    active,
    pinned,
    onTogglePin,
}: {
    server: NavServer;
    active: boolean;
    pinned: boolean | null;
    onTogglePin: (id: number) => void;
}) {
    const { t } = useTranslation();
    const { can } = usePermissions();
    const Icon = typeIcon[server.type];
    const href = serverSections(server, can)[0]?.tabs[0]?.href ?? '#';

    return (
        <SidebarMenuItem>
            <SidebarMenuButton
                asChild
                isActive={active}
                tooltip={{ children: server.name }}
                className="h-7 gap-2.5 rounded-lg px-2.5 text-sidebar-foreground/80 hover:text-sidebar-foreground data-[active=true]:bg-card data-[active=true]:font-medium data-[active=true]:text-foreground data-[active=true]:shadow-xs data-[active=true]:ring-1 data-[active=true]:ring-sidebar-border dark:data-[active=true]:bg-sidebar-accent"
            >
                <Link href={href} prefetch data-test="sidebar-server-link">
                    <span className="relative flex size-4 shrink-0 items-center justify-center">
                        <Icon className="size-4 opacity-40" />
                        <span
                            className={cn(
                                'absolute -right-0.5 -bottom-0.5 size-2 rounded-full ring-2 ring-sidebar',
                                navLevelDot[server.level],
                            )}
                            aria-hidden
                        />
                    </span>
                    <span className="flex-1 truncate">{server.name}</span>
                    {server.problems > 0 && (
                        <span className="text-xs font-medium text-red-600 tabular-nums group-hover/menu-item:hidden dark:text-red-400">
                            {server.problems}
                        </span>
                    )}
                </Link>
            </SidebarMenuButton>
            {pinned !== null && (
                <SidebarMenuAction
                    showOnHover={!pinned}
                    onClick={() => onTogglePin(server.id)}
                    title={pinned ? t('Unpin') : t('Pin to the top')}
                    className="top-1"
                >
                    <Star
                        className={cn(
                            'size-3.5!',
                            pinned
                                ? 'fill-amber-400 text-amber-400'
                                : 'text-sidebar-foreground/40',
                        )}
                    />
                </SidebarMenuAction>
            )}
        </SidebarMenuItem>
    );
}

/** A short list with a heading, e.g. the pinned servers. */
function Section({
    title,
    count,
    children,
}: {
    title: string;
    count?: number;
    children: React.ReactNode;
}) {
    return (
        <SidebarGroup className="px-3 py-0 not-first:mt-3">
            <SidebarGroupLabel className={labelClass}>
                {title}
                {count !== undefined && (
                    <span className="ml-1.5 font-normal tabular-nums">
                        {count}
                    </span>
                )}
            </SidebarGroupLabel>
            <SidebarMenu className="gap-0">{children}</SidebarMenu>
        </SidebarGroup>
    );
}

/**
 * The servers of the team, the way into everything about one of them. With many servers the top
 * shows only what matters now (problems, pinned or recent ones) and the rest waits, grouped by
 * category, in a list that is folded away.
 */
export function NavServers() {
    const { t } = useTranslation();
    const { can } = usePermissions();
    const servers = useNavServers();
    const current = useCurrentServer();
    const [filter, setFilter] = useState('');
    const [pinned, setPinned] = useState<number[]>([]);
    const [recent, setRecent] = useState<number[]>([]);
    const [openGroups, setOpenGroups] = useState<string[]>([]);
    const many = servers.length >= GROUP_FROM;

    useEffect(() => {
        setPinned(readIds(PINNED_KEY));
        setRecent(readIds(RECENT_KEY));
        setOpenGroups(readStrings(GROUPS_KEY));
    }, []);

    // Remember the servers opened lately, the newest first.
    useEffect(() => {
        if (!current) {
            return;
        }

        setRecent((previous) => {
            const next = [
                current.id,
                ...previous.filter((id) => id !== current.id),
            ].slice(0, RECENT_LIMIT + 1);
            write(RECENT_KEY, next);

            return next;
        });
    }, [current?.id]);

    const togglePin = (id: number) => {
        const next = pinned.includes(id)
            ? pinned.filter((other) => other !== id)
            : [...pinned, id];
        setPinned(next);
        write(PINNED_KEY, next);
    };

    const toggleGroup = (key: string, open: boolean) => {
        const next = open
            ? [...openGroups, key]
            : openGroups.filter((other) => other !== key);
        setOpenGroups(next);
        write(GROUPS_KEY, next);
    };

    const byId = useMemo(
        () => new Map(servers.map((server) => [server.id, server])),
        [servers],
    );

    const matches = useMemo(() => {
        const needle = filter.trim().toLowerCase();

        return needle === ''
            ? null
            : servers.filter(
                  (server) =>
                      server.name.toLowerCase().includes(needle) ||
                      (server.host ?? '').toLowerCase().includes(needle) ||
                      (server.category?.name ?? '')
                          .toLowerCase()
                          .includes(needle),
              );
    }, [servers, filter]);

    const attention = servers
        .filter(needsAttention)
        .sort((a, b) => navLevelRank[b.level] - navLevelRank[a.level]);
    const pinnedServers = pinned
        .map((id) => byId.get(id))
        .filter((server): server is NavServer => !!server);
    // Recent only stands in while nothing is pinned, and skips the server open right now.
    const recentServers = recent
        .filter((id) => id !== current?.id)
        .map((id) => byId.get(id))
        .filter((server): server is NavServer => !!server)
        .slice(0, RECENT_LIMIT);

    const groups = useMemo(() => {
        const map = new Map<
            string,
            {
                key: string;
                name: string;
                color: string | null;
                servers: NavServer[];
            }
        >();

        for (const server of servers) {
            const key = server.category
                ? String(server.category.id)
                : NO_CATEGORY;

            if (!map.has(key)) {
                map.set(key, {
                    key,
                    name: server.category?.name ?? t('Without category'),
                    color: server.category?.color ?? null,
                    servers: [],
                });
            }

            map.get(key)!.servers.push(server);
        }

        return [...map.values()].sort((a, b) =>
            a.key === NO_CATEGORY
                ? 1
                : b.key === NO_CATEGORY
                  ? -1
                  : a.name.localeCompare(b.name),
        );
        // t only changes with the locale, which reloads the page.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [servers]);

    if (!can('servers.view')) {
        return null;
    }

    const item = (server: NavServer, withPin = true) => (
        <ServerItem
            key={server.id}
            server={server}
            active={current?.id === server.id}
            pinned={many && withPin ? pinned.includes(server.id) : null}
            onTogglePin={togglePin}
        />
    );

    const addAction = can('servers.edit') && (
        <SidebarGroupAction
            asChild
            title={t('Add server')}
            className="top-0.5 right-3"
        >
            <Link href={createServer()} data-test="sidebar-add-server">
                <Plus />
                <span className="sr-only">{t('Add server')}</span>
            </Link>
        </SidebarGroupAction>
    );

    // A handful of servers: one plain list is the clearest.
    if (!many) {
        return (
            <SidebarGroup className="px-3 py-0 not-first:mt-3">
                <SidebarGroupLabel className={labelClass}>
                    {t('Servers')}
                </SidebarGroupLabel>
                {addAction}
                <SidebarMenu className="gap-0">
                    {servers.map((server) => item(server))}
                    {servers.length === 0 && can('servers.edit') && (
                        <SidebarMenuItem>
                            <SidebarMenuButton
                                asChild
                                className="h-8 gap-2.5 rounded-lg px-2.5 text-sidebar-foreground/60"
                            >
                                <Link href={createServer()}>
                                    <Plus className="size-4" />
                                    <span>{t('Add server')}</span>
                                </Link>
                            </SidebarMenuButton>
                        </SidebarMenuItem>
                    )}
                </SidebarMenu>
            </SidebarGroup>
        );
    }

    return (
        <>
            {matches === null && attention.length > 0 && (
                <Section title={t('Needs attention')} count={attention.length}>
                    {attention.map((server) => item(server))}
                </Section>
            )}

            {matches === null &&
                (pinnedServers.length > 0 ? (
                    <Section title={t('Pinned')}>
                        {pinnedServers.map((server) => item(server))}
                    </Section>
                ) : (
                    recentServers.length > 0 && (
                        <Section title={t('Recent')}>
                            {recentServers.map((server) => item(server))}
                        </Section>
                    )
                ))}

            <SidebarGroup className="px-3 py-0 not-first:mt-3">
                <SidebarGroupLabel className={labelClass}>
                    {t('All servers')}
                    <span className="ml-1.5 font-normal tabular-nums">
                        {servers.length}
                    </span>
                </SidebarGroupLabel>
                {addAction}

                <SidebarInput
                    value={filter}
                    onChange={(event) => setFilter(event.target.value)}
                    onKeyDown={(event) => {
                        if (event.key === 'Escape') {
                            setFilter('');
                        }
                    }}
                    placeholder={t('Filter servers')}
                    aria-label={t('Filter servers')}
                    className="mb-1 h-7 group-data-[collapsible=icon]:hidden"
                    data-test="sidebar-server-filter"
                />

                {matches !== null ? (
                    <SidebarMenu className="gap-0">
                        {matches.map((server) => item(server))}
                        {matches.length === 0 && (
                            <p className="px-2.5 py-1 text-xs text-sidebar-foreground/50">
                                {t('No server matches.')}
                            </p>
                        )}
                    </SidebarMenu>
                ) : groups.length === 1 ? (
                    // No categories in use: grouping would only add a level.
                    <SidebarMenu className="gap-0">
                        {servers.map((server) => item(server))}
                    </SidebarMenu>
                ) : (
                    <SidebarMenu className="gap-0">
                        {groups.map((group) => {
                            const open =
                                openGroups.includes(group.key) ||
                                group.servers.some(
                                    (server) => server.id === current?.id,
                                );
                            const bad = group.servers.filter(needsAttention);

                            return (
                                <Collapsible
                                    key={group.key}
                                    open={open}
                                    onOpenChange={(next) =>
                                        toggleGroup(group.key, next)
                                    }
                                    className="group/category"
                                >
                                    <SidebarMenuItem>
                                        <CollapsibleTrigger asChild>
                                            <SidebarMenuButton
                                                className="h-7 gap-2 rounded-lg px-2.5 text-sidebar-foreground/70 hover:text-sidebar-foreground"
                                                tooltip={{
                                                    children: group.name,
                                                }}
                                                data-test="sidebar-category"
                                            >
                                                <ChevronRight className="size-3.5! transition-transform group-data-[state=open]/category:rotate-90" />
                                                <span
                                                    className={cn(
                                                        'size-2 shrink-0 rounded-full',
                                                        group.color
                                                            ? dotClass(
                                                                  group.color,
                                                              )
                                                            : 'bg-sidebar-foreground/20',
                                                    )}
                                                />
                                                <span className="flex-1 truncate">
                                                    {group.name}
                                                </span>
                                                {bad.length > 0 && (
                                                    <span
                                                        className="size-1.5 rounded-full bg-red-500"
                                                        title={t(
                                                            'Needs attention',
                                                        )}
                                                    />
                                                )}
                                                <span className="text-xs text-sidebar-foreground/50 tabular-nums">
                                                    {group.servers.length}
                                                </span>
                                            </SidebarMenuButton>
                                        </CollapsibleTrigger>
                                    </SidebarMenuItem>
                                    <CollapsibleContent className="ml-3 border-l border-sidebar-border pl-1">
                                        {group.servers.map((server) =>
                                            item(server),
                                        )}
                                    </CollapsibleContent>
                                </Collapsible>
                            );
                        })}
                    </SidebarMenu>
                )}
            </SidebarGroup>
        </>
    );
}
