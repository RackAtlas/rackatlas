import { Head, Link, usePoll } from '@inertiajs/react';
import { AlertTriangle, KeyRound, MemoryStick, Plus } from 'lucide-react';
import { useState } from 'react';
import ServerController from '@/actions/App/Http/Controllers/Servers/ServerController';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/hooks/use-translation';
import { formatBytes, formatUptime, timeAgo } from '@/lib/dashboard';
import { cn } from '@/lib/utils';
import { index as redisIndex, show as redisShow } from '@/routes/redis';
import { index as teamsIndex } from '@/routes/teams';
import type {
    RedisCluster,
    RedisMetric,
    RedisSummary,
    ServerStatus,
} from '@/types';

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

const clientsPercentOf = (metric: RedisMetric): number | null =>
    metric.max_clients > 0
        ? (metric.connected_clients / metric.max_clients) * 100
        : null;

type Issue =
    | 'offline'
    | 'link_down'
    | 'persistence'
    | 'memory_full'
    | 'clients_full';

/** What is wrong with a server right now, the most serious first. */
const issuesOf = ({ status, metric }: RedisSummary): Issue[] => {
    const issues: Issue[] = [];

    if (status === 'offline') {
        issues.push('offline');
    }

    if (!metric) {
        return issues;
    }

    if (
        metric.role !== 'master' &&
        metric.master &&
        metric.master_link_status !== 'up'
    ) {
        issues.push('link_down');
    }

    if (metric.persistence_ok === false) {
        issues.push('persistence');
    }

    if (level(metric.memory_percent ?? 0) !== 'ok') {
        issues.push('memory_full');
    }

    if (level(clientsPercentOf(metric) ?? 0) !== 'ok') {
        issues.push('clients_full');
    }

    return issues;
};

const columns =
    '@2xl:grid-cols-[minmax(0,1.7fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_minmax(0,1.4fr)_2.25rem]';

/** A column of a server row: the figure and a line that explains it. */
function Cell({
    label,
    value,
    detail,
    percent = null,
}: {
    /** Shown only when the columns are stacked and there is no table header. */
    label: string;
    value: React.ReactNode;
    detail?: React.ReactNode;
    percent?: number | null;
}) {
    const tone = percent === null ? 'ok' : level(percent);

    return (
        <div className="min-w-0">
            <p className="text-xs text-muted-foreground @2xl:sr-only">
                {label}
            </p>
            <p
                className={cn(
                    'text-sm font-semibold tabular-nums',
                    meterText[tone],
                )}
            >
                {value}
            </p>
            {percent !== null && (
                <div
                    className="my-1 h-1 overflow-hidden rounded-full bg-muted"
                    aria-hidden
                >
                    <div
                        className={cn('h-full rounded-full', meterFill[tone])}
                        style={{
                            width: `${Math.max(0, Math.min(100, percent))}%`,
                        }}
                    />
                </div>
            )}
            {detail && (
                <p className="text-xs break-words text-muted-foreground tabular-nums">
                    {detail}
                </p>
            )}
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
    const [onlyProblems, setOnlyProblems] = useState(false);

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

    const troubled = servers.filter((server) => issuesOf(server).length > 0);
    // Once the last problem goes away the whole list comes back.
    const filtering = onlyProblems && troubled.length > 0;
    const visible = [...(filtering ? troubled : servers)].sort(
        (a, b) =>
            Number(issuesOf(b).length > 0) - Number(issuesOf(a).length > 0) ||
            a.name.localeCompare(b.name),
    );

    return (
        <>
            <Head title={t('Redis')} />

            <div className="mx-auto w-full max-w-[100rem] space-y-4 p-4 md:p-6">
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
                                    className="space-y-3 rounded-xl border bg-card p-4 shadow-xs"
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

                                    <dl className="flex flex-wrap gap-x-6 gap-y-1 text-sm">
                                        {[
                                            [
                                                t('Slots assigned'),
                                                `${cluster.slots_assigned.toLocaleString(locale)} / 16 384`,
                                            ],
                                            [
                                                t('Failing slots'),
                                                cluster.slots_fail +
                                                    cluster.slots_pfail,
                                            ],
                                            [
                                                t('Config epoch'),
                                                cluster.current_epoch,
                                            ],
                                            [
                                                t('Without agent'),
                                                cluster.unmonitored_nodes,
                                            ],
                                        ].map(([label, value]) => (
                                            <div
                                                key={label}
                                                className="flex gap-1.5"
                                            >
                                                <dt className="text-muted-foreground">
                                                    {label}
                                                </dt>
                                                <dd className="font-medium tabular-nums">
                                                    {value}
                                                </dd>
                                            </div>
                                        ))}
                                    </dl>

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
                                                        className="flex flex-wrap items-center justify-between gap-2 px-3 py-1.5"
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

                        {troubled.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                                {[false, true].map((problems) => (
                                    <Button
                                        key={String(problems)}
                                        size="sm"
                                        variant={
                                            filtering === problems
                                                ? 'default'
                                                : 'outline'
                                        }
                                        aria-pressed={filtering === problems}
                                        onClick={() =>
                                            setOnlyProblems(problems)
                                        }
                                    >
                                        {problems ? t('Problems') : t('All')}
                                        <span className="tabular-nums opacity-70">
                                            {problems
                                                ? troubled.length
                                                : servers.length}
                                        </span>
                                    </Button>
                                ))}
                            </div>
                        )}

                        {visible.length > 0 && (
                            <div className="@container overflow-hidden rounded-xl border bg-card shadow-xs">
                                <div
                                    className={cn(
                                        'hidden gap-3 border-b bg-muted/40 px-4 py-2 text-xs font-medium text-muted-foreground @2xl:grid',
                                        columns,
                                    )}
                                    aria-hidden
                                >
                                    <span>{t('Server')}</span>
                                    <span>{t('Memory')}</span>
                                    <span>{t('Clients')}</span>
                                    <span>{t('Commands/s')}</span>
                                    <span>{t('Keys')}</span>
                                    <span>{t('Status')}</span>
                                </div>
                                <ul className="divide-y">
                                    {visible.map((server) => {
                                        const metric = server.metric;
                                        const issues = issuesOf(server);
                                        const lastCheck =
                                            metric?.collected_at ??
                                            server.last_checked_at;
                                        const checked = lastCheck
                                            ? t('Last check :time.', {
                                                  time: timeAgo(
                                                      lastCheck,
                                                      generated_at,
                                                      locale,
                                                  ),
                                              })
                                            : t('Waiting for the first check…');

                                        return (
                                            <li
                                                key={server.key}
                                                className={cn(
                                                    'grid grid-cols-2 gap-3 border-l-2 border-l-transparent px-4 py-3 @lg:grid-cols-3',
                                                    columns,
                                                    issues.length > 0 &&
                                                        'border-l-red-500',
                                                )}
                                            >
                                                <div className="col-span-full min-w-0 @2xl:col-span-1">
                                                    <p className="flex items-center gap-2 text-sm font-semibold">
                                                        <span
                                                            title={
                                                                statusLabel[
                                                                    server
                                                                        .status
                                                                ]
                                                            }
                                                            className={cn(
                                                                'size-2 shrink-0 rounded-full',
                                                                statusDot[
                                                                    server
                                                                        .status
                                                                ],
                                                            )}
                                                        />
                                                        <span className="min-w-0 break-words">
                                                            {server.name}
                                                        </span>
                                                    </p>
                                                    <p className="text-xs break-words text-muted-foreground">
                                                        {[
                                                            server.via_agent
                                                                ? t('Agent')
                                                                : `${server.host}:${server.port}`,
                                                            metric?.version,
                                                            metric?.role &&
                                                                roleLabel(
                                                                    metric.role,
                                                                ),
                                                        ]
                                                            .filter(Boolean)
                                                            .join(' · ')}
                                                    </p>
                                                    <p className="text-xs text-muted-foreground">
                                                        {metric &&
                                                            `${t('Uptime')} ${formatUptime(metric.uptime_seconds, t)} · `}
                                                        {checked}
                                                    </p>
                                                </div>

                                                {metric ? (
                                                    <>
                                                        <Cell
                                                            label={t('Memory')}
                                                            value={
                                                                metric.memory_percent !==
                                                                null
                                                                    ? `${Math.round(metric.memory_percent)}%`
                                                                    : formatBytes(
                                                                          metric.used_memory,
                                                                      )
                                                            }
                                                            percent={
                                                                metric.memory_percent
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
                                                        <Cell
                                                            label={t('Clients')}
                                                            value={
                                                                metric.max_clients >
                                                                0
                                                                    ? `${metric.connected_clients} / ${metric.max_clients}`
                                                                    : metric.connected_clients
                                                            }
                                                            percent={clientsPercentOf(
                                                                metric,
                                                            )}
                                                            detail={`${t('Rejected connections')}: ${metric.rejected_connections_total.toLocaleString(locale)}`}
                                                        />
                                                        <Cell
                                                            label={t(
                                                                'Commands/s',
                                                            )}
                                                            value={
                                                                metric.commands_per_second ??
                                                                '–'
                                                            }
                                                            detail={`${t('Hit rate')}: ${metric.hit_rate_percent !== null ? `${metric.hit_rate_percent} %` : '–'}`}
                                                        />
                                                        <Cell
                                                            label={t('Keys')}
                                                            value={metric.keys_count.toLocaleString(
                                                                locale,
                                                            )}
                                                            detail={`${t('Evicted keys')}: ${metric.evicted_keys_total.toLocaleString(locale)}`}
                                                        />
                                                        <div className="min-w-0 space-y-1 text-xs">
                                                            {server.status ===
                                                                'offline' && (
                                                                <p className="text-danger">
                                                                    {t(
                                                                        'Offline',
                                                                    )}
                                                                </p>
                                                            )}
                                                            {metric.role ===
                                                            'master' ? (
                                                                <p>
                                                                    {t(
                                                                        'Replicas: :count',
                                                                        {
                                                                            count: metric.connected_replicas,
                                                                        },
                                                                    )}
                                                                </p>
                                                            ) : (
                                                                metric.master && (
                                                                    <p
                                                                        className={cn(
                                                                            'break-words',
                                                                            metric.master_link_status !==
                                                                                'up' &&
                                                                                'text-danger',
                                                                        )}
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
                                                                    </p>
                                                                )
                                                            )}
                                                            {metric.persistence_ok !==
                                                                null && (
                                                                <p
                                                                    className={
                                                                        metric.persistence_ok
                                                                            ? 'text-muted-foreground'
                                                                            : 'text-danger'
                                                                    }
                                                                >
                                                                    {metric.persistence_ok
                                                                        ? t(
                                                                              'Saving to disk works',
                                                                          )
                                                                        : t(
                                                                              'Saving to disk fails',
                                                                          )}
                                                                </p>
                                                            )}
                                                        </div>
                                                    </>
                                                ) : (
                                                    <p className="col-span-full text-sm text-muted-foreground @2xl:col-span-5">
                                                        {t(
                                                            'Waiting for the first check…',
                                                        )}
                                                    </p>
                                                )}

                                                {!server.via_agent && (
                                                    <Button
                                                        size="icon"
                                                        variant="outline"
                                                        className="@2xl:col-start-7 @2xl:row-start-1"
                                                        asChild
                                                    >
                                                        <Link
                                                            href={redisShow(
                                                                server.id,
                                                            )}
                                                            aria-label={t(
                                                                'Keys',
                                                            )}
                                                            title={t('Keys')}
                                                        >
                                                            <KeyRound className="size-4" />
                                                        </Link>
                                                    </Button>
                                                )}
                                            </li>
                                        );
                                    })}
                                </ul>
                            </div>
                        )}
                    </>
                )}
            </div>
        </>
    );
}

Redis.layout = {
    breadcrumbs: [{ title: 'Redis', href: redisIndex() }],
};
