import { Link } from '@inertiajs/react';
import {
    Activity,
    BookOpen,
    ChevronRight,
    Database,
    DatabaseBackup,
    KeyRound,
    LayoutGrid,
    MemoryStick,
    Network,
    ScrollText,
    Search,
    SquareTerminal,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { AndroidAppCard } from '@/components/android-app-card';
import AppLogo from '@/components/app-logo';
import { openCommandPalette } from '@/components/command-palette';
import { NavMain } from '@/components/nav-main';
import { NavServers } from '@/components/nav-servers';
import { NavUser } from '@/components/nav-user';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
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
} from '@/components/ui/sidebar';
import { useCurrentUrl } from '@/hooks/use-current-url';
import { usePermissions } from '@/hooks/use-permissions';
import { useTranslation } from '@/hooks/use-translation';
import { useCurrentServer } from '@/lib/server-nav';
import { dashboard, terminal } from '@/routes';
import { index as backupsIndex } from '@/routes/backups';
import { index as databasesIndex } from '@/routes/databases';
import { index as documentsIndex } from '@/routes/documents';
import { index as logsIndex } from '@/routes/logs';
import { index as metricsIndex } from '@/routes/metrics';
import { index as networkIndex } from '@/routes/network';
import { index as redisIndex } from '@/routes/redis';
import { index as sshKeysIndex } from '@/routes/ssh-keys';
import type { NavItem } from '@/types';

declare const __APP_VERSION__: string;

/** The few places used all day long. */
const mainNavItems: NavItem[] = [
    {
        title: 'Overview',
        href: dashboard(),
        icon: LayoutGrid,
    },
    {
        title: 'Logs',
        permission: 'logs.view',
        href: logsIndex(),
        icon: ScrollText,
    },
    {
        title: 'Terminal',
        permission: 'terminal.edit',
        href: terminal(),
        icon: SquareTerminal,
    },
];

/** Views across all servers of the team; everything about one server lives on the server itself. */
const teamNavItems: NavItem[] = [
    {
        title: 'Metrics',
        permission: 'metrics.view',
        href: metricsIndex(),
        icon: Activity,
    },
    {
        title: 'Network',
        permission: 'metrics.view',
        href: networkIndex(),
        icon: Network,
    },
    {
        title: 'MySQL',
        permission: 'databases.view',
        href: databasesIndex(),
        icon: Database,
    },
    {
        title: 'Redis',
        permission: 'redis.view',
        href: redisIndex(),
        icon: MemoryStick,
    },
    {
        title: 'Backups',
        permission: 'backups.view',
        href: backupsIndex(),
        icon: DatabaseBackup,
    },
    {
        title: 'SSH keys',
        permission: 'ssh_keys.view',
        href: sshKeysIndex(),
        icon: KeyRound,
    },
    {
        title: 'Documentation',
        permission: 'docs.view',
        href: documentsIndex(),
        icon: BookOpen,
    },
];

const TEAM_OPEN_KEY = 'rackatlas.sidebar.team-open';

function SearchButton() {
    const { t } = useTranslation();
    const [isMac, setIsMac] = useState(true);

    useEffect(() => {
        setIsMac(/Mac|iPhone|iPad/.test(navigator.platform));
    }, []);

    return (
        <SidebarMenu className="px-3">
            <SidebarMenuItem>
                <SidebarMenuButton
                    onClick={openCommandPalette}
                    tooltip={{ children: t('Search') }}
                    className="h-8 gap-2.5 rounded-lg border border-sidebar-border bg-background/60 px-2.5 text-sidebar-foreground/60 shadow-xs hover:text-sidebar-foreground [&>svg]:size-4"
                    data-test="sidebar-search"
                >
                    <Search />
                    <span className="flex-1 text-left">{t('Search…')}</span>
                    <kbd className="rounded border bg-muted px-1.5 font-mono text-[10px] text-muted-foreground group-data-[collapsible=icon]:hidden">
                        {isMac ? '⌘K' : 'Ctrl K'}
                    </kbd>
                </SidebarMenuButton>
            </SidebarMenuItem>
        </SidebarMenu>
    );
}

/** The team-wide views, folded away by default so the server list gets the room. */
function TeamNav({ items }: { items: NavItem[] }) {
    const { t } = useTranslation();
    const { isCurrentUrl } = useCurrentUrl();
    const inServer = useCurrentServer() !== null;
    const hasActive =
        !inServer && items.some((item) => isCurrentUrl(item.href));
    const [open, setOpen] = useState(hasActive);

    useEffect(() => {
        try {
            if (localStorage.getItem(TEAM_OPEN_KEY) === '1') {
                setOpen(true);
            }
        } catch {
            // Storage is not available.
        }
    }, []);

    const toggle = (next: boolean) => {
        setOpen(next);

        try {
            localStorage.setItem(TEAM_OPEN_KEY, next ? '1' : '0');
        } catch {
            // Storage is not available.
        }
    };

    return (
        <Collapsible
            open={open || hasActive}
            onOpenChange={toggle}
            className="group/team mt-3"
        >
            <SidebarGroup className="px-3 py-0">
                <SidebarGroupLabel
                    asChild
                    className="mb-0.5 h-6 cursor-pointer px-2.5 text-[11px] font-semibold tracking-wider text-sidebar-foreground/50 uppercase hover:text-sidebar-foreground"
                >
                    <CollapsibleTrigger>
                        {t('Whole team')}
                        <ChevronRight className="ml-auto transition-transform group-data-[state=open]/team:rotate-90" />
                    </CollapsibleTrigger>
                </SidebarGroupLabel>
                <CollapsibleContent>
                    <NavMain
                        items={items.map((item) => ({
                            ...item,
                            isActive: !inServer && isCurrentUrl(item.href),
                        }))}
                        label=""
                        bare
                    />
                </CollapsibleContent>
            </SidebarGroup>
        </Collapsible>
    );
}

export function AppSidebar() {
    const { can } = usePermissions();
    const { isCurrentUrl } = useCurrentUrl();
    const inServer = useCurrentServer() !== null;

    const allowed = (items: NavItem[]) =>
        items.filter((item) => !item.permission || can(item.permission));

    // Inside a server the tool pages share their address with the team-wide ones; the server is active then.
    const mainItems = allowed(mainNavItems).map((item) => ({
        ...item,
        isActive: !inServer && isCurrentUrl(item.href),
    }));
    const teamItems = allowed(teamNavItems);

    return (
        <Sidebar collapsible="icon" variant="inset">
            <SidebarHeader className="gap-2 p-3 pb-1">
                <SidebarMenu>
                    <SidebarMenuItem>
                        <SidebarMenuButton size="lg" asChild>
                            <Link href={dashboard()} prefetch>
                                <AppLogo />
                            </Link>
                        </SidebarMenuButton>
                    </SidebarMenuItem>
                </SidebarMenu>
            </SidebarHeader>

            <SidebarContent className="pt-1">
                <SearchButton />
                <NavMain items={mainItems} label="" />
                <NavServers />
                {teamItems.length > 0 && <TeamNav items={teamItems} />}
            </SidebarContent>

            <SidebarFooter className="gap-1.5 p-3 pt-2">
                <AndroidAppCard />
                <NavUser />
                <p className="px-2 text-center text-xs text-muted-foreground/70 group-data-[collapsible=icon]:hidden [@media(max-height:760px)]:hidden">
                    v{__APP_VERSION__}
                </p>
            </SidebarFooter>
        </Sidebar>
    );
}
