import { Link, router } from '@inertiajs/react';
import {
    ArrowDown,
    ArrowUp,
    ArrowUpDown,
    ScrollText,
    SquareTerminal,
} from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import Sparkline from '@/components/dashboard/sparkline';
import { usePermissions } from '@/hooks/use-permissions';
import { useTranslation } from '@/hooks/use-translation';
import {
    formatBytes,
    formatUptime,
    levelDot,
    timeAgo,
    usageLevel,
} from '@/lib/dashboard';
import type { Evaluated } from '@/lib/dashboard';
import { serverAddress } from '@/lib/server-address';
import { dotClass } from '@/lib/server-colors';
import { cn, toUrl } from '@/lib/utils';
import { terminal } from '@/routes';
import { index as logsIndex } from '@/routes/logs';
import { show as showServer } from '@/routes/servers';
import type { DashboardHistory, DashboardThresholds } from '@/types';

export type FleetSort = 'status' | 'name' | 'cpu' | 'ram' | 'disk' | 'net';

const tone: Record<'ok' | 'warning' | 'critical', string> = {
    ok: 'text-foreground',
    warning: 'text-amber-600 dark:text-amber-400 font-medium',
    critical: 'text-red-600 dark:text-red-400 font-semibold',
};

const barTone: Record<'ok' | 'warning' | 'critical', string> = {
    ok: 'bg-foreground/25',
    warning: 'bg-amber-500',
    critical: 'bg-red-500',
};

function isTyping(target: EventTarget | null): boolean {
    const element = target as HTMLElement | null;

    return (
        !!element &&
        (element.isContentEditable ||
            ['INPUT', 'TEXTAREA', 'SELECT'].includes(element.tagName))
    );
}

/** A value with a mini chart of the last hour behind it. */
function UsageCell({
    value,
    series,
    limits,
    label,
}: {
    value: number | null;
    series: number[];
    limits: { warn: number; critical: number };
    label: string;
}) {
    if (value === null) {
        return <span className="text-muted-foreground">–</span>;
    }

    const level = usageLevel(value, limits);

    return (
        <div className="flex items-center gap-2">
            <div className="w-16 shrink-0">
                {series.length > 1 ? (
                    <Sparkline
                        values={series}
                        label={label}
                        className={cn(
                            'h-5',
                            level === 'critical'
                                ? 'text-red-500'
                                : level === 'warning'
                                  ? 'text-amber-500'
                                  : 'text-muted-foreground/50',
                        )}
                    />
                ) : (
                    <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                        <div
                            className={cn('h-full', barTone[level])}
                            style={{ width: `${Math.min(value, 100)}%` }}
                        />
                    </div>
                )}
            </div>
            <span className={cn('w-10 text-right tabular-nums', tone[level])}>
                {Math.round(value)}%
            </span>
        </div>
    );
}

function DiskCell({
    value,
    limits,
}: {
    value: number | null;
    limits: { warn: number; critical: number };
}) {
    if (value === null) {
        return <span className="text-muted-foreground">–</span>;
    }

    const level = usageLevel(value, limits);

    return (
        <div className="flex items-center gap-2">
            <div className="h-1.5 w-14 shrink-0 overflow-hidden rounded-full bg-muted">
                <div
                    className={cn('h-full rounded-full', barTone[level])}
                    style={{ width: `${Math.min(value, 100)}%` }}
                />
            </div>
            <span className={cn('w-10 text-right tabular-nums', tone[level])}>
                {Math.round(value)}%
            </span>
        </div>
    );
}

function SortHeader({
    id,
    label,
    sort,
    descending,
    onSort,
    className,
}: {
    id: FleetSort;
    label: string;
    sort: FleetSort;
    descending: boolean;
    onSort: (id: FleetSort) => void;
    className?: string;
}) {
    const active = sort === id;
    const Icon = active ? (descending ? ArrowDown : ArrowUp) : ArrowUpDown;

    return (
        <th className={cn('px-3 py-2 font-medium', className)}>
            <button
                type="button"
                onClick={() => onSort(id)}
                className={cn(
                    'inline-flex items-center gap-1 hover:text-foreground',
                    active && 'text-foreground',
                )}
            >
                {label}
                <Icon className={cn('size-3', !active && 'opacity-40')} />
            </button>
        </th>
    );
}

/**
 * All servers in one dense table, one line each, so even fifty fit on a screen. The worst sit on top
 * with the reason right under the name. j/k move, Enter opens the server.
 */
export default function FleetTable({
    items,
    history,
    thresholds,
    generatedAt,
    sort,
    descending,
    onSort,
}: {
    items: Evaluated[];
    history: DashboardHistory;
    thresholds: DashboardThresholds;
    generatedAt: string;
    sort: FleetSort;
    descending: boolean;
    onSort: (id: FleetSort) => void;
}) {
    const { t, locale } = useTranslation();
    const { can } = usePermissions();
    const [cursor, setCursor] = useState<number | null>(null);
    const bodyRef = useRef<HTMLTableSectionElement>(null);

    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (
                isTyping(event.target) ||
                event.metaKey ||
                event.ctrlKey ||
                event.altKey ||
                document.querySelector('[role="dialog"]')
            ) {
                return;
            }

            if (event.key === 'j' || event.key === 'ArrowDown') {
                event.preventDefault();
                setCursor((index) =>
                    index === null ? 0 : Math.min(index + 1, items.length - 1),
                );
            } else if (event.key === 'k' || event.key === 'ArrowUp') {
                event.preventDefault();
                setCursor((index) =>
                    index === null ? 0 : Math.max(index - 1, 0),
                );
            } else if (event.key === 'Enter' && cursor !== null) {
                const item = items[cursor];

                if (item) {
                    event.preventDefault();
                    router.visit(showServer(item.server.id));
                }
            }
        };

        window.addEventListener('keydown', onKey);

        return () => window.removeEventListener('keydown', onKey);
    }, [items, cursor]);

    useEffect(() => {
        bodyRef.current
            ?.querySelector(`[data-row="${cursor}"]`)
            ?.scrollIntoView({ block: 'nearest' });
    }, [cursor]);

    const header = (id: FleetSort, label: string, className?: string) => (
        <SortHeader
            id={id}
            label={label}
            sort={sort}
            descending={descending}
            onSort={onSort}
            className={className}
        />
    );

    return (
        <div className="overflow-x-auto rounded-xl border bg-card">
            <table className="w-full min-w-[56rem] text-sm">
                <thead className="border-b bg-muted/40 text-left text-xs text-muted-foreground">
                    <tr>
                        {header('status', t('Server'), 'pl-4')}
                        {header('cpu', t('CPU'))}
                        {header('ram', t('RAM'))}
                        {header('disk', t('Disk'))}
                        <th className="px-3 py-2 font-medium">{t('Load')}</th>
                        {header('net', t('Network'))}
                        <th className="px-3 py-2 font-medium">{t('Uptime')}</th>
                        <th className="w-20 px-3 py-2" />
                    </tr>
                </thead>
                <tbody ref={bodyRef} className="divide-y">
                    {items.map((item, index) => {
                        const { server, level, problems } = item;
                        const metrics = server.metrics;
                        const series = history[server.id] ?? [];
                        const bad =
                            level === 'critical' || level === 'offline';
                        const warn = level === 'warning' || level === 'stale';
                        const overview = toUrl(showServer(server.id));

                        return (
                            <tr
                                key={server.id}
                                data-row={index}
                                onClick={(event) => {
                                    if (
                                        !(event.target as HTMLElement).closest(
                                            'a,button',
                                        )
                                    ) {
                                        router.visit(overview);
                                    }
                                }}
                                className={cn(
                                    'group cursor-pointer transition-colors hover:bg-accent/50',
                                    bad && 'bg-red-500/[0.04]',
                                    warn && 'bg-amber-500/[0.04]',
                                    level === 'ok' && 'text-foreground/90',
                                    cursor === index &&
                                        'bg-accent ring-1 ring-primary/40 ring-inset',
                                )}
                                data-test="fleet-row"
                            >
                                <td className="max-w-80 py-2 pr-3 pl-4">
                                    <div className="flex items-start gap-2.5">
                                        <span
                                            className={cn(
                                                'mt-1.5 size-2.5 shrink-0 rounded-full',
                                                levelDot[level],
                                                bad && 'animate-pulse',
                                            )}
                                        />
                                        <div className="min-w-0">
                                            <div className="flex items-center gap-2">
                                                <Link
                                                    href={overview}
                                                    prefetch
                                                    className="truncate font-medium hover:underline"
                                                >
                                                    {server.name}
                                                </Link>
                                                {server.category && (
                                                    <span className="inline-flex shrink-0 items-center gap-1 text-xs text-muted-foreground">
                                                        <span
                                                            className={cn(
                                                                'size-1.5 rounded-full',
                                                                dotClass(
                                                                    server
                                                                        .category
                                                                        .color,
                                                                ),
                                                            )}
                                                        />
                                                        {server.category.name}
                                                    </span>
                                                )}
                                            </div>
                                            {problems.length > 0 ? (
                                                <p
                                                    className={cn(
                                                        'truncate text-xs',
                                                        bad
                                                            ? 'text-red-600 dark:text-red-400'
                                                            : 'text-amber-600 dark:text-amber-400',
                                                    )}
                                                    title={problems
                                                        .map((p) => p.message)
                                                        .join(', ')}
                                                >
                                                    {problems
                                                        .map((p) => p.message)
                                                        .join(' · ')}
                                                </p>
                                            ) : (
                                                <p className="truncate font-mono text-xs text-muted-foreground">
                                                    {serverAddress(
                                                        server,
                                                        t('Agent'),
                                                    )}
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </td>
                                {level === 'offline' || !metrics ? (
                                    <td
                                        colSpan={6}
                                        className="px-3 py-2 text-xs text-muted-foreground"
                                    >
                                        {server.last_seen_at
                                            ? t('Last seen :time', {
                                                  time: timeAgo(
                                                      server.last_seen_at,
                                                      generatedAt,
                                                      locale,
                                                  ),
                                              })
                                            : t('No data yet')}
                                    </td>
                                ) : (
                                    <>
                                        <td className="px-3 py-2">
                                            <UsageCell
                                                value={item.cpu}
                                                series={series.map(
                                                    (p) => p.cpu,
                                                )}
                                                limits={thresholds.cpu}
                                                label={t('CPU')}
                                            />
                                        </td>
                                        <td className="px-3 py-2">
                                            <UsageCell
                                                value={item.ram}
                                                series={series.map(
                                                    (p) => p.ram,
                                                )}
                                                limits={thresholds.ram}
                                                label={t('RAM')}
                                            />
                                        </td>
                                        <td className="px-3 py-2">
                                            <DiskCell
                                                value={item.disk}
                                                limits={thresholds.disk}
                                            />
                                        </td>
                                        <td className="px-3 py-2 font-mono text-xs text-muted-foreground tabular-nums">
                                            {metrics.load_1.toFixed(2)}
                                            <span className="opacity-60">
                                                {' '}
                                                / {metrics.cpu_cores}
                                            </span>
                                        </td>
                                        <td className="px-3 py-2 font-mono text-xs whitespace-nowrap text-muted-foreground tabular-nums">
                                            {metrics.net_rx_bps !== null ? (
                                                <>
                                                    ↓{' '}
                                                    {formatBytes(
                                                        metrics.net_rx_bps,
                                                    )}
                                                    /s
                                                    <br />↑{' '}
                                                    {formatBytes(
                                                        metrics.net_tx_bps ??
                                                            0,
                                                    )}
                                                    /s
                                                </>
                                            ) : (
                                                '–'
                                            )}
                                        </td>
                                        <td className="px-3 py-2 text-xs whitespace-nowrap text-muted-foreground">
                                            {formatUptime(
                                                metrics.uptime_seconds,
                                                t,
                                            )}
                                        </td>
                                    </>
                                )}
                                <td className="px-3 py-2">
                                    <div className="flex justify-end gap-0.5 opacity-0 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                                        {can('logs.view') && (
                                            <Link
                                                href={logsIndex({
                                                    query: {
                                                        server: server.id,
                                                    },
                                                })}
                                                className="rounded-md p-1.5 text-muted-foreground hover:bg-background hover:text-foreground"
                                                title={t('Logs')}
                                            >
                                                <ScrollText className="size-4" />
                                            </Link>
                                        )}
                                        {can('terminal.edit') &&
                                            server.auth_type !== 'agent' && (
                                                <Link
                                                    href={terminal({
                                                        query: {
                                                            server: server.id,
                                                        },
                                                    })}
                                                    className="rounded-md p-1.5 text-muted-foreground hover:bg-background hover:text-foreground"
                                                    title={t('Terminal')}
                                                >
                                                    <SquareTerminal className="size-4" />
                                                </Link>
                                            )}
                                    </div>
                                </td>
                            </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}
