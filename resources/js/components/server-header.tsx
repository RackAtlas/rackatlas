import { Link, router, usePage } from '@inertiajs/react';
import { Check, ChevronDown, ChevronsUpDown } from 'lucide-react';
import { useEffect, useMemo, useRef } from 'react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { usePermissions } from '@/hooks/use-permissions';
import { useTranslation } from '@/hooks/use-translation';
import {
    activeTab,
    navLevelDot,
    serverSections,
    switchHref,
    useNavServers,
} from '@/lib/server-nav';
import type { NavLevel, NavServer } from '@/lib/server-nav';
import { dotClass } from '@/lib/server-colors';
import { cn } from '@/lib/utils';

function isTyping(target: EventTarget | null): boolean {
    const element = target as HTMLElement | null;

    return (
        !!element &&
        (element.isContentEditable ||
            ['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName) ||
            !!element.closest('.xterm'))
    );
}

/**
 * The header of everything about one server: which server it is, a quick switch to another one that
 * keeps the open tool, and the tools as tabs. "[" and "]" step through the servers.
 */
export function ServerHeader({ server }: { server: NavServer }) {
    const { t } = useTranslation();
    const { can } = usePermissions();
    const { url } = usePage();
    const servers = useNavServers();
    const sections = useMemo(
        () => serverSections(server, can),
        // can only changes with the team, which reloads the page.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [server],
    );
    const active = activeTab(sections, url);
    const headerRef = useRef<HTMLDivElement>(null);

    // Full-height tools (terminal, logs) subtract the header so they still fit the screen.
    useEffect(() => {
        const element = headerRef.current;
        const root = document.documentElement;

        if (!element) {
            return;
        }

        const observer = new ResizeObserver(() =>
            root.style.setProperty(
                '--server-header-height',
                `${element.offsetHeight}px`,
            ),
        );
        observer.observe(element);

        return () => {
            observer.disconnect();
            root.style.removeProperty('--server-header-height');
        };
    }, []);

    const levelLabel: Record<NavLevel, string> = {
        ok: t('Online'),
        warning: t('Needs attention'),
        offline: t('Offline'),
        unknown: t('Not checked yet'),
        maintenance: t('Maintenance'),
    };

    useEffect(() => {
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
                router.visit(switchHref(next, active?.tab.id ?? null, can));
            }
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [servers, server.id, active?.tab.id, can]);

    return (
        <div
            ref={headerRef}
            className="border-b bg-background px-4 pt-3 md:px-6"
            data-test="server-header"
        >
            <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                <DropdownMenu>
                    <DropdownMenuTrigger
                        className="-ml-1.5 flex min-w-0 items-center gap-2 rounded-md px-1.5 py-1 hover:bg-accent"
                        title={t('Switch server')}
                    >
                        <span
                            className={cn(
                                'size-2.5 shrink-0 rounded-full',
                                navLevelDot[server.level],
                            )}
                        />
                        <span className="truncate text-lg font-semibold">
                            {server.name}
                        </span>
                        <ChevronsUpDown className="size-4 shrink-0 text-muted-foreground" />
                    </DropdownMenuTrigger>
                    <DropdownMenuContent
                        align="start"
                        className="max-h-96 w-64 overflow-y-auto"
                    >
                        {servers.map((other) => (
                            <DropdownMenuItem key={other.id} asChild>
                                <Link
                                    href={switchHref(
                                        other,
                                        active?.tab.id ?? null,
                                        can,
                                    )}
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
                                    {other.id === server.id && (
                                        <Check className="size-4" />
                                    )}
                                </Link>
                            </DropdownMenuItem>
                        ))}
                    </DropdownMenuContent>
                </DropdownMenu>

                <span className="text-xs text-muted-foreground">
                    {levelLabel[server.level]}
                </span>
                {server.host && (
                    <span className="truncate font-mono text-xs text-muted-foreground">
                        {server.host}
                    </span>
                )}
                {server.category && (
                    <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                        <span
                            className={cn(
                                'size-1.5 rounded-full',
                                dotClass(server.category.color ?? ''),
                            )}
                        />
                        {server.category.name}
                    </span>
                )}
                <span className="ml-auto hidden text-[11px] text-muted-foreground lg:inline">
                    <kbd className="rounded border px-1 font-mono">[</kbd>{' '}
                    <kbd className="rounded border px-1 font-mono">]</kbd>{' '}
                    {t('previous / next server')}
                </span>
            </div>

            <nav
                className="-mb-px flex gap-1 overflow-x-auto pt-2"
                aria-label={t('Server sections')}
            >
                {sections.map((section) => {
                    const isActive = active?.section.id === section.id;
                    const Icon = section.icon;
                    const many = section.tabs.length > 1;

                    return (
                        <Link
                            key={section.id}
                            href={section.tabs[0].href}
                            prefetch
                            className={cn(
                                'flex shrink-0 items-center gap-1.5 border-b-2 px-3 py-2 text-sm font-medium transition-colors',
                                isActive
                                    ? 'border-primary text-foreground'
                                    : 'border-transparent text-muted-foreground hover:text-foreground',
                            )}
                            data-test={`server-section-${section.id}`}
                        >
                            <Icon className="size-4" />
                            {t(section.title)}
                            {many && !isActive && (
                                <ChevronDown className="size-3 opacity-40" />
                            )}
                        </Link>
                    );
                })}
            </nav>

            {active && active.section.tabs.length > 1 && (
                <div className="flex gap-1 overflow-x-auto border-t py-2">
                    {active.section.tabs.map((tab) => {
                        const Icon = tab.icon;

                        return (
                            <Link
                                key={tab.id}
                                href={tab.href}
                                prefetch
                                className={cn(
                                    'flex shrink-0 items-center gap-1.5 rounded-md px-2.5 py-1 text-sm transition-colors',
                                    tab.id === active.tab.id
                                        ? 'bg-primary/10 font-medium text-primary dark:bg-primary/15'
                                        : 'text-muted-foreground hover:bg-accent hover:text-foreground',
                                )}
                                data-test={`server-tab-${tab.id}`}
                            >
                                <Icon className="size-3.5" />
                                {t(tab.title)}
                            </Link>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
