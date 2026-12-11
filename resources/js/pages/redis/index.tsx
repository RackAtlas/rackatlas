import { Head, Link, usePoll } from '@inertiajs/react';
import { AlertTriangle, KeyRound, MemoryStick, Plus } from 'lucide-react';
import ServerController from '@/actions/App/Http/Controllers/Servers/ServerController';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/hooks/use-translation';
import { formatBytes, formatUptime, timeAgo } from '@/lib/dashboard';
import { cn } from '@/lib/utils';
import { index as redisIndex, show as redisShow } from '@/routes/redis';
import { index as teamsIndex } from '@/routes/teams';
import type { RedisCluster, RedisSummary, ServerStatus } from '@/types';

type Props = {
    team: { id: number; name: string } | null;
    canManage: boolean;
    servers: RedisSummary[];
    clusters: RedisCluster[];
    generated_at: string;
};

const statusDot: Record<ServerStatus, string> = {
    online: 'bg-emerald-500',
    offline: 'bg-red-500',
    unknown: 'bg-zinc-400',
};

const level = (percent: number): 'ok' | 'warning' | 'critical' =>
    percent >= 90 ? 'critical' : percent >= 75 ? 'warning' : 'ok';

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

/** A figure in a strip of figures; the strip draws the hairlines between them. */
function Stat({ label, value }: { label: string; value: string }) {
    return (
        <div className="min-w-0 border-r border-b px-3 py-2.5">
            <dt className="truncate text-xs text-muted-foreground">{label}</dt>
            <dd className="mt-0.5 truncate text-sm font-medium tabular-nums">
                {value}
            </dd>
        </div>
    );
}

/** Stats joined into one bordered block. Pass the grid columns in `className`. */
function StatStrip({
    className,
    children,
}: {
    className?: string;
    children: React.ReactNode;
}) {
    return (
        <div className="overflow-hidden rounded-lg border">
            <dl className={cn('-mr-px -mb-px grid grid-cols-2', className)}>
                {children}
            </dl>
        </div>
    );
}

/** The two things that fill up on a Redis server: how full, as a number, a meter and the amounts. */
function Gauge({
    label,
    percent,
    value,
    detail,
}: {
    label: string;
    /** Null when there is no limit to be full against. */
    percent: number | null;
    value: string;
    detail: string;
}) {
    const tone = percent === null ? 'ok' : level(percent);

    return (
        <div className="min-w-0">
            <p className="truncate text-xs text-muted-foreground">{label}</p>
            <p
                className={cn(
                    'mt-1 text-2xl leading-none font-semibold tabular-nums',
                    meterText[tone],
                )}
            >
                {value}
            </p>
            <div
                className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-muted"
                role={percent === null ? undefined : 'progressbar'}
                aria-valuenow={
                    percent === null ? undefined : Math.round(percent)
                }
                aria-valuemin={percent === null ? undefined : 0}
                aria-valuemax={percent === null ? undefined : 100}
                aria-label={percent === null ? undefined : label}
            >
                {percent !== null && (
                    <div
                        className={cn('h-full rounded-full', meterFill[tone])}
                        style={{
                            width: `${Math.max(0, Math.min(100, percent))}%`,
                        }}
                    />
                )}
            </div>
            <p className="mt-1.5 truncate font-mono text-xs text-muted-foreground">
                {detail}
            </p>
        </div>
    );
}

function Badge({
    tone,
    children,
}: {
    tone: 'ok' | 'bad' | 'neutral';
    children: React.ReactNode;
}) {
    return (
        <span
            className={cn(
                'inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset',
                tone === 'ok' &&
                    'bg-emerald-500/10 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300',
                tone === 'bad' &&
                    'bg-red-500/10 text-red-700 ring-red-500/25 dark:text-red-300',
                tone === 'neutral' &&
                    'bg-muted text-muted-foreground ring-border',
            )}
        >
            {tone !== 'neutral' && (
                <span
                    className={cn(
                        'size-1.5 rounded-full',
                        tone === 'ok' ? 'bg-emerald-500' : 'bg-red-500',
                    )}
                    aria-hidden
                />
            )}
            {children}
        </span>
    );
}

export default function Redis({
    team,
    canManage,
    servers,
    clusters,
    generated_at,
}: Props) {
    const { t, locale } = useTranslation();
    usePoll(30000, { only: ['servers', 'clusters', 'generated_at'] });

    if (!team) {
        return (
            <>
                <Head title={t('Redis')} />
                <div className="mx-auto max-w-md space-y-4 p-8 text-center">
                    <h1 className="text-xl font-semibold">
                        {t('Create a team first')}
                    </h1>
                    <Button asChild>
                        <Link href={teamsIndex()}>{t('Create team')}</Link>
                    </Button>
                </div>
            </>
        );
    }

    const statusLabel: Record<string, string> = {
        online: t('Online'),
        offline: t('Offline'),
        unknown: t('Not checked yet'),
    };

    const roleLabel = (role: string | null) =>
        role === 'master'
            ? t('Master')
            : role === 'slave' || role === 'replica'
              ? t('Replica')
              : (role ?? '–');

    const serverAt = (address: string) =>
        servers.find((server) => `${server.host}:${server.port}` === address)
            ?.name;

    return (
        <>
            <Head title={t('Redis')} />

            <div className="mx-auto w-full max-w-[100rem] space-y-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold">{t('Redis')}</h1>
                        <p className="text-sm text-muted-foreground">
                            {t('Redis servers of the team :team', {
                                team: team.name,
                            })}
                        </p>
                    </div>
                    {canManage && (
                        <Button asChild>
                            <Link href={ServerController.create()}>
                                <Plus className="size-4" />
                                {t('Add server')}
                            </Link>
                        </Button>
                    )}
                </div>

                {servers.length === 0 && clusters.length === 0 ? (
                    <div className="rounded-xl border border-dashed bg-card p-10 text-center">
                        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-muted">
                            <MemoryStick className="size-7 text-muted-foreground" />
                        </div>
                        <p className="font-medium">
                            {t('No Redis servers yet')}
                        </p>
                        <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                            {t(
                                'Add a server and choose the type Redis server, or let the agent of a server report its Redis.',
                            )}
                        </p>
                    </div>
                ) : (
                    <>
                        {clusters.map((cluster) => {
                            const serverOf = (id: string) =>
                                servers.find(
                                    (server) =>
                                        server.metric?.cluster?.myself === id,
                                );
                            // Keys can be browsed through a node the app connects to itself, not through the agent.
                            const entry = servers.find(
                                (server) =>
                                    !server.via_agent &&
                                    cluster.server_ids.includes(server.key),
                            );

                            return (
                                <section
                                    key={cluster.server_ids.join('-')}
                                    className="space-y-4 rounded-xl border bg-card p-5 shadow-xs"
                                    data-test="redis-cluster"
                                >
                                    <div className="flex flex-wrap items-center justify-between gap-2">
                                        <div>
                                            <h2 className="text-base font-semibold">
                                                {t('Redis Cluster')}
                                            </h2>
                                            <p className="mt-0.5 text-sm text-muted-foreground">
                                                {t(
                                                    ':nodes nodes, :masters masters',
                                                    {
                                                        nodes: cluster.known_nodes,
                                                        masters: cluster.size,
                                                    },
                                                )}
                                                {' · '}
                                                {t('Last check :time.', {
                                                    time: timeAgo(
                                                        cluster.collected_at,
                                                        generated_at,
                                                        locale,
                                                    ),
                                                })}
                                            </p>
                                        </div>
                                        <div className="flex items-center gap-2">
                                            {entry && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    asChild
                                                >
                                                    <Link
                                                        href={redisShow(
                                                            entry.id,
                                                        )}
                                                    >
                                                        <KeyRound className="size-4" />
                                                        {t('Keys')}
                                                    </Link>
                                                </Button>
                                            )}
                                            <Badge
                                                tone={
                                                    cluster.state === 'ok'
                                                        ? 'ok'
                                                        : 'bad'
                                                }
                                            >
                                                {cluster.state === 'ok'
                                                    ? t('Cluster is healthy')
                                                    : t('Cluster is down')}
                                            </Badge>
                                        </div>
                                    </div>

                                    <StatStrip className="sm:grid-cols-4">
                                        <Stat
                                            label={t('Slots assigned')}
                                            value={`${cluster.slots_assigned.toLocaleString(locale)} / 16 384`}
                                        />
                                        <Stat
                                            label={t('Failing slots')}
                                            value={String(
                                                cluster.slots_fail +
                                                    cluster.slots_pfail,
                                            )}
                                        />
                                        <Stat
                                            label={t('Config epoch')}
                                            value={String(
                                                cluster.current_epoch,
                                            )}
                                        />
                                        <Stat
                                            label={t('Without agent')}
                                            value={String(
                                                cluster.unmonitored_nodes,
                                            )}
                                        />
                                    </StatStrip>

                                    {cluster.problems.length > 0 && (
                                        <ul className="space-y-1 rounded-lg bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">
                                            {cluster.problems.map(
                                                (problem, index) => (
                                                    <li
                                                        key={index}
                                                        className="flex gap-2"
                                                    >
                                                        <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                                                        <span>
                                                            {problem.type ===
                                                            'state'
                                                                ? t(
                                                                      'The cluster state is :state.',
                                                                      {
                                                                          state: problem.detail,
                                                                      },
                                                                  )
                                                                : problem.type ===
                                                                    'slots_unassigned'
                                                                  ? t(
                                                                        ':count slots are not assigned to any node.',
                                                                        {
                                                                            count: problem.detail,
                                                                        },
                                                                    )
                                                                  : t(
                                                                        'Node :node has a problem.',
                                                                        {
                                                                            node: problem.detail,
                                                                        },
                                                                    )}
                                                        </span>
                                                    </li>
                                                ),
                                            )}
                                        </ul>
                                    )}

                                    <ul className="divide-y overflow-hidden rounded-lg border text-sm">
                                        {[...cluster.nodes]
                                            .sort(
                                                (a, b) =>
                                                    Number(
                                                        b.flags.includes(
                                                            'master',
                                                        ),
                                                    ) -
                                                        Number(
                                                            a.flags.includes(
                                                                'master',
                                                            ),
                                                        ) ||
                                                    a.address.localeCompare(
                                                        b.address,
                                                    ),
                                            )
                                            .map((node) => {
                                                const isMaster =
                                                    node.flags.includes(
                                                        'master',
                                                    );
                                                const bad =
                                                    node.flags.some((flag) =>
                                                        [
                                                            'fail',
                                                            'fail?',
                                                            'handshake',
                                                            'noaddr',
                                                        ].includes(flag),
                                                    ) ||
                                                    node.link_state !==
                                                        'connected';
                                                const master = node.master_id
                                                    ? cluster.nodes.find(
                                                          (other) =>
                                                              other.id ===
                                                              node.master_id,
                                                      )
                                                    : null;

                                                return (
                                                    <li
                                                        key={node.id}
                                                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-2.5"
                                                    >
                                                        <span className="flex min-w-0 items-center gap-2.5">
                                                            <span
                                                                className={cn(
                                                                    'size-2 shrink-0 rounded-full',
                                                                    bad
                                                                        ? 'bg-red-500'
                                                                        : 'bg-emerald-500',
                                                                )}
                                                                aria-hidden
                                                            />
                                                            <span className="min-w-0 truncate">
                                                                <span className="font-medium">
                                                                    {serverOf(
                                                                        node.id,
                                                                    )?.name ??
                                                                        node.address}
                                                                </span>
                                                                <span className="ml-2 font-mono text-xs text-muted-foreground">
                                                                    {
                                                                        node.address
                                                                    }
                                                                </span>
                                                            </span>
                                                        </span>
                                                        <span className="flex flex-wrap items-center gap-1.5">
                                                            {isMaster && (
                                                                <Badge tone="neutral">
                                                                    {t(
                                                                        'Slots: :count',
                                                                        {
                                                                            count: node.slots,
                                                                        },
                                                                    )}
                                                                </Badge>
                                                            )}
                                                            {master && (
                                                                <Badge tone="neutral">
                                                                    {t(
                                                                        'Replica of :master',
                                                                        {
                                                                            master:
                                                                                serverOf(
                                                                                    master.id,
                                                                                )
                                                                                    ?.name ??
                                                                                master.address,
                                                                        },
                                                                    )}
                                                                </Badge>
                                                            )}
                                                            <Badge
                                                                tone={
                                                                    bad
                                                                        ? 'bad'
                                                                        : isMaster
                                                                          ? 'ok'
                                                                          : 'neutral'
                                                                }
                                                            >
                                                                {bad
                                                                    ? node.flags
                                                                          .filter(
                                                                              (
                                                                                  flag,
                                                                              ) =>
                                                                                  flag !==
                                                                                  'myself',
                                                                          )
                                                                          .join(
                                                                              ', ',
                                                                          ) ||
                                                                      node.link_state
                                                                    : isMaster
                                                                      ? t(
                                                                            'Master',
                                                                        )
                                                                      : t(
                                                                            'Replica',
                                                                        )}
                                                            </Badge>
                                                        </span>
                                                    </li>
                                                );
                                            })}
                                    </ul>
                                </section>
                            );
                        })}

                        <ul className="grid gap-4 md:grid-cols-2 2xl:grid-cols-3">
                            {servers.map((server) => {
                                const metric = server.metric;
                                const clientsPercent =
                                    metric && metric.max_clients > 0
                                        ? (metric.connected_clients /
                                              metric.max_clients) *
                                          100
                                        : null;

                                return (
                                    <li
                                        key={server.key}
                                        className="flex flex-col overflow-hidden rounded-xl border bg-card shadow-xs"
                                    >
                                        <div className="flex items-center gap-3 border-b px-5 py-4">
                                            <span className="relative flex size-9 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                                                <MemoryStick className="size-4.5" />
                                                <span
                                                    title={
                                                        statusLabel[
                                                            server.status
                                                        ]
                                                    }
                                                    className={cn(
                                                        'absolute -right-0.5 -bottom-0.5 size-2.5 rounded-full ring-2 ring-card',
                                                        statusDot[
                                                            server.status
                                                        ],
                                                    )}
                                                />
                                            </span>
                                            <div className="min-w-0 flex-1">
                                                <p className="truncate font-semibold">
                                                    {server.name}
                                                </p>
                                                <p className="truncate font-mono text-xs text-muted-foreground">
                                                    {server.via_agent
                                                        ? t('Agent')
                                                        : `${server.host}:${server.port}`}
                                                    {metric?.version &&
                                                        ` · ${metric.version}`}
                                                </p>
                                            </div>
                                            {metric?.role && (
                                                <Badge
                                                    tone={
                                                        metric.role === 'master'
                                                            ? 'ok'
                                                            : 'neutral'
                                                    }
                                                >
                                                    {roleLabel(metric.role)}
                                                </Badge>
                                            )}
                                            {!server.via_agent && (
                                                <Button
                                                    size="sm"
                                                    variant="outline"
                                                    asChild
                                                >
                                                    <Link
                                                        href={redisShow(
                                                            server.id,
                                                        )}
                                                    >
                                                        <KeyRound className="size-4" />
                                                        {t('Keys')}
                                                    </Link>
                                                </Button>
                                            )}
                                        </div>

                                        {metric ? (
                                            <>
                                                <div className="grid flex-1 content-start gap-5 px-5 py-4">
                                                    <div className="grid grid-cols-2 gap-6">
                                                        <Gauge
                                                            label={t('Memory')}
                                                            percent={
                                                                metric.memory_percent
                                                            }
                                                            value={
                                                                metric.memory_percent !==
                                                                null
                                                                    ? `${Math.round(metric.memory_percent)}%`
                                                                    : formatBytes(
                                                                          metric.used_memory,
                                                                      )
                                                            }
                                                            detail={
                                                                metric.memory_percent !==
                                                                null
                                                                    ? `${formatBytes(metric.used_memory)} / ${formatBytes(metric.max_memory)}`
                                                                    : t(
                                                                          'no limit',
                                                                      )
                                                            }
                                                        />
                                                        <Gauge
                                                            label={t('Clients')}
                                                            percent={
                                                                clientsPercent
                                                            }
                                                            value={metric.connected_clients.toLocaleString(
                                                                locale,
                                                            )}
                                                            detail={
                                                                clientsPercent !==
                                                                null
                                                                    ? `${metric.connected_clients} / ${metric.max_clients}`
                                                                    : t(
                                                                          'no limit',
                                                                      )
                                                            }
                                                        />
                                                    </div>

                                                    <StatStrip className="sm:grid-cols-3">
                                                        <Stat
                                                            label={t(
                                                                'Commands/s',
                                                            )}
                                                            value={
                                                                metric.commands_per_second !==
                                                                null
                                                                    ? String(
                                                                          metric.commands_per_second,
                                                                      )
                                                                    : '–'
                                                            }
                                                        />
                                                        <Stat
                                                            label={t(
                                                                'Hit rate',
                                                            )}
                                                            value={
                                                                metric.hit_rate_percent !==
                                                                null
                                                                    ? `${metric.hit_rate_percent} %`
                                                                    : '–'
                                                            }
                                                        />
                                                        <Stat
                                                            label={t('Keys')}
                                                            value={metric.keys_count.toLocaleString(
                                                                locale,
                                                            )}
                                                        />
                                                        <Stat
                                                            label={t('Uptime')}
                                                            value={formatUptime(
                                                                metric.uptime_seconds,
                                                                t,
                                                            )}
                                                        />
                                                        <Stat
                                                            label={t(
                                                                'Evicted keys',
                                                            )}
                                                            value={metric.evicted_keys_total.toLocaleString(
                                                                locale,
                                                            )}
                                                        />
                                                        <Stat
                                                            label={t(
                                                                'Rejected connections',
                                                            )}
                                                            value={metric.rejected_connections_total.toLocaleString(
                                                                locale,
                                                            )}
                                                        />
                                                    </StatStrip>
                                                </div>

                                                <div className="flex flex-wrap items-center gap-1.5 border-t bg-muted/30 px-5 py-3">
                                                    {metric.role ===
                                                    'master' ? (
                                                        <Badge tone="neutral">
                                                            {t(
                                                                'Replicas: :count',
                                                                {
                                                                    count: metric.connected_replicas,
                                                                },
                                                            )}
                                                        </Badge>
                                                    ) : (
                                                        metric.master && (
                                                            <Badge
                                                                tone={
                                                                    metric.master_link_status ===
                                                                    'up'
                                                                        ? 'ok'
                                                                        : 'bad'
                                                                }
                                                            >
                                                                {t(
                                                                    'Replicating from :master',
                                                                    {
                                                                        master:
                                                                            serverAt(
                                                                                metric.master,
                                                                            ) ??
                                                                            metric.master,
                                                                    },
                                                                )}
                                                                {', '}
                                                                {metric.master_link_status ===
                                                                'up'
                                                                    ? t(
                                                                          'link up',
                                                                      )
                                                                    : t(
                                                                          'link down',
                                                                      )}
                                                            </Badge>
                                                        )
                                                    )}
                                                    {metric.persistence_ok !==
                                                        null && (
                                                        <Badge
                                                            tone={
                                                                metric.persistence_ok
                                                                    ? 'ok'
                                                                    : 'bad'
                                                            }
                                                        >
                                                            {metric.persistence_ok
                                                                ? t(
                                                                      'Saving to disk works',
                                                                  )
                                                                : t(
                                                                      'Saving to disk fails',
                                                                  )}
                                                        </Badge>
                                                    )}
                                                    <span className="ml-auto text-xs text-muted-foreground">
                                                        {t(
                                                            'Last check :time.',
                                                            {
                                                                time: timeAgo(
                                                                    metric.collected_at,
                                                                    generated_at,
                                                                    locale,
                                                                ),
                                                            },
                                                        )}
                                                    </span>
                                                </div>
                                            </>
                                        ) : (
                                            <p className="px-5 py-6 text-sm text-muted-foreground">
                                                {server.last_checked_at
                                                    ? t(
                                                          'No data yet. Last check :time.',
                                                          {
                                                              time: timeAgo(
                                                                  server.last_checked_at,
                                                                  generated_at,
                                                                  locale,
                                                              ),
                                                          },
                                                      )
                                                    : t(
                                                          'Waiting for the first check…',
                                                      )}
                                            </p>
                                        )}
                                    </li>
                                );
                            })}
                        </ul>
                    </>
                )}
            </div>
        </>
    );
}

Redis.layout = {
    breadcrumbs: [{ title: 'Redis', href: redisIndex() }],
};
