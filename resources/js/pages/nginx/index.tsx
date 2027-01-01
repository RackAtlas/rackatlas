import { Head, Link, router, usePoll } from '@inertiajs/react';
import { Globe } from 'lucide-react';
import type { ReactNode } from 'react';
import { ChartCard, Tile, TileStrip } from '@/components/metrics/cards';
import ChartSkeleton from '@/components/metrics/chart-skeleton';
import LineChart from '@/components/metrics/line-chart';
import type { ChartSeries } from '@/components/metrics/line-chart';
import RangePicker from '@/components/metrics/range-picker';
import { IpAddress, IpInfoDialog, TextWithIps } from '@/components/nginx/ip-info';
import LoadView from '@/components/nginx/load-view';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/hooks/use-translation';
import { formatBytes, timeAgo } from '@/lib/dashboard';
import { cn } from '@/lib/utils';
import { index, update } from '@/routes/nginx';
import { show as agentShow } from '@/routes/servers/agent';
import type {
    MetricsRange,
    NginxLoad,
    NginxOverviewRow,
    NginxReport,
    NginxServer,
    NginxTopRow,
} from '@/types';

type Props = {
    team: { id: number; name: string } | null;
    canManage?: boolean;
    range?: MetricsRange;
    ranges?: MetricsRange[];
    site?: string | null;
    server?: NginxServer | null;
    servers?: NginxOverviewRow[];
    report?: NginxReport | null;
    view?: View;
    load?: NginxLoad | null;
};

type View = 'traffic' | 'load';

const RANGE_SECONDS: Record<MetricsRange, number> = {
    '1h': 3600,
    '6h': 21600,
    '24h': 86400,
    '7d': 604800,
    '30d': 2592000,
};

const COLORS = {
    ok: '#10b981',
    redirect: '#3b82f6',
    client: '#f59e0b',
    server: '#ef4444',
    traffic: '#8b5cf6',
    bots: '#a1a1aa',
};

const share = (part: number, whole: number) =>
    whole > 0 ? (part / whole) * 100 : 0;

export default function Nginx({
    team,
    canManage = false,
    range = '24h',
    ranges = [],
    site = null,
    server = null,
    servers = [],
    report,
    view = 'traffic',
    load,
}: Props) {
    const { t, locale } = useTranslation();
    usePoll(30000, { only: ['report', 'load', 'server', 'servers'] });

    const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
    const percent = (value: number) => `${number.format(value)} %`;
    const seconds = (value: number | null) =>
        value === null
            ? '–'
            : value < 1
              ? `${Math.round(value * 1000)} ms`
              : `${number.format(value)} s`;

    const go = (next: {
        server?: number;
        range?: MetricsRange;
        site?: string | null;
        view?: View;
    }) => {
        const nextSite = next.site === undefined ? site : next.site;
        const nextView = next.view ?? view;

        router.get(
            index(),
            {
                ...((next.server ?? server?.id)
                    ? { server: next.server ?? server?.id }
                    : {}),
                range: next.range ?? range,
                ...(nextSite !== null ? { site: nextSite } : {}),
                ...(nextView !== 'traffic' ? { view: nextView } : {}),
            },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    };

    const toggle = (enabled: boolean) =>
        server &&
        router.put(update(server.id), { enabled }, { preserveScroll: true });

    return (
        <>
            <IpInfoDialog />
            <Head title="Nginx" />

            <div className="mx-auto w-full max-w-[100rem] min-w-0 space-y-4 p-4 md:p-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-semibold">
                            {server ? `Nginx · ${server.name}` : 'Nginx'}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {server?.info
                                ? [
                                      server.info.version,
                                      server.info.state,
                                      `${t('Last report')}: ${timeAgo(server.info.checked_at, new Date().toISOString(), locale)}`,
                                  ]
                                      .filter(Boolean)
                                      .join(' · ')
                                : t(
                                      'Traffic of the websites, read from the access logs by the agent',
                                  )}
                        </p>
                    </div>
                    {team && (
                        <div className="flex flex-wrap items-center gap-2">
                            {server?.enabled && canManage && (
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    onClick={() => toggle(false)}
                                >
                                    {t('Switch off')}
                                </Button>
                            )}
                            <RangePicker
                                range={range}
                                ranges={ranges}
                                onChange={(next) => go({ range: next })}
                            />
                        </div>
                    )}
                </div>

                {!team ? null : !server ? (
                    <Overview
                        servers={servers}
                        range={range}
                        number={number}
                        onOpen={(id) => go({ server: id })}
                    />
                ) : !server.enabled ? (
                    <Setup
                        server={server}
                        canManage={canManage}
                        onEnable={() => toggle(true)}
                    />
                ) : (
                    <>
                        {(server.info?.error || server.outdated) && (
                            <p className="rounded-xl border border-amber-500/40 bg-amber-500/10 p-3 text-sm">
                                {server.outdated
                                    ? t(
                                          'This server needs the RackAtlas agent 1.15 or newer (sudo apt update && sudo apt upgrade).',
                                      )
                                    : server.info?.error}
                            </p>
                        )}
                        {!server.outdated && server.info?.error && (
                            <div className="space-y-3 rounded-xl border bg-card p-4 text-sm shadow-xs">
                                <AccessCommands />
                            </div>
                        )}
                        <div className="flex gap-1.5" role="group">
                            {(['traffic', 'load'] as const).map((item) => (
                                <Button
                                    key={item}
                                    size="sm"
                                    variant={
                                        item === view ? 'secondary' : 'ghost'
                                    }
                                    aria-pressed={item === view}
                                    onClick={() => go({ view: item })}
                                >
                                    {item === 'traffic'
                                        ? t('Web traffic')
                                        : t('Load and attacks')}
                                </Button>
                            ))}
                        </div>
                        {view === 'load' ? (
                            report && load ? (
                                <LoadView
                                    report={report}
                                    load={load}
                                    range={range}
                                />
                            ) : (
                                <ChartSkeleton />
                            )
                        ) : !report ? (
                            <ChartSkeleton />
                        ) : !report.has_data ? (
                            <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                                {t(
                                    'No traffic yet. The first numbers arrive two reports after switching on.',
                                )}
                            </p>
                        ) : (
                            <Detail
                                report={report}
                                server={server}
                                range={range}
                                site={site}
                                onSite={(next) => go({ site: next })}
                                number={number}
                                percent={percent}
                                seconds={seconds}
                            />
                        )}
                    </>
                )}
            </div>
        </>
    );
}

function Overview({
    servers,
    range,
    number,
    onOpen,
}: {
    servers: NginxOverviewRow[];
    range: MetricsRange;
    number: Intl.NumberFormat;
    onOpen: (id: number) => void;
}) {
    const { t } = useTranslation();

    if (servers.length === 0) {
        return (
            <p className="rounded-xl border border-dashed p-8 text-center text-sm text-muted-foreground">
                {t('Nginx monitoring needs a server with the RackAtlas agent.')}
            </p>
        );
    }

    return (
        <div className="overflow-x-auto rounded-xl border bg-card shadow-xs">
            <table className="w-full text-sm">
                <thead className="text-xs text-muted-foreground">
                    <tr className="border-b text-left">
                        <th className="p-3 font-medium">{t('Server')}</th>
                        <th className="p-3 text-right font-medium">
                            {t('Requests')} ({range})
                        </th>
                        <th className="p-3 text-right font-medium">
                            {t('Transferred')}
                        </th>
                        <th className="p-3 text-right font-medium">4xx</th>
                        <th className="p-3 text-right font-medium">5xx</th>
                    </tr>
                </thead>
                <tbody>
                    {servers.map((row) => (
                        <tr
                            key={row.id}
                            onClick={() => onOpen(row.id)}
                            className="cursor-pointer border-b last:border-0 hover:bg-muted/50"
                        >
                            <td className="p-3">
                                <button type="button" className="font-medium">
                                    {row.name}
                                </button>
                                <span className="ml-2 text-xs text-muted-foreground">
                                    {!row.enabled
                                        ? t('Off')
                                        : (row.error ?? row.state)}
                                </span>
                            </td>
                            <td className="p-3 text-right tabular-nums">
                                {row.enabled
                                    ? number.format(row.requests)
                                    : '–'}
                            </td>
                            <td className="p-3 text-right tabular-nums">
                                {row.enabled ? formatBytes(row.bytes) : '–'}
                            </td>
                            <td className="p-3 text-right tabular-nums">
                                {row.enabled
                                    ? number.format(row.status_4xx)
                                    : '–'}
                            </td>
                            <td
                                className={cn(
                                    'p-3 text-right tabular-nums',
                                    row.status_5xx > 0 && 'text-danger',
                                )}
                            >
                                {row.enabled
                                    ? number.format(row.status_5xx)
                                    : '–'}
                            </td>
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}

/** Cloudflare also uses codes that are no country (XX unknown, T1 Tor). */
function countryName(code: string, locale: string): string {
    if (!/^[A-Z]{2}$/.test(code)) {
        return code === 'T1' ? 'Tor' : code;
    }

    return new Intl.DisplayNames(locale, { type: 'region' }).of(code) ?? code;
}

const ADM_COMMANDS = 'sudo usermod -aG adm rackatlas-agent';

const PANEL_COMMANDS = `sudo apt install -y acl
sudo setfacl -R -m u:rackatlas-agent:rX /www/wwwlogs
sudo setfacl -d -m u:rackatlas-agent:rX /www/wwwlogs`;

/** The logs of a plain nginx belong to the group adm, those of a panel to its own user. */
function AccessCommands() {
    const { t } = useTranslation();

    return (
        <>
            <p className="text-muted-foreground">
                {t('Logs in /var/log/nginx:')}
            </p>
            <pre className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs">
                {ADM_COMMANDS}
            </pre>
            <p className="text-muted-foreground">
                {t('Logs in /www/wwwlogs (aaPanel):')}
            </p>
            <pre className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs">
                {PANEL_COMMANDS}
            </pre>
        </>
    );
}

/** What has to be done on the server and what is collected, before it is switched on. */
function Setup({
    server,
    canManage,
    onEnable,
}: {
    server: NginxServer;
    canManage: boolean;
    onEnable: () => void;
}) {
    const { t } = useTranslation();

    return (
        <div className="mx-auto max-w-2xl space-y-4 rounded-xl border bg-card p-6 text-sm shadow-xs">
            <div className="flex items-center gap-3">
                <Globe className="size-6 text-muted-foreground" />
                <h2 className="text-base font-semibold">
                    {t('Monitor nginx on this server')}
                </h2>
            </div>
            <p className="text-muted-foreground">
                {t(
                    'The agent sums up the access logs: requests, transferred data, response codes, addresses of visitors, pages and browsers. Log lines and URL parameters are not sent. Addresses of visitors are personal data and are kept for 14 days.',
                )}
            </p>
            <p>{t('1. Allow the agent to read the logs (on the server):')}</p>
            <AccessCommands />
            <p>
                {t(
                    '2. Optional: add rt=$request_time and, behind Cloudflare, cc=$http_cf_ipcountry to the end of log_format to see response times and countries.',
                )}
            </p>
            <pre className="overflow-x-auto rounded-lg bg-muted p-3 font-mono text-xs">
                {`log_format rackatlas '$remote_addr - $remote_user [$time_local] "$request" '
    '$status $body_bytes_sent "$http_referer" "$http_user_agent" '
    'rt=$request_time cc=$http_cf_ipcountry';
access_log /var/log/nginx/access.log rackatlas;`}
            </pre>
            <p className="text-muted-foreground">
                {t(
                    'Each site is named after its log file. Only if all sites write into one access.log, add host=$host as well.',
                )}
            </p>
            <p className="text-muted-foreground">
                {t(
                    'Optional: set NGINX_STATUS in /etc/rackatlas-agent/agent.conf to the address of stub_status to see open connections.',
                )}
            </p>
            <div className="flex flex-wrap gap-2">
                {canManage && (
                    <Button onClick={onEnable}>{t('Switch on')}</Button>
                )}
                {server.outdated && canManage && (
                    <Button variant="outline" asChild>
                        <Link href={agentShow(server.id)}>
                            {t('Update the agent')}
                        </Link>
                    </Button>
                )}
            </div>
        </div>
    );
}

function Detail({
    report,
    server,
    range,
    site,
    onSite,
    number,
    percent,
    seconds,
}: {
    report: NginxReport;
    server: NginxServer;
    range: MetricsRange;
    site: string | null;
    onSite: (site: string | null) => void;
    number: Intl.NumberFormat;
    percent: (value: number) => string;
    seconds: (value: number | null) => string;
}) {
    const { t, locale } = useTranslation();
    const { totals, points, tops } = report;

    const to = Math.floor(new Date(report.generated_at).getTime() / 1000);
    const times = points.map((point) => point.t);
    const chart = (series: ChartSeries[], label: string, format = number) => (
        <LineChart
            times={times}
            series={series}
            from={to - RANGE_SECONDS[range]}
            to={to}
            gap={report.bucket_seconds * 2.5}
            formatValue={(value) => format.format(value)}
            locale={locale}
            label={label}
            height={170}
        />
    );
    const line = (
        key: keyof NginxReport['points'][number],
        label: string,
        color: string,
        area = false,
    ): ChartSeries => ({
        key,
        label,
        color,
        area,
        values: points.map((point) => point[key]),
    });

    const errors = share(totals.status_5xx, totals.requests);
    const clientErrors = share(totals.status_4xx, totals.requests);
    const stub = server.info?.stub;
    const statusLines = [
        line('status_2xx', '2xx', COLORS.ok, true),
        line('status_3xx', '3xx', COLORS.redirect),
        line('status_4xx', '4xx', COLORS.client),
        line('status_5xx', '5xx', COLORS.server),
    ];

    return (
        <>
            {report.sites.length > 1 && (
                <div className="flex flex-wrap gap-1.5">
                    {[null, ...report.sites.map((item) => item.site)].map(
                        (item) => (
                            <Button
                                key={item ?? ''}
                                size="sm"
                                variant={item === site ? 'default' : 'outline'}
                                onClick={() => onSite(item)}
                            >
                                {item ?? t('All sites')}
                            </Button>
                        ),
                    )}
                </div>
            )}

            <TileStrip className="sm:grid-cols-4 2xl:grid-cols-8">
                <Tile
                    title={t('Requests')}
                    value={number.format(totals.requests)}
                    detail={`${number.format(totals.requests / RANGE_SECONDS[range])} /s`}
                />
                <Tile
                    title={t('Busiest second')}
                    value={
                        totals.peak === null
                            ? '–'
                            : `${number.format(totals.peak)} /s`
                    }
                />
                <Tile
                    title={t('Unique addresses')}
                    value={
                        totals.ips === null ? '–' : number.format(totals.ips)
                    }
                    detail={t('most in one report')}
                />
                <Tile
                    title={t('Transferred')}
                    value={formatBytes(totals.bytes)}
                />
                <Tile
                    title={t('Server errors (5xx)')}
                    value={percent(errors)}
                    detail={number.format(totals.status_5xx)}
                    level={
                        errors >= 5
                            ? 'critical'
                            : errors >= 1
                              ? 'warning'
                              : 'ok'
                    }
                />
                <Tile
                    title={t('Client errors (4xx)')}
                    value={percent(clientErrors)}
                    detail={number.format(totals.status_4xx)}
                    level={clientErrors >= 20 ? 'warning' : 'ok'}
                />
                <Tile
                    title={t('Response time')}
                    value={seconds(totals.time_avg)}
                    detail={
                        totals.time_avg === null
                            ? t('Needs rt=$request_time in the log')
                            : `max ${seconds(totals.time_max)} · ≥ 1 s: ${number.format(totals.slow)}`
                    }
                />
                <Tile
                    title={t('Bots and scripts')}
                    value={percent(share(totals.bots, totals.requests))}
                    detail={
                        stub
                            ? `${t('Open connections')}: ${stub.active} (R ${stub.reading} / W ${stub.writing} / ${t('idle')} ${stub.waiting})`
                            : number.format(totals.bots)
                    }
                />
            </TileStrip>

            {!!server.info?.skipped && (
                <p className="text-xs text-muted-foreground">
                    {t(
                        'The last report skipped :size of logs, because there was too much of it.',
                        { size: formatBytes(server.info.skipped) },
                    )}
                </p>
            )}

            <div className="grid gap-4 lg:grid-cols-2">
                <ChartCard
                    title={t('Requests per second')}
                    legend={statusLines}
                >
                    {chart(statusLines, t('Requests per second'))}
                </ChartCard>
                <ChartCard title={t('Traffic per second')}>
                    {chart(
                        [line('bytes', t('Sent'), COLORS.traffic, true)],
                        t('Traffic per second'),
                        {
                            format: (value: number) => formatBytes(value),
                        } as Intl.NumberFormat,
                    )}
                </ChartCard>
                {totals.peak !== null && (
                    <ChartCard title={t('Busiest second')}>
                        {chart(
                            [line('peak', t('Requests'), COLORS.client, true)],
                            t('Busiest second'),
                        )}
                    </ChartCard>
                )}
                {totals.ips !== null && (
                    <ChartCard title={t('Unique addresses')}>
                        {chart(
                            [
                                line(
                                    'ips',
                                    t('Unique addresses'),
                                    COLORS.redirect,
                                    true,
                                ),
                            ],
                            t('Unique addresses'),
                        )}
                    </ChartCard>
                )}
                {totals.time_avg !== null && (
                    <ChartCard title={`${t('Response time')} (s)`}>
                        {chart(
                            [
                                line(
                                    'time_avg',
                                    t('Average'),
                                    COLORS.redirect,
                                    true,
                                ),
                            ],
                            t('Response time'),
                            new Intl.NumberFormat(locale, {
                                maximumFractionDigits: 3,
                            }),
                        )}
                    </ChartCard>
                )}
                {points.some((point) => point.connections !== null) && (
                    <ChartCard title={t('Open connections')}>
                        {chart(
                            [
                                line(
                                    'connections',
                                    t('Open connections'),
                                    COLORS.ok,
                                    true,
                                ),
                            ],
                            t('Open connections'),
                        )}
                    </ChartCard>
                )}
            </div>

            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                <TopList title={t('Pages')} rows={tops.url} number={number} />
                <TopList
                    title={t('Visitor addresses')}
                    rows={tops.ip}
                    number={number}
                    label={(ip) => <IpAddress ip={ip} />}
                />
                {tops.country.length > 0 && (
                    <TopList
                        title={t('Countries')}
                        rows={tops.country}
                        number={number}
                        label={(code) => countryName(code, locale)}
                    />
                )}
                <TopList
                    title={t('Browsers and bots')}
                    rows={tops.agent}
                    number={number}
                />
                <TopList
                    title={t('Server errors (5xx)')}
                    rows={tops.servererror}
                    number={number}
                />
                <TopList
                    title={t('Not found (404)')}
                    rows={tops.notfound}
                    number={number}
                />
                {totals.timed_requests > 0 && (
                    <TopList
                        title={t('Slow pages (1 s and more)')}
                        rows={tops.slow}
                        number={number}
                    />
                )}
                <TopList
                    title={t('Referrers')}
                    rows={tops.referrer}
                    number={number}
                />
                <TopList
                    title={t('Response codes')}
                    rows={tops.code}
                    number={number}
                />
                <TopList
                    title={t('Methods')}
                    rows={tops.method}
                    number={number}
                />
            </div>

            {!!server.info?.errors.length && (
                <ChartCard title={t('Latest nginx errors')}>
                    <ul className="space-y-1 text-xs">
                        {server.info.errors.map((error, i) => (
                            <li key={i} className="flex gap-2">
                                <span className="w-10 shrink-0 text-right tabular-nums">
                                    {error.count}×
                                </span>
                                <span className="w-10 shrink-0 text-muted-foreground">
                                    {error.level}
                                </span>
                                <span className="min-w-0 font-mono break-all">
                                    <TextWithIps text={error.message} />
                                </span>
                            </li>
                        ))}
                    </ul>
                </ChartCard>
            )}
        </>
    );
}

function TopList({
    title,
    rows,
    number,
    label = (value) => value,
}: {
    title: string;
    rows: NginxTopRow[];
    number: Intl.NumberFormat;
    label?: (value: string) => ReactNode;
}) {
    const { t } = useTranslation();
    const peak = rows[0]?.requests ?? 1;

    return (
        <ChartCard title={title}>
            {rows.length === 0 ? (
                <p className="text-xs text-muted-foreground">
                    {t('Nothing in this range')}
                </p>
            ) : (
                <ul className="space-y-0.5 text-xs">
                    {rows.map((row) => (
                        <li
                            key={row.value}
                            className="relative flex items-center justify-between gap-3 px-1.5 py-0.5"
                            title={`${row.value} · ${formatBytes(row.bytes)}`}
                        >
                            <span
                                className="absolute inset-y-0 left-0 rounded bg-muted"
                                style={{
                                    width: `${share(row.requests, peak)}%`,
                                }}
                                aria-hidden
                            />
                            <span className="relative truncate font-mono">
                                {label(row.value)}
                            </span>
                            <span className="relative shrink-0 tabular-nums">
                                {number.format(row.requests)}
                            </span>
                        </li>
                    ))}
                </ul>
            )}
        </ChartCard>
    );
}

Nginx.layout = {
    breadcrumbs: [{ title: 'Nginx', href: index() }],
};
