import { Head, Link, router, usePoll } from '@inertiajs/react';
import { MemoryStick, Pencil, TriangleAlert } from 'lucide-react';
import { useState } from 'react';
import ServerAgentController from '@/actions/App/Http/Controllers/Servers/ServerAgentController';
import { ChartCard } from '@/components/metrics/cards';
import ChartSkeleton from '@/components/metrics/chart-skeleton';
import LineChart from '@/components/metrics/line-chart';
import type { ChartSeries } from '@/components/metrics/line-chart';
import ProcessesPanel from '@/components/metrics/processes-panel';
import RangePicker from '@/components/metrics/range-picker';
import ServerDetails from '@/components/servers/overview/details';
import type {
    ServerDocuments,
    ServerSettings,
} from '@/components/servers/overview/details';
import ServerDisks from '@/components/servers/overview/disks';
import ServerEvents from '@/components/servers/overview/events';
import ServerNetwork from '@/components/servers/overview/network';
import { RANGE_SECONDS } from '@/components/servers/overview/range';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/hooks/use-translation';
import {
    evaluateServer,
    formatBytes,
    formatUptime,
    levelDot,
    percent,
    timeAgo,
    usageLevel,
} from '@/lib/dashboard';
import { findingText } from '@/lib/network';
import { serverAddress } from '@/lib/server-address';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import {
    edit,
    index as serversIndex,
    show as serverShow,
} from '@/routes/servers';
import type {
    DashboardError,
    DashboardLog,
    DashboardServer,
    DashboardThresholds,
    MetricsCurrent,
    MetricsIncident,
    MetricsRange,
    MetricsReport,
    NetworkReport,
} from '@/types';

type Props = {
    server: ServerSettings & { metrics: DashboardServer['metrics'] };
    canManage: boolean;
    /** False for a member who may see the measurements but not the server itself. */
    canViewServer: boolean;
    documents: ServerDocuments;
    thresholds: DashboardThresholds;
    alerts: MetricsIncident[];
    logs: DashboardLog[];
    errors: DashboardError[];
    range: MetricsRange;
    ranges: MetricsRange[];
    /** Null without the permission to see metrics. */
    current: MetricsCurrent | null;
    report?: MetricsReport | null;
    network?: NetworkReport | null;
    canViewMetrics: boolean;
    generated_at: string;
};

type Tab = 'disks' | 'network' | 'processes' | 'events' | 'server';

const COLOR = {
    blue: '#3b82f6',
    amber: '#f59e0b',
    emerald: '#10b981',
    violet: '#8b5cf6',
    rose: '#f43f5e',
    cyan: '#06b6d4',
    slate: '#64748b',
};

const DISK_COLORS = [
    COLOR.blue,
    COLOR.emerald,
    COLOR.violet,
    COLOR.rose,
    COLOR.cyan,
    COLOR.amber,
];

const CHART_HEIGHT = 100;

const levelText = {
    ok: '',
    warning: 'text-warning',
    critical: 'text-danger',
} as const;

const levelFill = {
    ok: 'bg-emerald-500',
    warning: 'bg-amber-500',
    critical: 'bg-red-500',
} as const;

/** One of the figures that answer "how is the server doing right now". */
function Figure({
    label,
    value,
    detail,
    level = 'ok',
    fill,
}: {
    label: string;
    value: string;
    detail?: string;
    level?: keyof typeof levelText;
    fill?: number | null;
}) {
    return (
        <div className="min-w-0 border-r border-b px-3 py-2">
            <dt className="truncate text-xs text-muted-foreground">{label}</dt>
            <dd
                className={cn(
                    'text-lg leading-snug font-semibold tabular-nums',
                    levelText[level],
                )}
            >
                {value}
            </dd>
            {fill != null && (
                <dd
                    className="my-0.5 h-1 overflow-hidden rounded-full bg-muted"
                    aria-hidden
                >
                    <div
                        className={cn('h-full rounded-full', levelFill[level])}
                        style={{ width: `${Math.min(100, fill)}%` }}
                    />
                </dd>
            )}
            {detail && (
                <dd className="text-xs break-words text-muted-foreground">
                    {detail}
                </dd>
            )}
        </div>
    );
}

export default function ServerShow({
    server,
    canManage,
    canViewServer,
    canViewMetrics,
    documents,
    thresholds,
    alerts,
    logs,
    errors,
    range,
    ranges,
    current,
    report,
    network,
    generated_at,
}: Props) {
    const { t, locale } = useTranslation();
    const [tab, setTab] = useState<Tab>(canViewMetrics ? 'disks' : 'events');
    // The point of the CPU chart the viewer picked to see which programs were running then.
    const [selected, setSelected] = useState<number | null>(null);

    usePoll(60000, {
        only: [
            'server',
            'current',
            'report',
            'network',
            'alerts',
            'logs',
            'errors',
            'generated_at',
        ],
    });

    const { level } = evaluateServer(server, thresholds, generated_at, t);
    const levelLabel = {
        ok: t('Healthy'),
        warning: t('Warning'),
        critical: t('Critical'),
        offline: t('Offline'),
        stale: t('Outdated data'),
        unknown: t('Not checked yet'),
    }[level];

    const points = report?.points ?? [];
    const times = points.map((point) => point.t);
    const to = Math.floor(
        new Date(report?.generated_at ?? generated_at).getTime() / 1000,
    );
    const chartBase = {
        times,
        from: to - RANGE_SECONDS[range],
        to,
        gap: (report?.bucket_seconds ?? 60) * 2.5,
        locale,
        height: CHART_HEIGHT,
    };

    const pct = (value: number) => `${Math.round(value * 10) / 10}%`;
    const rate = (value: number) => `${formatBytes(value)}/s`;

    const limits = (key: 'cpu' | 'ram' | 'disk') => [
        {
            value: thresholds[key].warn,
            color: COLOR.amber,
            label: t('Warning'),
        },
        {
            value: thresholds[key].critical,
            color: '#ef4444',
            label: t('Critical'),
        },
    ];
    const markers = (report?.restarts ?? []).map((time) => ({
        t: time,
        label: `${t('Restart')} ${new Date(time * 1000).toLocaleString(locale)}`,
    }));

    const cpu = current?.cpu_percent ?? null;
    const ram = current
        ? percent(current.memory_used, current.memory_total)
        : null;
    const swap =
        current && current.swap_total > 0
            ? percent(current.swap_used, current.swap_total)
            : null;
    const worstDisk = current?.disks.length
        ? current.disks.reduce((worst, disk) =>
              percent(disk.used_bytes, disk.total_bytes) >
              percent(worst.used_bytes, worst.total_bytes)
                  ? disk
                  : worst,
          )
        : null;
    const diskPct = worstDisk
        ? percent(worstDisk.used_bytes, worstDisk.total_bytes)
        : null;
    const cores = current?.cpu_cores ?? 1;
    const interfaces = network?.current?.interfaces ?? [];
    const total = (values: (number | null)[]) =>
        values.reduce<number>((sum, value) => sum + (value ?? 0), 0);
    const rx = interfaces.length
        ? total(interfaces.map((item) => item.rx_bps))
        : (server.metrics?.net_rx_bps ?? null);
    const tx = interfaces.length
        ? total(interfaces.map((item) => item.tx_bps))
        : (server.metrics?.net_tx_bps ?? null);
    const retrans = network?.current?.retrans_pct ?? null;
    const connections = network?.current?.tcp_established ?? null;

    const diskSeries: ChartSeries[] = Object.entries(report?.disks ?? {}).map(
        ([mount, series], i) => {
            const byTime = new Map(series.map((point) => [point.t, point.pct]));

            return {
                key: mount,
                label: mount,
                color: DISK_COLORS[i % DISK_COLORS.length],
                values: times.map((time) => byTime.get(time) ?? null),
            };
        },
    );

    const peakPoint = points.reduce<(typeof points)[number] | null>(
        (best, point) =>
            point.cpu_max !== null &&
            (best === null || point.cpu_max > (best.cpu_max ?? -1))
                ? point
                : best,
        null,
    );
    const shownPoint =
        selected !== null && times.includes(selected)
            ? selected
            : (peakPoint?.t ?? null);
    const pick = (point: number | null) => {
        setSelected(point);

        if (point !== null) {
            setTab('processes');
        }
    };

    const info = server.system_info;
    const warnings = [
        server.failed_units.length > 0
            ? t('Failed services: :units', {
                  units: server.failed_units.join(', '),
              })
            : null,
        info?.reboot_required ? t('Restart required') : null,
        info?.security_updates
            ? t(':count security', { count: info.security_updates })
            : null,
        ...(network?.findings ?? []).map((finding) =>
            findingText(finding, t, locale),
        ),
    ].filter((warning): warning is string => warning !== null);

    const tabs: [Tab, string, boolean][] = [
        ['disks', t('Disks'), canViewMetrics],
        ['network', t('Network'), canViewMetrics],
        ['processes', t('Processes'), canViewMetrics],
        ['events', t('Events'), true],
        ['server', t('Server'), canViewServer],
    ];

    return (
        <>
            <Head title={server.name} />

            <div className="mx-auto w-full max-w-[100rem] min-w-0 space-y-3 p-4 md:px-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                            <h1 className="truncate text-xl font-semibold">
                                {server.name}
                            </h1>
                            <span className="inline-flex items-center gap-1.5 rounded-full border bg-card px-2.5 py-0.5 text-xs font-medium shadow-xs">
                                <span
                                    className={cn(
                                        'size-2 shrink-0 rounded-full',
                                        levelDot[level],
                                    )}
                                />
                                {levelLabel}
                            </span>
                        </div>
                        <p className="truncate text-xs text-muted-foreground">
                            {[
                                canViewServer
                                    ? serverAddress(server, t('Agent'))
                                    : null,
                                info?.os,
                                server.metrics
                                    ? t('Last data :time', {
                                          time: timeAgo(
                                              server.metrics.collected_at,
                                              generated_at,
                                              locale,
                                          ),
                                      })
                                    : null,
                            ]
                                .filter(Boolean)
                                .join(' · ')}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        {canViewMetrics && (
                            <RangePicker
                                range={range}
                                ranges={ranges}
                                onChange={(next) =>
                                    router.get(
                                        serverShow(server.id),
                                        { range: next },
                                        {
                                            preserveState: true,
                                            preserveScroll: true,
                                            replace: true,
                                        },
                                    )
                                }
                            />
                        )}
                        {canManage &&
                            (server.auth_type === 'agent' ||
                                server.uses_agent) && (
                                <Button variant="outline" size="sm" asChild>
                                    <Link
                                        href={ServerAgentController.show(
                                            server.id,
                                        )}
                                    >
                                        <MemoryStick className="size-4" />
                                        {t('Agent and Redis')}
                                    </Link>
                                </Button>
                            )}
                        {canManage && (
                            <Button variant="outline" size="sm" asChild>
                                <Link href={edit(server.id)}>
                                    <Pencil className="size-4" />
                                    {t('Edit')}
                                </Link>
                            </Button>
                        )}
                    </div>
                </div>

                {warnings.length > 0 && (
                    <ul className="space-y-1 rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-300">
                        {warnings.map((warning) => (
                            <li key={warning} className="flex gap-2">
                                <TriangleAlert className="mt-0.5 size-4 shrink-0" />
                                {warning}
                            </li>
                        ))}
                    </ul>
                )}

                {canViewMetrics && (
                    <>
                        <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
                            <dl className="-mr-px -mb-px grid grid-cols-2 sm:grid-cols-4 2xl:grid-cols-8">
                                <Figure
                                    label={t('CPU')}
                                    value={cpu === null ? '–' : pct(cpu)}
                                    detail={t(':count cores', { count: cores })}
                                    fill={cpu}
                                    level={
                                        cpu === null
                                            ? 'ok'
                                            : usageLevel(cpu, thresholds.cpu)
                                    }
                                />
                                <Figure
                                    label={t('Memory')}
                                    value={ram === null ? '–' : pct(ram)}
                                    detail={
                                        current
                                            ? `${formatBytes(current.memory_used)} / ${formatBytes(current.memory_total)}${swap === null ? '' : ` · ${t('Swap')} ${pct(swap)}`}`
                                            : undefined
                                    }
                                    fill={ram}
                                    level={
                                        ram === null
                                            ? 'ok'
                                            : usageLevel(ram, thresholds.ram)
                                    }
                                />
                                <Figure
                                    label={t('Fullest disk')}
                                    value={
                                        diskPct === null ? '–' : pct(diskPct)
                                    }
                                    detail={
                                        worstDisk
                                            ? `${worstDisk.mount} · ${formatBytes(worstDisk.used_bytes)} / ${formatBytes(worstDisk.total_bytes)}`
                                            : undefined
                                    }
                                    fill={diskPct}
                                    level={
                                        diskPct === null
                                            ? 'ok'
                                            : usageLevel(
                                                  diskPct,
                                                  thresholds.disk,
                                              )
                                    }
                                />
                                <Figure
                                    label={t('Load average')}
                                    value={
                                        current
                                            ? current.load_1.toFixed(2)
                                            : '–'
                                    }
                                    detail={
                                        current
                                            ? t(
                                                  '5 min :five · 15 min :fifteen',
                                                  {
                                                      five: current.load_5.toFixed(
                                                          2,
                                                      ),
                                                      fifteen:
                                                          current.load_15.toFixed(
                                                              2,
                                                          ),
                                                  },
                                              )
                                            : undefined
                                    }
                                    level={
                                        current && current.load_1 / cores >= 1.5
                                            ? 'critical'
                                            : current &&
                                                current.load_1 / cores >= 1
                                              ? 'warning'
                                              : 'ok'
                                    }
                                />
                                <Figure
                                    label={t('Incoming now')}
                                    value={rx === null ? '–' : rate(rx)}
                                    detail={
                                        tx === null
                                            ? undefined
                                            : `${t('Outgoing')} ${rate(tx)}`
                                    }
                                />
                                <Figure
                                    label={t('Connections')}
                                    value={
                                        connections === null
                                            ? '–'
                                            : connections.toLocaleString(locale)
                                    }
                                    detail={
                                        retrans === null
                                            ? undefined
                                            : `${t('Retransmits')} ${retrans.toFixed(2)} %`
                                    }
                                    level={
                                        retrans === null || retrans < 1
                                            ? 'ok'
                                            : retrans >= 3
                                              ? 'critical'
                                              : 'warning'
                                    }
                                />
                                <Figure
                                    label={t('Uptime')}
                                    value={
                                        current
                                            ? formatUptime(
                                                  current.uptime_seconds,
                                                  t,
                                              )
                                            : '–'
                                    }
                                    detail={
                                        report
                                            ? t(
                                                  ':count restarts in this period',
                                                  {
                                                      count: report.restarts
                                                          .length,
                                                  },
                                              )
                                            : undefined
                                    }
                                />
                                <Figure
                                    label={t('Availability')}
                                    value={
                                        report?.availability == null
                                            ? '–'
                                            : `${report.availability}%`
                                    }
                                    detail={
                                        report?.traffic
                                            ? `↓ ${formatBytes(report.traffic.rx)} · ↑ ${formatBytes(report.traffic.tx)}`
                                            : undefined
                                    }
                                    level={
                                        report?.availability == null ||
                                        report.availability >= 95
                                            ? 'ok'
                                            : report.availability < 80
                                              ? 'critical'
                                              : 'warning'
                                    }
                                />
                            </dl>
                        </div>

                        {!report ? (
                            <ChartSkeleton />
                        ) : points.length === 0 ? (
                            <p className="rounded-xl border border-dashed bg-card p-6 text-center text-sm text-muted-foreground">
                                {t('No data for this period yet.')}
                            </p>
                        ) : (
                            <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
                                <ChartCard title={t('CPU usage')}>
                                    <LineChart
                                        {...chartBase}
                                        label={t('CPU usage')}
                                        selected={shownPoint}
                                        onSelect={pick}
                                        max={100}
                                        formatValue={pct}
                                        thresholds={limits('cpu')}
                                        markers={markers}
                                        series={[
                                            {
                                                key: 'cpu_avg',
                                                label: t('Average'),
                                                color: COLOR.blue,
                                                area: true,
                                                values: points.map(
                                                    (p) => p.cpu_avg,
                                                ),
                                            },
                                            {
                                                key: 'cpu_max',
                                                label: t('Peak'),
                                                color: COLOR.amber,
                                                values: points.map(
                                                    (p) => p.cpu_max,
                                                ),
                                            },
                                        ]}
                                    />
                                </ChartCard>
                                <ChartCard title={t('Memory usage')}>
                                    <LineChart
                                        {...chartBase}
                                        label={t('Memory usage')}
                                        max={100}
                                        formatValue={pct}
                                        thresholds={limits('ram')}
                                        markers={markers}
                                        series={[
                                            {
                                                key: 'ram',
                                                label: t('Memory'),
                                                color: COLOR.emerald,
                                                area: true,
                                                values: points.map(
                                                    (p) => p.ram_avg,
                                                ),
                                            },
                                            {
                                                key: 'swap',
                                                label: t('Swap'),
                                                color: COLOR.violet,
                                                values: points.map(
                                                    (p) => p.swap,
                                                ),
                                            },
                                        ]}
                                    />
                                </ChartCard>
                                <ChartCard
                                    title={t('Network traffic')}
                                    summary={`↓ ${t('Received')} · ↑ ${t('Sent')}`}
                                >
                                    <LineChart
                                        {...chartBase}
                                        label={t('Network traffic')}
                                        min={0}
                                        formatValue={rate}
                                        markers={markers}
                                        series={[
                                            {
                                                key: 'net_rx',
                                                label: t('Received'),
                                                color: COLOR.blue,
                                                area: true,
                                                values: points.map(
                                                    (p) => p.net_rx_avg,
                                                ),
                                            },
                                            {
                                                key: 'net_tx',
                                                label: t('Sent'),
                                                color: COLOR.amber,
                                                values: points.map(
                                                    (p) => p.net_tx_avg,
                                                ),
                                            },
                                        ]}
                                    />
                                </ChartCard>
                                <ChartCard
                                    title={t('Disk usage')}
                                    summary={diskSeries
                                        .map((s) => s.label)
                                        .join(' · ')}
                                >
                                    <LineChart
                                        {...chartBase}
                                        label={t('Disk usage')}
                                        max={100}
                                        formatValue={pct}
                                        thresholds={limits('disk')}
                                        series={diskSeries}
                                    />
                                </ChartCard>
                            </div>
                        )}
                    </>
                )}

                <div
                    className="flex gap-1 overflow-x-auto border-b"
                    role="tablist"
                >
                    {tabs
                        .filter(([, , allowed]) => allowed)
                        .map(([id, label]) => (
                            <button
                                key={id}
                                type="button"
                                role="tab"
                                aria-selected={tab === id}
                                onClick={() => setTab(id)}
                                className={cn(
                                    '-mb-px border-b-2 px-3 py-2 text-sm whitespace-nowrap',
                                    tab === id
                                        ? 'border-primary font-medium'
                                        : 'border-transparent text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {label}
                            </button>
                        ))}
                </div>

                <div role="tabpanel" className="min-w-0">
                    {tab === 'disks' && current && (
                        <ServerDisks
                            current={current}
                            report={report ?? null}
                            thresholds={thresholds}
                        />
                    )}
                    {tab === 'disks' && !current && (
                        <p className="rounded-xl border border-dashed bg-card p-4 text-sm text-muted-foreground">
                            {t('Waiting for the first check…')}
                        </p>
                    )}
                    {tab === 'network' &&
                        (network ? (
                            <ServerNetwork
                                server={server}
                                report={network}
                                range={range}
                            />
                        ) : (
                            <ChartSkeleton />
                        ))}
                    {tab === 'processes' && report && (
                        <ProcessesPanel
                            serverId={server.id}
                            from={shownPoint}
                            seconds={report.bucket_seconds}
                            agentVersion={server.agent_version}
                            isPeak={shownPoint === (peakPoint?.t ?? null)}
                            onShowPeak={() => setSelected(null)}
                        />
                    )}
                    {tab === 'events' && (
                        <ServerEvents
                            alerts={alerts}
                            logs={logs}
                            errors={errors}
                            report={report ?? null}
                            generatedAt={generated_at}
                        />
                    )}
                    {tab === 'server' && (
                        <ServerDetails
                            server={server}
                            documents={documents}
                            generatedAt={generated_at}
                        />
                    )}
                </div>
            </div>
        </>
    );
}

ServerShow.layout = {
    breadcrumbs: [
        { title: 'Dashboard', href: dashboard() },
        { title: 'Servers', href: serversIndex() },
    ],
};
