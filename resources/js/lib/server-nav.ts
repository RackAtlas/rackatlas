import { usePage } from '@inertiajs/react';
import {
    Activity,
    BookOpen,
    CalendarClock,
    Container,
    Database,
    DatabaseBackup,
    FolderTree,
    HeartPulse,
    Globe,
    KeyRound,
    LayoutGrid,
    Layers,
    Megaphone,
    MemoryStick,
    Network,
    PackageCheck,
    ScrollText,
    Server,
    Settings2,
    ShieldCheck,
    UserCog,
    Wrench,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { toUrl } from '@/lib/utils';
import { dashboard } from '@/routes';
import { index as applicationsIndex } from '@/routes/applications';
import { index as backupsIndex } from '@/routes/backups';
import { index as cronIndex } from '@/routes/cron';
import {
    index as databasesIndex,
    show as databaseShow,
} from '@/routes/databases';
import { index as dockerIndex } from '@/routes/docker';
import { index as documentsIndex } from '@/routes/documents';
import { index as filesIndex } from '@/routes/files';
import { index as firewallIndex } from '@/routes/firewall';
import { index as logsIndex } from '@/routes/logs';
import { index as metricsIndex } from '@/routes/metrics';
import { index as monitorsIndex } from '@/routes/monitors';
import { index as networkIndex } from '@/routes/network';
import { index as nginxIndex } from '@/routes/nginx';
import { index as redisIndex } from '@/routes/redis';
import { index as serverUsersIndex } from '@/routes/server-users';
import {
    edit as serverEdit,
    index as serversIndex,
    show as serverShow,
} from '@/routes/servers';
import { show as agentShow } from '@/routes/servers/agent';
import { index as sshKeysIndex } from '@/routes/ssh-keys';
import { index as statusPagesIndex } from '@/routes/status-pages';
import { index as updatesIndex } from '@/routes/updates';

export type NavLevel =
    | 'ok'
    | 'warning'
    | 'offline'
    | 'unknown'
    | 'maintenance';

/** A server as the shared `navServers` prop describes it. */
export type NavServer = {
    id: number;
    name: string;
    type: 'server' | 'mysql' | 'redis';
    host: string | null;
    level: NavLevel;
    problems: number;
    category: { id: number; name: string; color: string | null } | null;
    ssh: boolean;
    agent: boolean;
    docker: boolean;
};

export type ServerTab = {
    id: string;
    title: string;
    icon: LucideIcon;
    href: string;
    /** Further paths that belong to this tab, e.g. the edit form under settings. */
    alsoMatches?: string[];
};

export type ServerSection = {
    id: string;
    title: string;
    icon: LucideIcon;
    tabs: ServerTab[];
    /** The sidebar shows the links of this section without a heading. */
    untitled?: boolean;
};

export const navLevelDot: Record<NavLevel, string> = {
    ok: 'bg-emerald-500',
    warning: 'bg-amber-500',
    offline: 'bg-red-500',
    unknown: 'bg-zinc-400',
    maintenance: 'bg-sky-500',
};

/** Worst first, so a server that needs attention sorts to the top. */
export const navLevelRank: Record<NavLevel, number> = {
    offline: 4,
    warning: 3,
    unknown: 2,
    maintenance: 1,
    ok: 0,
};

export function useNavServers(): NavServer[] {
    return usePage<{ navServers?: NavServer[] }>().props.navServers ?? [];
}

/** Paths of the tools that work on one server picked with ?server=. */
const SERVER_TOOL_PATHS = [
    '/app/metrics',
    '/app/network',
    '/app/nginx',
    '/app/logs',
    '/app/applications',
    '/app/docker',
    '/app/cron',
    '/app/files',
    '/app/firewall',
    '/app/updates',
    '/app/server-users',
    '/app/redis',
];

/**
 * Which server the current page is about, if any: the server pages carry it in the path, the tools
 * in the ?server= query.
 */
export function serverIdFromUrl(url: string): number | null {
    const parsed = new URL(url, 'http://localhost');
    const path = parsed.pathname.replace(/\/$/, '');
    const inPath = path.match(
        /^\/app\/(?:servers|databases)\/(\d+)(?:\/(?:edit|agent))?$/,
    );

    if (inPath) {
        return Number(inPath[1]);
    }

    const query = parsed.searchParams.get('server');

    if (SERVER_TOOL_PATHS.includes(path) && query && /^\d+$/.test(query)) {
        return Number(query);
    }

    return null;
}

/** The server the current page is about, as listed in the sidebar. */
export function useCurrentServer(): NavServer | null {
    const { url } = usePage();
    const servers = useNavServers();
    const id = serverIdFromUrl(url);

    return id === null ? null : (servers.find((s) => s.id === id) ?? null);
}

/**
 * The tabs of one server, grouped into a few sections so the header stays short. Tools that cannot
 * work for the server (no SSH login, no Docker) or that the member may not use are left out.
 */
export function serverSections(
    server: NavServer,
    can: (ability: string) => boolean,
): ServerSection[] {
    const query = { query: { server: server.id } };
    const tab = (
        permission: string | null,
        available: boolean,
        item: ServerTab,
    ): ServerTab[] =>
        available && (permission === null || can(permission)) ? [item] : [];

    if (server.type === 'mysql') {
        return [
            {
                id: 'overview',
                title: 'Overview',
                icon: Database,
                tabs: [
                    {
                        id: 'overview',
                        title: 'Overview',
                        icon: Database,
                        href: toUrl(databaseShow(server.id)),
                    },
                ],
            },
            settingsSection(server, can),
        ].filter((section) => section.tabs.length > 0);
    }

    if (server.type === 'redis') {
        return [
            {
                id: 'overview',
                title: 'Overview',
                icon: MemoryStick,
                tabs: [
                    {
                        id: 'overview',
                        title: 'Overview',
                        icon: MemoryStick,
                        href: toUrl(redisIndex(query)),
                    },
                ],
            },
            settingsSection(server, can),
        ].filter((section) => section.tabs.length > 0);
    }

    const sections: ServerSection[] = [
        {
            id: 'overview',
            title: 'Overview',
            icon: LayoutGrid,
            tabs: [
                {
                    id: 'overview',
                    title: 'Overview',
                    icon: LayoutGrid,
                    href: toUrl(serverShow(server.id)),
                },
            ],
        },
        {
            id: 'monitoring',
            title: 'Monitoring',
            icon: Activity,
            tabs: [
                ...tab('metrics.view', server.agent, {
                    id: 'nginx',
                    title: 'Nginx',
                    icon: Globe,
                    href: toUrl(nginxIndex(query)),
                }),
                ...tab('logs.view', true, {
                    id: 'logs',
                    title: 'Logs',
                    icon: ScrollText,
                    href: toUrl(logsIndex(query)),
                }),
            ],
        },
        {
            id: 'services',
            title: 'Services',
            icon: Layers,
            tabs: [
                ...tab('applications.view', true, {
                    id: 'applications',
                    title: 'Applications',
                    icon: Layers,
                    href: toUrl(applicationsIndex(query)),
                }),
                ...tab('docker.view', server.docker, {
                    id: 'docker',
                    title: 'Docker',
                    icon: Container,
                    href: toUrl(dockerIndex(query)),
                }),
                ...tab('cron.view', server.ssh, {
                    id: 'cron',
                    title: 'Cron and timers',
                    icon: CalendarClock,
                    href: toUrl(cronIndex(query)),
                }),
            ],
        },
        {
            id: 'access',
            title: 'Files',
            icon: FolderTree,
            tabs: [
                ...tab('files.view', server.ssh, {
                    id: 'files',
                    title: 'Files',
                    icon: FolderTree,
                    href: toUrl(filesIndex(query)),
                }),
            ],
        },
        {
            id: 'security',
            title: 'Security',
            icon: ShieldCheck,
            tabs: [
                ...tab('firewall.view', server.ssh, {
                    id: 'firewall',
                    title: 'Firewall',
                    icon: ShieldCheck,
                    href: toUrl(firewallIndex(query)),
                }),
                ...tab('updates.view', server.ssh, {
                    id: 'updates',
                    title: 'Updates',
                    icon: PackageCheck,
                    href: toUrl(updatesIndex(query)),
                }),
                ...tab('server_users.view', server.ssh, {
                    id: 'server-users',
                    title: 'Server users',
                    icon: UserCog,
                    href: toUrl(serverUsersIndex(query)),
                }),
            ],
        },
        settingsSection(server, can),
    ];

    return sections.filter((section) => section.tabs.length > 0);
}

function settingsSection(
    server: NavServer,
    can: (ability: string) => boolean,
): ServerSection {
    const tabs: ServerTab[] = [];

    if (can('servers.edit')) {
        tabs.push({
            id: 'settings',
            title: 'Settings',
            icon: Settings2,
            href: toUrl(serverEdit(server.id)),
        });

        if (server.type === 'server') {
            tabs.push({
                id: 'agent',
                title: 'Agent',
                icon: Activity,
                href: toUrl(agentShow(server.id)),
            });
        }
    }

    return { id: 'settings', title: 'Settings', icon: Settings2, tabs };
}

/**
 * The team-wide views, grouped the same way as the tools of one server: what is watched, the data
 * kept, and the tools that reach into the servers. Items the member may not use are left out.
 */
export function teamSections(
    can: (ability: string) => boolean,
): ServerSection[] {
    const item = (permission: string | null, tab: ServerTab): ServerTab[] =>
        permission === null || can(permission) ? [tab] : [];

    const sections: ServerSection[] = [
        {
            id: 'overview',
            title: 'Overview',
            icon: LayoutGrid,
            untitled: true,
            tabs: [
                ...item(null, {
                    id: 'overview',
                    title: 'Overview',
                    icon: LayoutGrid,
                    href: toUrl(dashboard()),
                }),
                ...item('servers.view', {
                    id: 'servers',
                    title: 'Servers',
                    icon: Server,
                    href: toUrl(serversIndex()),
                }),
            ],
        },
        {
            id: 'monitoring',
            title: 'Monitoring',
            icon: Activity,
            tabs: [
                ...item('metrics.view', {
                    id: 'metrics',
                    title: 'Metrics',
                    icon: Activity,
                    href: toUrl(metricsIndex()),
                }),
                ...item('metrics.view', {
                    id: 'network',
                    title: 'Network',
                    icon: Network,
                    href: toUrl(networkIndex()),
                }),
                ...item('metrics.view', {
                    id: 'nginx',
                    title: 'Nginx',
                    icon: Globe,
                    href: toUrl(nginxIndex()),
                }),
                ...item('logs.view', {
                    id: 'logs',
                    title: 'Logs',
                    icon: ScrollText,
                    href: toUrl(logsIndex()),
                }),
            ],
        },
        {
            id: 'availability',
            title: 'Availability',
            icon: HeartPulse,
            tabs: [
                ...item('monitors.view', {
                    id: 'monitors',
                    title: 'Monitors',
                    icon: HeartPulse,
                    href: toUrl(monitorsIndex()),
                }),
                ...item('monitors.view', {
                    id: 'status-pages',
                    title: 'Status pages',
                    icon: Megaphone,
                    href: toUrl(statusPagesIndex()),
                }),
            ],
        },
        {
            id: 'data',
            title: 'Data',
            icon: Database,
            tabs: [
                ...item('databases.view', {
                    id: 'mysql',
                    title: 'MySQL',
                    icon: Database,
                    href: toUrl(databasesIndex()),
                }),
                ...item('redis.view', {
                    id: 'redis',
                    title: 'Redis',
                    icon: MemoryStick,
                    href: toUrl(redisIndex()),
                }),
                ...item('backups.view', {
                    id: 'backups',
                    title: 'Backups',
                    icon: DatabaseBackup,
                    href: toUrl(backupsIndex()),
                }),
            ],
        },
        {
            id: 'tools',
            title: 'Tools',
            icon: Wrench,
            tabs: [
                ...item('ssh_keys.view', {
                    id: 'ssh-keys',
                    title: 'SSH keys',
                    icon: KeyRound,
                    href: toUrl(sshKeysIndex()),
                }),
                ...item('docs.view', {
                    id: 'documents',
                    title: 'Documentation',
                    icon: BookOpen,
                    href: toUrl(documentsIndex()),
                }),
            ],
        },
    ];

    return sections.filter((section) => section.tabs.length > 0);
}

function pathOf(url: string): string {
    return new URL(url, 'http://localhost').pathname.replace(/\/$/, '');
}

/** The section and tab the current address belongs to. */
export function activeTab(
    sections: ServerSection[],
    url: string,
): { section: ServerSection; tab: ServerTab } | null {
    const path = pathOf(url);

    for (const section of sections) {
        for (const tab of section.tabs) {
            if (
                pathOf(tab.href) === path ||
                tab.alsoMatches?.includes(path)
            ) {
                return { section, tab };
            }
        }
    }

    return null;
}

/**
 * Where to go when switching to another server: the same tool if the other server has it,
 * otherwise its overview.
 */
export function switchHref(
    target: NavServer,
    currentTabId: string | null,
    can: (ability: string) => boolean,
): string {
    const sections = serverSections(target, can);
    const tabs = sections.flatMap((section) => section.tabs);

    return (
        tabs.find((tab) => tab.id === currentTabId)?.href ??
        tabs[0]?.href ??
        toUrl(serverShow(target.id))
    );
}
