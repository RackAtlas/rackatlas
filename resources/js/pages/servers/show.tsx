import { Head, Link } from '@inertiajs/react';
import { Activity, MemoryStick, Pencil } from 'lucide-react';
import ServerAgentController from '@/actions/App/Http/Controllers/Servers/ServerAgentController';
import RecentErrors from '@/components/dashboard/recent-errors';
import RecentLogs from '@/components/dashboard/recent-logs';
import { StatusBadge } from '@/components/documents/meta';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/hooks/use-translation';
import {
    diskPercent,
    evaluateServer,
    formatBytes,
    formatUptime,
    levelDot,
    memoryPercent,
    timeAgo,
    usageLevel,
} from '@/lib/dashboard';
import { serverAddress } from '@/lib/server-address';
import { countryName } from '@/lib/countries';
import { dotClass } from '@/lib/server-colors';
import { cn } from '@/lib/utils';
import { dashboard } from '@/routes';
import {
    create as createDocument,
    show as showDocument,
} from '@/routes/documents';
import { index as metricsIndex } from '@/routes/metrics';
import { edit, index as serversIndex } from '@/routes/servers';
import type {
    DashboardError,
    DashboardLog,
    DashboardServer,
    DashboardThresholds,
    DocumentStatus,
    MetricsIncident,
} from '@/types';

type SystemInfo = {
    hostname?: string;
    os?: string;
    kernel?: string;
    arch?: string;
    cpu_model?: string;
    virtualization?: string;
    updates?: number;
    security_updates?: number;
    reboot_required?: boolean;
};

type Props = {
    server: Omit<DashboardServer, 'metrics'> & {
        metrics:
            | (NonNullable<DashboardServer['metrics']> & {
                  net_rx_bps: number | null;
                  net_tx_bps: number | null;
              })
            | null;
        system_info: SystemInfo | null;
        in_maintenance: boolean;
        watch_enabled: boolean;
        ssh_key_name: string | null;
        ssh_host_fingerprint: string | null;
        agent_version: string | null;
        created_at: string | null;
    };
    canManage: boolean;
    documents: {
        items: { id: number; title: string; status: DocumentStatus }[];
        canCreate: boolean;
    } | null;
    thresholds: DashboardThresholds;
    alerts: MetricsIncident[];
    logs: DashboardLog[];
    errors: DashboardError[];
    generated_at: string;
};

function Section({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    return (
        <section aria-label={title} className="space-y-2.5">
            <h2 className="text-base font-semibold">{title}</h2>
            {children}
        </section>
    );
}

const meterFill = {
    ok: 'bg-emerald-500',
    warning: 'bg-amber-500',
    critical: 'bg-red-500',
} as const;

const meterText = {
    ok: '',
    warning: 'text-warning',
    critical: 'text-danger',
} as const;

/** One resource: how full it is as a number and a meter, and what that is out of. */
function MetricTile({
    label,
    value,
    level,
    detail,
}: {
    label: string;
    value: number;
    level: keyof typeof meterFill;
    detail: string;
}) {
    return (
        <div className="rounded-xl border bg-card p-4 shadow-xs">
            <p className="truncate text-sm text-muted-foreground">{label}</p>
            <p
                className={cn(
                    'mt-1.5 text-3xl leading-none font-semibold tabular-nums',
                    meterText[level],
                )}
            >
                {Math.round(value)}
                <span className="ml-0.5 text-lg font-medium text-muted-foreground">
                    %
                </span>
            </p>
            <div
                className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuenow={Math.round(value)}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label={label}
            >
                <div
                    className={cn(
                        'h-full rounded-full transition-all',
                        meterFill[level],
                    )}
                    style={{ width: `${Math.max(0, Math.min(100, value))}%` }}
                />
            </div>
            <p className="mt-2 truncate font-mono text-xs text-muted-foreground">
                {detail}
            </p>
        </div>
    );
}

function Fact({
    label,
    mono = false,
    children,
}: {
    label: string;
    mono?: boolean;
    children: React.ReactNode;
}) {
    return (
        <div className="min-w-0 px-4 py-3">
            <dt className="truncate text-xs text-muted-foreground">{label}</dt>
            <dd
                className={cn(
                    'mt-0.5 truncate text-sm font-medium',
                    mono && 'font-mono font-normal',
                )}
            >
                {children}
            </dd>
        </div>
    );
}

function Field({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 px-4 py-2.5 text-sm">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 font-medium break-all">{children}</dd>
        </div>
    );
}

export default function ServerShow({
    server,
    canManage,
    documents,
    thresholds,
    alerts,
    logs,
    errors,
    generated_at,
}: Props) {
    const { t, locale } = useTranslation();
    const metrics = server.metrics;
    const { level } = evaluateServer(server, thresholds, generated_at, t);

    const levelLabel = {
        ok: t('Healthy'),
        warning: t('Warning'),
        critical: t('Critical'),
        offline: t('Offline'),
        stale: t('Outdated data'),
        unknown: t('Not checked yet'),
    }[level];

    const authLabel = {
        password: t('Password'),
        key: t('SSH key'),
        agent: t('Agent'),
    }[server.auth_type];

    const ignoredLabel: Record<string, string> = {
        cpu: t('CPU'),
        ram: t('Memory'),
        disk: t('Disks'),
        services: t('Failed services'),
        logs: t('Critical log entries'),
    };

    const alertLabel = (alert: MetricsIncident): string => {
        if (alert.type === 'offline') {
            return t('Server was offline');
        }

        if (alert.key === 'cpu') {
            return t('High CPU usage');
        }

        if (alert.key === 'ram') {
            return t('High memory usage');
        }

        if (alert.key.startsWith('forecast:disk:')) {
            return t('Disk :mount will be full in about :days days', {
                mount: alert.key.slice(14),
                days: String(alert.context?.days ?? '?'),
            });
        }

        if (alert.type === 'anomaly') {
            return t('Unusual behaviour: :metric', {
                metric: String(alert.context?.metric ?? alert.key),
            });
        }

        if (alert.key.startsWith('disk:')) {
            return t('Disk :mount almost full', { mount: alert.key.slice(5) });
        }

        if (alert.key.startsWith('unit:')) {
            return t('Service :unit has failed', {
                unit: alert.key.slice(5),
            });
        }

        return alert.key;
    };

    const ago = (iso: string) => timeAgo(iso, generated_at, locale);

    return (
        <>
            <Head title={server.name} />

            <div className="mx-auto w-full max-w-[100rem] space-y-6 p-4 md:p-6">
                <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0 space-y-1.5">
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                            <h1 className="truncate text-2xl font-semibold">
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
                        <p className="truncate font-mono text-sm text-muted-foreground">
                            {serverAddress(server, t('Agent'))}
                        </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                        <Button variant="outline" asChild>
                            <Link
                                href={metricsIndex({
                                    query: { server: server.id },
                                })}
                            >
                                <Activity className="size-4" />
                                {t('Metrics')}
                            </Link>
                        </Button>
                        {canManage &&
                            (server.auth_type === 'agent' ||
                                server.uses_agent) && (
                                <Button variant="outline" asChild>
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
                            <Button variant="outline" asChild>
                                <Link href={edit(server.id)}>
                                    <Pencil className="size-4" />
                                    {t('Edit')}
                                </Link>
                            </Button>
                        )}
                    </div>
                </div>

                {server.failed_units.length > 0 && (
                    <p className="rounded-lg bg-amber-500/10 px-3 py-2 text-sm text-amber-700 dark:text-amber-300">
                        {t('Failed services: :units', {
                            units: server.failed_units.join(', '),
                        })}
                    </p>
                )}

                <Section title={t('Current state')}>
                    {metrics ? (
                        <div className="space-y-3">
                            <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
                                <MetricTile
                                    label={t('CPU')}
                                    value={metrics.cpu_percent}
                                    level={usageLevel(
                                        metrics.cpu_percent,
                                        thresholds.cpu,
                                    )}
                                    detail={t(':count cores', {
                                        count: metrics.cpu_cores,
                                    })}
                                />
                                <MetricTile
                                    label={t('Memory')}
                                    value={memoryPercent(metrics)}
                                    level={usageLevel(
                                        memoryPercent(metrics),
                                        thresholds.ram,
                                    )}
                                    detail={`${formatBytes(metrics.memory_used)} / ${formatBytes(metrics.memory_total)}`}
                                />
                                {[...metrics.disks]
                                    .sort(
                                        (a, b) =>
                                            diskPercent(b) - diskPercent(a),
                                    )
                                    .map((disk) => (
                                        <MetricTile
                                            key={disk.mount}
                                            label={`${t('Disk')} ${disk.mount}`}
                                            value={diskPercent(disk)}
                                            level={usageLevel(
                                                diskPercent(disk),
                                                thresholds.disk,
                                            )}
                                            detail={`${formatBytes(disk.used_bytes)} / ${formatBytes(disk.total_bytes)}`}
                                        />
                                    ))}
                                {metrics.swap_total > 0 && (
                                    <MetricTile
                                        label={t('Swap')}
                                        value={
                                            (metrics.swap_used /
                                                metrics.swap_total) *
                                            100
                                        }
                                        level="ok"
                                        detail={`${formatBytes(metrics.swap_used)} / ${formatBytes(metrics.swap_total)}`}
                                    />
                                )}
                            </div>
                            <dl className="grid grid-cols-2 divide-x divide-y overflow-hidden rounded-xl border bg-card shadow-xs lg:grid-cols-4 lg:divide-y-0">
                                <Fact label={t('Network')} mono>
                                    {metrics.net_rx_bps !== null &&
                                    metrics.net_tx_bps !== null ? (
                                        `↓ ${formatBytes(metrics.net_rx_bps)}/s  ↑ ${formatBytes(metrics.net_tx_bps)}/s`
                                    ) : (
                                        <span
                                            className="font-sans text-muted-foreground"
                                            title={
                                                server.uses_agent
                                                    ? t(
                                                          'no data yet, it needs the agent 1.3.0 or newer',
                                                      )
                                                    : t(
                                                          'only available with the agent',
                                                      )
                                            }
                                        >
                                            –
                                        </span>
                                    )}
                                </Fact>
                                <Fact
                                    label={t('Load average 1 / 5 / 15 min')}
                                    mono
                                >
                                    {metrics.load_1.toFixed(2)}{' '}
                                    {metrics.load_5.toFixed(2)}{' '}
                                    {metrics.load_15.toFixed(2)}
                                </Fact>
                                <Fact label={t('Uptime')}>
                                    {formatUptime(metrics.uptime_seconds, t)}
                                </Fact>
                                <Fact label={t('Last data')}>
                                    {ago(metrics.collected_at)}
                                </Fact>
                            </dl>
                        </div>
                    ) : (
                        <p className="rounded-xl border border-dashed bg-card p-4 text-sm text-muted-foreground">
                            {t('Waiting for the first check…')}
                        </p>
                    )}
                </Section>

                <div className="grid items-start gap-6 xl:grid-cols-2">
                    <Section title={t('Server settings')}>
                        <dl className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                            <Field label={t('Address')}>
                                {serverAddress(server, t('Agent'))}
                            </Field>
                            {(server.provider || server.country) && (
                                <Field label={t('Location')}>
                                    {[
                                        server.provider,
                                        server.country
                                            ? countryName(
                                                  server.country,
                                                  locale,
                                              )
                                            : null,
                                    ]
                                        .filter(Boolean)
                                        .join(' · ')}
                                </Field>
                            )}
                            <Field label={t('Authentication')}>
                                {authLabel}
                                {server.ssh_key_name &&
                                    ` · ${server.ssh_key_name}`}
                                {server.auth_type !== 'agent' &&
                                    server.uses_agent &&
                                    ` · ${t('data from the agent')}`}
                            </Field>
                            <Field label={t('Category')}>
                                {server.category ? (
                                    <span className="inline-flex items-center gap-1.5">
                                        <span
                                            className={cn(
                                                'size-2 rounded-full',
                                                dotClass(server.category.color),
                                            )}
                                        />
                                        {server.category.name}
                                    </span>
                                ) : (
                                    '–'
                                )}
                            </Field>
                            {server.uses_agent && (
                                <Field label={t('Agent version')}>
                                    {server.agent_version ?? '–'}
                                </Field>
                            )}
                            {server.ssh_host_fingerprint && (
                                <Field label={t('Host key')}>
                                    <span className="font-mono text-xs">
                                        {server.ssh_host_fingerprint}
                                    </span>
                                </Field>
                            )}
                            <Field label={t('Last data')}>
                                {server.last_seen_at
                                    ? ago(server.last_seen_at)
                                    : server.last_checked_at
                                      ? ago(server.last_checked_at)
                                      : '–'}
                            </Field>
                            <Field label={t('Added')}>
                                {server.created_at
                                    ? ago(server.created_at)
                                    : '–'}
                            </Field>
                            <Field label={t('Maintenance')}>
                                {server.in_maintenance ? t('On') : t('Off')}
                            </Field>
                            <Field label={t('Watched around the clock')}>
                                {server.watch_enabled ? t('On') : t('Off')}
                            </Field>
                            <Field label={t('Ignore warnings about')}>
                                {server.ignored_alerts.length > 0
                                    ? server.ignored_alerts
                                          .map(
                                              (key) => ignoredLabel[key] ?? key,
                                          )
                                          .join(', ')
                                    : t('None')}
                            </Field>
                        </dl>
                    </Section>

                    {server.system_info && (
                        <Section title={t('System')}>
                            <dl className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                                {(
                                    [
                                        [
                                            'Hostname',
                                            server.system_info.hostname,
                                        ],
                                        [
                                            'Operating system',
                                            server.system_info.os,
                                        ],
                                        ['Kernel', server.system_info.kernel],
                                        [
                                            'Architecture',
                                            server.system_info.arch,
                                        ],
                                        [
                                            'Processor',
                                            server.system_info.cpu_model,
                                        ],
                                        [
                                            'Virtualization',
                                            server.system_info.virtualization,
                                        ],
                                    ] as const
                                )
                                    .filter(([, value]) => value)
                                    .map(([label, value]) => (
                                        <Field key={label} label={t(label)}>
                                            {value}
                                        </Field>
                                    ))}
                                {server.system_info.updates !== undefined && (
                                    <Field label={t('Pending updates')}>
                                        {server.system_info.updates}
                                        {server.system_info.security_updates
                                            ? ` (${t(':count security', { count: server.system_info.security_updates })})`
                                            : ''}
                                    </Field>
                                )}
                                {server.system_info.reboot_required !==
                                    undefined && (
                                    <Field label={t('Restart required')}>
                                        {server.system_info.reboot_required
                                            ? t('Yes')
                                            : t('No')}
                                    </Field>
                                )}
                            </dl>
                        </Section>
                    )}
                </div>

                {documents && (
                    <Section title={t('Documentation')}>
                        {documents.items.length === 0 ? (
                            <p className="rounded-xl border border-dashed bg-card p-4 text-sm text-muted-foreground">
                                {t('This server has no documentation yet.')}{' '}
                                {documents.canCreate && (
                                    <Link
                                        href={createDocument({
                                            query: {
                                                template: 'server',
                                                server: server.id,
                                            },
                                        })}
                                        className="text-primary underline underline-offset-2"
                                    >
                                        {t('Write the server overview')}
                                    </Link>
                                )}
                            </p>
                        ) : (
                            <>
                                <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                                    {documents.items.map((doc) => (
                                        <li key={doc.id}>
                                            <Link
                                                href={showDocument(doc.id)}
                                                className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-muted/40"
                                            >
                                                <span className="min-w-0 break-words">
                                                    {doc.title}
                                                </span>
                                                <StatusBadge
                                                    status={doc.status}
                                                />
                                            </Link>
                                        </li>
                                    ))}
                                </ul>
                                {documents.canCreate && (
                                    <Link
                                        href={createDocument({
                                            query: { server: server.id },
                                        })}
                                        className="text-sm text-primary underline underline-offset-2"
                                    >
                                        {t('Add a document')}
                                    </Link>
                                )}
                            </>
                        )}
                    </Section>
                )}

                <Section title={t('Recent problems')}>
                    {alerts.length === 0 ? (
                        <p className="rounded-xl border border-dashed bg-card p-4 text-sm text-muted-foreground">
                            {t('No problems recorded for this server.')}
                        </p>
                    ) : (
                        <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                            {alerts.map((alert) => (
                                <li
                                    key={alert.id}
                                    className="flex flex-wrap items-baseline justify-between gap-x-3 px-4 py-2.5 text-sm"
                                >
                                    <span>{alertLabel(alert)}</span>
                                    {typeof alert.context?.summary ===
                                        'string' && (
                                        <span className="order-last mt-1.5 w-full rounded-md bg-muted/50 p-2 text-xs whitespace-pre-line text-muted-foreground">
                                            {alert.context.summary}
                                        </span>
                                    )}
                                    <span className="text-xs text-muted-foreground">
                                        {alert.resolved_at
                                            ? t('Resolved :time', {
                                                  time: ago(alert.resolved_at),
                                              })
                                            : t('Open since :time', {
                                                  time: ago(alert.opened_at),
                                              })}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </Section>

                <RecentLogs
                    logs={logs}
                    generatedAt={generated_at}
                    hours={168}
                />
                <RecentErrors
                    errors={errors}
                    generatedAt={generated_at}
                    hours={168}
                />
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
