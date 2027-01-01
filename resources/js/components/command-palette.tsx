import { router, usePage } from '@inertiajs/react';
import {
    Activity,
    BookOpen,
    CornerDownLeft,
    Database,
    DatabaseBackup,
    KeyRound,
    LayoutGrid,
    Megaphone,
    MemoryStick,
    Network,
    Globe,
    HeartPulse,
    Plus,
    ScrollText,
    Search,
    Server,
    Settings,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { permissionChecker, usePermissions } from '@/hooks/use-permissions';
import { useTranslation } from '@/hooks/use-translation';
import {
    navLevelDot,
    serverSections,
    useCurrentServer,
    useNavServers,
} from '@/lib/server-nav';
import type { NavLevel, NavServer } from '@/lib/server-nav';
import { selectTeam } from '@/lib/team';
import { cn, toUrl } from '@/lib/utils';
import { dashboard, otherTeamServers } from '@/routes';
import { index as backupsIndex } from '@/routes/backups';
import { index as databasesIndex } from '@/routes/databases';
import { index as documentsIndex } from '@/routes/documents';
import { index as logsIndex } from '@/routes/logs';
import { index as metricsIndex } from '@/routes/metrics';
import { index as monitorsIndex } from '@/routes/monitors';
import { index as networkIndex } from '@/routes/network';
import { index as nginxIndex } from '@/routes/nginx';
import { edit as editProfile } from '@/routes/profile';
import { index as redisIndex } from '@/routes/redis';
import { create as createServer } from '@/routes/servers';
import { index as statusPagesIndex } from '@/routes/status-pages';
import { index as sshKeysIndex } from '@/routes/ssh-keys';
import type { PermissionLevel, SharedTeam } from '@/types';

const OPEN_EVENT = 'rackatlas:command-palette';

/** Open the palette from anywhere, e.g. the search button in the sidebar. */
export function openCommandPalette(): void {
    window.dispatchEvent(new Event(OPEN_EVENT));
}

type Command = {
    id: string;
    group: string;
    label: string;
    hint?: string;
    icon: LucideIcon;
    level?: NavLevel;
    href: string;
    /** Extra words that should find the command. */
    keywords: string;
    /** Only listed once something is typed, so the empty list stays short. */
    onlyWhenSearching?: boolean;
    /** Set for a server of another team, which is switched to before going there. */
    teamId?: number;
};

type OtherTeam = {
    id: number;
    name: string;
    permissions: Record<string, PermissionLevel>;
    servers: NavServer[];
};

const LIMIT = 60;

/** A server itself and one command for each of its further tools. */
function commandsOfServer(
    server: NavServer,
    can: (ability: string) => boolean,
    t: (key: string) => string,
    groups: { server: string; tools: string },
): Command[] {
    const tabs = serverSections(server, can).flatMap((section) => section.tabs);
    const words = `${server.host ?? ''} ${server.category?.name ?? ''} ${server.type}`;

    return [
        {
            id: `server-${server.id}`,
            group: groups.server,
            label: server.name,
            hint: server.host ?? undefined,
            icon: Server,
            level: server.level,
            href: tabs[0]?.href ?? '#',
            keywords: words,
        },
        ...tabs.slice(1).map((tab) => ({
            id: `server-${server.id}-${tab.id}`,
            group: groups.tools,
            label: `${server.name} › ${t(tab.title)}`,
            icon: tab.icon,
            href: tab.href,
            keywords: `${words} ${tab.id} ${tab.title}`,
        })),
    ];
}

function normalize(text: string): string {
    return text
        .toLowerCase()
        .normalize('NFD')
        .replace(/[̀-ͯ]/g, '');
}

function matches(command: Command, tokens: string[]): number {
    const label = normalize(command.label);
    const haystack = `${label} ${normalize(command.hint ?? '')} ${normalize(command.keywords)}`;

    if (!tokens.every((token) => haystack.includes(token))) {
        return -1;
    }

    // A label that starts with what was typed is the most likely target.
    return label.startsWith(tokens[0] ?? '') ? 2 : 1;
}

function isTyping(target: EventTarget | null): boolean {
    const element = target as HTMLElement | null;

    return (
        !!element &&
        (element.isContentEditable ||
            ['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName))
    );
}

/**
 * Jump anywhere with the keyboard: Ctrl/⌘ K or "/" opens it, typing narrows it down
 * ("web docker", "db logs"), Enter goes there.
 */
export function CommandPalette() {
    const { t } = useTranslation();
    const { can } = usePermissions();
    const servers = useNavServers();
    const current = useCurrentServer();
    const [open, setOpen] = useState(false);
    const [query, setQuery] = useState('');
    const [selected, setSelected] = useState(0);
    const [otherTeams, setOtherTeams] = useState<OtherTeam[]>([]);
    const { teams, currentTeam } = usePage<{
        teams: SharedTeam[];
        currentTeam: SharedTeam | null;
    }>().props;
    const listRef = useRef<HTMLUListElement>(null);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (
                (event.key === 'k' || event.key === 'K') &&
                (event.metaKey || event.ctrlKey)
            ) {
                event.preventDefault();
                setOpen((value) => !value);
            } else if (
                event.key === '/' &&
                !event.metaKey &&
                !event.ctrlKey &&
                !isTyping(event.target)
            ) {
                event.preventDefault();
                setOpen(true);
            }
        };
        const onOpen = () => setOpen(true);

        window.addEventListener('keydown', onKey);
        window.addEventListener(OPEN_EVENT, onOpen);

        return () => {
            window.removeEventListener('keydown', onKey);
            window.removeEventListener(OPEN_EVENT, onOpen);
        };
    }, []);

    useEffect(() => {
        if (open) {
            setQuery('');
            setSelected(0);
        }
    }, [open]);

    const hasOtherTeams = teams.length > 1;

    useEffect(() => {
        if (!open || !hasOtherTeams) {
            return;
        }

        const controller = new AbortController();

        fetch(otherTeamServers.url(), {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then((response) => (response.ok ? response.json() : null))
            .then((data: { teams: OtherTeam[] } | null) => {
                if (data) {
                    setOtherTeams(data.teams);
                }
            })
            // Without them the palette still searches the current team.
            .catch(() => {});

        return () => controller.abort();
    }, [open, hasOtherTeams, currentTeam?.id]);

    const commands = useMemo<Command[]>(() => {
        const pages: (Omit<Command, 'group' | 'keywords'> & {
            permission?: string;
            keywords?: string;
        })[] = [
            {
                id: 'overview',
                label: t('Overview'),
                icon: LayoutGrid,
                href: toUrl(dashboard()),
                keywords: 'dashboard home',
            },
            {
                id: 'logs',
                label: t('Logs'),
                icon: ScrollText,
                href: toUrl(logsIndex()),
                permission: 'logs.view',
                keywords: 'errors journal',
            },
            {
                id: 'metrics',
                label: t('Metrics'),
                icon: Activity,
                href: toUrl(metricsIndex()),
                permission: 'metrics.view',
                keywords: 'cpu ram disk',
            },
            {
                id: 'network',
                label: t('Network'),
                icon: Network,
                href: toUrl(networkIndex()),
                permission: 'metrics.view',
            },
            {
                id: 'nginx',
                label: 'Nginx',
                icon: Globe,
                href: toUrl(nginxIndex()),
                permission: 'metrics.view',
                keywords: 'web traffic requests access log',
            },
            {
                id: 'monitors',
                label: t('Monitors'),
                icon: HeartPulse,
                href: toUrl(monitorsIndex()),
                permission: 'monitors.view',
                keywords: 'uptime availability ping port curl',
            },
            {
                id: 'status-pages',
                label: t('Status pages'),
                icon: Megaphone,
                href: toUrl(statusPagesIndex()),
                permission: 'monitors.view',
                keywords: 'public uptime',
            },
            {
                id: 'mysql',
                label: t('MySQL'),
                icon: Database,
                href: toUrl(databasesIndex()),
                permission: 'databases.view',
            },
            {
                id: 'redis',
                label: t('Redis'),
                icon: MemoryStick,
                href: toUrl(redisIndex()),
                permission: 'redis.view',
            },
            {
                id: 'backups',
                label: t('Backups'),
                icon: DatabaseBackup,
                href: toUrl(backupsIndex()),
                permission: 'backups.view',
            },
            {
                id: 'ssh-keys',
                label: t('SSH keys'),
                icon: KeyRound,
                href: toUrl(sshKeysIndex()),
                permission: 'ssh_keys.view',
            },
            {
                id: 'docs',
                label: t('Documentation'),
                icon: BookOpen,
                href: toUrl(documentsIndex()),
                permission: 'docs.view',
            },
            {
                id: 'add-server',
                label: t('Add server'),
                icon: Plus,
                href: toUrl(createServer()),
                permission: 'servers.edit',
                keywords: 'new create',
            },
            {
                id: 'profile',
                label: t('Settings'),
                icon: Settings,
                href: toUrl(editProfile()),
                keywords: 'profile account password',
            },
        ];

        const pageCommands: Command[] = pages
            .filter((page) => !page.permission || can(page.permission))
            .map(({ permission: _permission, keywords, ...page }) => ({
                ...page,
                group: t('Go to'),
                keywords: keywords ?? '',
            }));

        // The server being looked at comes first, its tools are listed even without typing.
        const ordered = current
            ? [current, ...servers.filter((s) => s.id !== current.id)]
            : servers;

        const serverCommands: Command[] = ordered.flatMap((server) => {
            const isCurrent = server.id === current?.id;

            return commandsOfServer(server, can, t, {
                server: t('Servers'),
                tools: isCurrent ? server.name : t('Server tools'),
            }).map((command, index) => ({
                ...command,
                onlyWhenSearching: index > 0 && !isCurrent,
            }));
        });

        return current
            ? [
                  ...serverCommands.filter((c) => c.group === current.name),
                  ...pageCommands,
                  ...serverCommands.filter((c) => c.group !== current.name),
              ]
            : [...pageCommands, ...serverCommands];
        // t changes identity on every render; the locale is what matters.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [servers, current, can]);

    // Servers of the other teams turn up only when searched for, under the name of their team.
    const otherCommands = useMemo<Command[]>(
        () =>
            otherTeams
                .filter((team) => team.id !== currentTeam?.id)
                .flatMap((team) =>
                    team.servers.flatMap((server) =>
                        commandsOfServer(
                            server,
                            permissionChecker(team.permissions),
                            t,
                            { server: team.name, tools: team.name },
                        ).map((command) => ({
                            ...command,
                            keywords: `${command.keywords} ${team.name}`,
                            onlyWhenSearching: true,
                            teamId: team.id,
                        })),
                    ),
                ),
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [otherTeams, currentTeam?.id],
    );

    const results = useMemo(() => {
        const tokens = normalize(query).split(/\s+/).filter(Boolean);

        if (tokens.length === 0) {
            return commands
                .filter((command) => !command.onlyWhenSearching)
                .slice(0, LIMIT);
        }

        return [...commands, ...otherCommands]
            .map((command, index) => ({
                command,
                index,
                score: matches(command, tokens),
            }))
            .filter((item) => item.score >= 0)
            .sort((a, b) => b.score - a.score || a.index - b.index)
            .slice(0, LIMIT)
            .map((item) => item.command);
    }, [commands, otherCommands, query]);

    useEffect(() => setSelected(0), [query]);

    useEffect(() => {
        listRef.current
            ?.querySelector(`[data-index="${selected}"]`)
            ?.scrollIntoView({ block: 'nearest' });
    }, [selected]);

    const go = (command: Command | undefined, newTab = false) => {
        if (!command) {
            return;
        }

        setOpen(false);

        if (command.teamId !== undefined) {
            if (newTab) {
                // Opened right away, a tab opened after the request would be blocked as a popup.
                const tab = window.open('', '_blank');

                selectTeam(command.teamId, {
                    onSuccess: () => tab?.location.replace(command.href),
                });
            } else {
                selectTeam(command.teamId, { redirect: command.href });
            }
        } else if (newTab) {
            window.open(command.href, '_blank');
        } else {
            router.visit(command.href);
        }
    };

    const onKeyDown = (event: React.KeyboardEvent) => {
        if (event.key === 'ArrowDown') {
            event.preventDefault();
            setSelected((index) => Math.min(index + 1, results.length - 1));
        } else if (event.key === 'ArrowUp') {
            event.preventDefault();
            setSelected((index) => Math.max(index - 1, 0));
        } else if (event.key === 'Enter') {
            event.preventDefault();
            go(results[selected], event.metaKey || event.ctrlKey);
        }
    };

    let lastGroup = '';

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogContent
                className="top-[15%] translate-y-0 gap-0 overflow-hidden p-0 sm:max-w-xl [&>button:last-child]:hidden"
                onKeyDown={onKeyDown}
            >
                <DialogTitle className="sr-only">{t('Search')}</DialogTitle>
                <DialogDescription className="sr-only">
                    {t('Jump to a server, a tool or a page.')}
                </DialogDescription>
                <div className="flex items-center gap-2 border-b px-4">
                    <Search className="size-4 shrink-0 text-muted-foreground" />
                    <input
                        autoFocus
                        value={query}
                        onChange={(event) => setQuery(event.target.value)}
                        placeholder={t(
                            'Server, tool or page… e.g. "web docker"',
                        )}
                        className="h-12 w-full bg-transparent text-sm outline-none placeholder:text-muted-foreground"
                        aria-label={t('Search')}
                        data-test="command-palette-input"
                    />
                </div>
                <ul
                    ref={listRef}
                    className="max-h-[min(26rem,60vh)] overflow-y-auto p-1.5"
                    role="listbox"
                >
                    {results.length === 0 && (
                        <li className="px-3 py-8 text-center text-sm text-muted-foreground">
                            {t('Nothing found.')}
                        </li>
                    )}
                    {results.map((command, index) => {
                        const showGroup = command.group !== lastGroup;
                        lastGroup = command.group;
                        const Icon = command.icon;

                        return (
                            <li key={command.id} role="presentation">
                                {showGroup && (
                                    <p className="px-2.5 pt-2 pb-1 text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
                                        {command.group}
                                    </p>
                                )}
                                <button
                                    type="button"
                                    role="option"
                                    aria-selected={index === selected}
                                    data-index={index}
                                    onMouseMove={() => setSelected(index)}
                                    onClick={(event) =>
                                        go(
                                            command,
                                            event.metaKey || event.ctrlKey,
                                        )
                                    }
                                    className={cn(
                                        'flex w-full items-center gap-3 rounded-md px-2.5 py-2 text-left text-sm',
                                        index === selected &&
                                            'bg-accent text-accent-foreground',
                                    )}
                                >
                                    <span className="relative flex size-4 shrink-0 items-center justify-center">
                                        <Icon className="size-4 text-muted-foreground" />
                                        {command.level && (
                                            <span
                                                className={cn(
                                                    'absolute -right-0.5 -bottom-0.5 size-2 rounded-full ring-2 ring-background',
                                                    navLevelDot[command.level],
                                                )}
                                            />
                                        )}
                                    </span>
                                    <span className="min-w-0 flex-1 truncate">
                                        {command.label}
                                    </span>
                                    {command.hint && (
                                        <span className="truncate font-mono text-xs text-muted-foreground">
                                            {command.hint}
                                        </span>
                                    )}
                                    {index === selected && (
                                        <CornerDownLeft className="size-3.5 shrink-0 text-muted-foreground" />
                                    )}
                                </button>
                            </li>
                        );
                    })}
                </ul>
                <div className="flex items-center gap-4 border-t px-4 py-2 text-[11px] text-muted-foreground">
                    <span>
                        <kbd className="font-mono">↑↓</kbd> {t('move')}
                    </span>
                    <span>
                        <kbd className="font-mono">↵</kbd> {t('open')}
                    </span>
                    <span>
                        <kbd className="font-mono">Ctrl ↵</kbd> {t('new tab')}
                    </span>
                    <span className="ml-auto">
                        <kbd className="font-mono">Esc</kbd> {t('close')}
                    </span>
                </div>
            </DialogContent>
        </Dialog>
    );
}
