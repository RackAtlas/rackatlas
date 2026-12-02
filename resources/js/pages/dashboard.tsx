import { Head, Link, router, usePoll } from '@inertiajs/react';
import {
    CheckCircle2,
    DatabaseBackup,
    LayoutDashboard,
    LayoutGrid,
    Plus,
    RefreshCw,
    Rows3,
    Search,
    SlidersHorizontal,
    X,
} from 'lucide-react';
import { useEffect, useMemo, useState } from 'react';
import CustomizeSheet from '@/components/dashboard/customize-sheet';
import FleetTable from '@/components/dashboard/fleet-table';
import type { FleetSort } from '@/components/dashboard/fleet-table';
import ServerCard from '@/components/dashboard/server-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import { useTranslation } from '@/hooks/use-translation';
import { evaluateServer, levelRank, timeAgo } from '@/lib/dashboard';
import type { Evaluated } from '@/lib/dashboard';
import { dotClass } from '@/lib/server-colors';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import { index as backupsIndex } from '@/routes/backups';
import { create as createServer } from '@/routes/servers';
import { index as teamsIndex } from '@/routes/teams';
import type {
    DashboardHistory,
    DashboardBackup,
    DashboardServer,
    DashboardSettings,
} from '@/types';

type Props = {
    team: { id: number; name: string } | null;
    device: { id: number; label: string } | null;
    other_devices: { id: number; label: string }[];
    settings: DashboardSettings;
    generated_at: string;
    servers: DashboardServer[];
    history: DashboardHistory;
    backups: DashboardBackup[];
};

type StatusFilter = 'all' | 'attention' | 'healthy';
type View = 'table' | 'grid';

const POLLED = ['servers', 'history', 'backups', 'generated_at'];
const VIEW_KEY = 'rackatlas.overview.view';
const ALL = 'all';

const needsAttention = (item: Evaluated) =>
    item.level !== 'ok' && item.level !== 'unknown';

function Poller({ seconds }: { seconds: number }) {
    usePoll(
        Math.max(seconds, 1) * 1000,
        { only: POLLED },
        { autoStart: seconds > 0 },
    );

    return null;
}

function sortItems(
    items: Evaluated[],
    sort: FleetSort,
    descending: boolean,
): Evaluated[] {
    const byName = (a: Evaluated, b: Evaluated) =>
        a.server.name.localeCompare(b.server.name);
    const net = (item: Evaluated) =>
        (item.server.metrics?.net_rx_bps ?? -1) +
        (item.server.metrics?.net_tx_bps ?? 0);
    const value: Record<FleetSort, (item: Evaluated) => number> = {
        status: (item) =>
            levelRank[item.level] * 1000 + item.problems.length,
        name: () => 0,
        cpu: (item) => item.cpu ?? -1,
        ram: (item) => item.ram ?? -1,
        disk: (item) => item.disk ?? -1,
        net,
    };

    if (sort === 'name') {
        const byNames = [...items].sort(byName);

        return descending ? byNames.reverse() : byNames;
    }

    // Biggest (or worst) first, unless flipped.
    const sorted = [...items].sort(
        (a, b) => value[sort](b) - value[sort](a) || byName(a, b),
    );

    return descending ? sorted : sorted.reverse();
}

function OverviewContent({
    team,
    device,
    other_devices,
    settings,
    generated_at,
    servers,
    history,
    backups,
}: Props & { team: NonNullable<Props['team']> }) {
    const { t, locale } = useTranslation();
    const [customizing, setCustomizing] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [query, setQuery] = useState('');
    const [status, setStatus] = useState<StatusFilter>('all');
    const [category, setCategory] = useState(ALL);
    const [view, setView] = useState<View>('table');
    const [sort, setSort] = useState<FleetSort>('status');
    const [descending, setDescending] = useState(true);
    const [now, setNow] = useState(generated_at);

    // The "updated … ago" line keeps counting between the polls.
    useEffect(() => {
        setNow(new Date().toISOString());
        const timer = window.setInterval(
            () => setNow(new Date().toISOString()),
            5000,
        );

        return () => window.clearInterval(timer);
    }, [generated_at]);

    useEffect(() => {
        try {
            const stored = localStorage.getItem(VIEW_KEY);

            if (stored === 'grid' || stored === 'table') {
                setView(stored);
            }
        } catch {
            // Storage is not available.
        }
    }, []);

    const changeView = (next: View) => {
        setView(next);

        try {
            localStorage.setItem(VIEW_KEY, next);
        } catch {
            // Storage is not available.
        }
    };

    const changeSort = (next: FleetSort) => {
        if (next === sort) {
            setDescending(!descending);
        } else {
            setSort(next);
            setDescending(next !== 'name');
        }
    };

    const refresh = () =>
        router.reload({
            only: POLLED,
            onStart: () => setRefreshing(true),
            onFinish: () => setRefreshing(false),
        });

    const items = useMemo(
        () =>
            servers.map((server) =>
                evaluateServer(server, settings.thresholds, generated_at, t),
            ),
        // t is recreated on each render but only changes with the locale.
        // eslint-disable-next-line react-hooks/exhaustive-deps
        [servers, settings.thresholds, generated_at, locale],
    );

    const categories = useMemo(
        () =>
            [
                ...new Map(
                    servers
                        .filter((server) => server.category)
                        .map((server) => [
                            server.category!.id,
                            server.category!,
                        ]),
                ).values(),
            ].sort((a, b) => a.name.localeCompare(b.name)),
        [servers],
    );

    const attention = items.filter(needsAttention).length;
    const healthy = items.filter((item) => item.level === 'ok').length;

    const visible = useMemo(() => {
        const needle = query.trim().toLowerCase();

        return sortItems(
            items.filter(
                (item) =>
                    (status === 'all' ||
                        (status === 'attention'
                            ? needsAttention(item)
                            : item.level === 'ok')) &&
                    (category === ALL ||
                        String(item.server.category?.id) === category) &&
                    (needle === '' ||
                        item.server.name.toLowerCase().includes(needle) ||
                        (item.server.host ?? '')
                            .toLowerCase()
                            .includes(needle)),
            ),
            sort,
            descending,
        );
    }, [items, status, category, query, sort, descending]);

    const badBackups = backups.filter(
        (backup) => backup.last_status === 'failed' || backup.overdue,
    );
    const filtered = status !== 'all' || category !== ALL || query !== '';

    const statusChip = (
        id: StatusFilter,
        label: string,
        count: number,
        dot?: string,
    ) => (
        <button
            type="button"
            onClick={() => setStatus(status === id && id !== 'all' ? 'all' : id)}
            className={cn(
                'inline-flex h-8 items-center gap-2 rounded-lg border px-3 text-sm transition-colors',
                status === id
                    ? 'border-primary/40 bg-primary/10 font-medium text-primary'
                    : 'bg-card text-muted-foreground hover:text-foreground',
            )}
            data-test={`overview-filter-${id}`}
        >
            {dot && <span className={cn('size-2 rounded-full', dot)} />}
            {label}
            <span className="tabular-nums">{count}</span>
        </button>
    );

    return (
        <>
            <Head title={t('Overview')} />
            <Poller
                key={settings.refresh_seconds}
                seconds={settings.refresh_seconds}
            />

            <div className="mx-auto w-full max-w-[100rem] space-y-4 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold">
                            {t('Overview')}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {team.name} ·{' '}
                            {t('updated :time', {
                                time: timeAgo(generated_at, now, locale),
                            })}
                        </p>
                    </div>
                    <div className="flex items-center gap-2">
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={refresh}
                            disabled={refreshing}
                            aria-label={t('Refresh data')}
                            title={t('Refresh data')}
                            data-test="refresh-dashboard-button"
                        >
                            <RefreshCw
                                className={cn(
                                    'size-4',
                                    refreshing && 'animate-spin',
                                )}
                            />
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon"
                            onClick={() => setCustomizing(true)}
                            aria-label={t('Limits and refresh')}
                            title={t('Limits and refresh')}
                            data-test="customize-dashboard-button"
                        >
                            <SlidersHorizontal className="size-4" />
                        </Button>
                    </div>
                </div>

                {servers.length === 0 ? (
                    <div className="rounded-xl border border-dashed bg-card p-10 text-center">
                        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-muted">
                            <LayoutDashboard className="size-7 text-muted-foreground" />
                        </div>
                        <p className="font-medium">
                            {t('No servers to show yet')}
                        </p>
                        <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                            {t(
                                'Add a server and its metrics appear here within a minute.',
                            )}
                        </p>
                        <Button asChild className="mt-4">
                            <Link href={createServer()}>
                                <Plus className="size-4" />
                                {t('Add server')}
                            </Link>
                        </Button>
                    </div>
                ) : (
                    <>
                        <div className="flex flex-wrap items-center gap-2">
                            {statusChip('all', t('All'), items.length)}
                            {statusChip(
                                'attention',
                                t('Needs attention'),
                                attention,
                                attention > 0 ? 'bg-red-500' : 'bg-zinc-400',
                            )}
                            {statusChip(
                                'healthy',
                                t('Healthy'),
                                healthy,
                                'bg-emerald-500',
                            )}

                            <div className="relative ml-auto w-full sm:w-56">
                                <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    type="search"
                                    value={query}
                                    onChange={(event) =>
                                        setQuery(event.target.value)
                                    }
                                    placeholder={t('Filter servers')}
                                    aria-label={t('Filter servers')}
                                    className="h-8 pl-8"
                                />
                            </div>

                            {categories.length > 0 && (
                                <Select
                                    value={category}
                                    onValueChange={setCategory}
                                >
                                    <SelectTrigger
                                        size="sm"
                                        className="w-40"
                                        aria-label={t('Category')}
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value={ALL}>
                                            {t('All categories')}
                                        </SelectItem>
                                        {categories.map((item) => (
                                            <SelectItem
                                                key={item.id}
                                                value={String(item.id)}
                                            >
                                                <span
                                                    className={cn(
                                                        'size-2 rounded-full',
                                                        dotClass(item.color),
                                                    )}
                                                />
                                                {item.name}
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                            )}

                            <ToggleGroup
                                type="single"
                                variant="outline"
                                size="sm"
                                value={view}
                                onValueChange={(value) =>
                                    value && changeView(value as View)
                                }
                                aria-label={t('View')}
                            >
                                <ToggleGroupItem
                                    value="table"
                                    aria-label={t('Table')}
                                    title={t('Table')}
                                >
                                    <Rows3 className="size-4" />
                                </ToggleGroupItem>
                                <ToggleGroupItem
                                    value="grid"
                                    aria-label={t('Cards')}
                                    title={t('Cards')}
                                >
                                    <LayoutGrid className="size-4" />
                                </ToggleGroupItem>
                            </ToggleGroup>
                        </div>

                        {badBackups.length > 0 && (
                            <Link
                                href={backupsIndex()}
                                className="flex items-center gap-3 rounded-xl border border-amber-500/30 bg-amber-500/[0.06] px-4 py-2.5 text-sm hover:bg-amber-500/10"
                            >
                                <DatabaseBackup className="size-4 shrink-0 text-amber-600 dark:text-amber-400" />
                                <span className="min-w-0 flex-1 truncate">
                                    <span className="font-medium">
                                        {t(':count backups need attention', {
                                            count: badBackups.length,
                                        })}
                                    </span>
                                    <span className="text-muted-foreground">
                                        {' · '}
                                        {badBackups
                                            .map((backup) => backup.name)
                                            .join(', ')}
                                    </span>
                                </span>
                            </Link>
                        )}

                        {attention === 0 && !filtered && (
                            <div className="flex items-center gap-2 text-sm text-emerald-700 dark:text-emerald-400">
                                <CheckCircle2 className="size-4" />
                                {t('Everything looks fine')}
                            </div>
                        )}

                        {visible.length === 0 ? (
                            <div className="flex flex-col items-center gap-2 rounded-xl border border-dashed p-10 text-center text-sm text-muted-foreground">
                                {t('No server matches the filter.')}
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => {
                                        setStatus('all');
                                        setCategory(ALL);
                                        setQuery('');
                                    }}
                                >
                                    <X className="size-3.5" />
                                    {t('Clear filters')}
                                </Button>
                            </div>
                        ) : view === 'table' ? (
                            <>
                                <FleetTable
                                    items={visible}
                                    history={history}
                                    thresholds={settings.thresholds}
                                    generatedAt={generated_at}
                                    sort={sort}
                                    descending={descending}
                                    onSort={changeSort}
                                />
                                <p className="hidden text-xs text-muted-foreground md:block">
                                    <kbd className="rounded border px-1 font-mono">
                                        j
                                    </kbd>{' '}
                                    <kbd className="rounded border px-1 font-mono">
                                        k
                                    </kbd>{' '}
                                    {t('move')} ·{' '}
                                    <kbd className="rounded border px-1 font-mono">
                                        ↵
                                    </kbd>{' '}
                                    {t('open server')} ·{' '}
                                    <kbd className="rounded border px-1 font-mono">
                                        Ctrl K
                                    </kbd>{' '}
                                    {t('search anything')}
                                </p>
                            </>
                        ) : (
                            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
                                {visible.map((item) => (
                                    <ServerCard
                                        key={item.server.id}
                                        evaluated={item}
                                        settings={settings}
                                        history={history[item.server.id] ?? []}
                                        generatedAt={generated_at}
                                    />
                                ))}
                            </div>
                        )}
                    </>
                )}
            </div>

            <CustomizeSheet
                open={customizing}
                onOpenChange={setCustomizing}
                settings={settings}
                device={device}
                otherDevices={other_devices}
            />
        </>
    );
}

export default function Dashboard(props: Props) {
    const { t } = useTranslation();

    if (!props.team) {
        return (
            <>
                <Head title={t('Overview')} />
                <div className="mx-auto max-w-md space-y-4 p-8 text-center">
                    <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-muted">
                        <LayoutDashboard className="size-7 text-muted-foreground" />
                    </div>
                    <h1 className="text-xl font-semibold">
                        {t('Create a team first')}
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        {t(
                            'Servers belong to a team, so you need one before you can add servers.',
                        )}
                    </p>
                    <Button asChild>
                        <Link href={teamsIndex()}>{t('Create team')}</Link>
                    </Button>
                </div>
            </>
        );
    }

    return <OverviewContent {...props} team={props.team} />;
}

Dashboard.layout = {
    breadcrumbs: [
        {
            title: 'Overview',
            href: dashboard(),
        },
    ],
};
