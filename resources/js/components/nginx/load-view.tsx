import { TriangleAlert } from 'lucide-react';
import { ChartCard, Tile, TileStrip } from '@/components/metrics/cards';
import LineChart from '@/components/metrics/line-chart';
import { IpAddress } from '@/components/nginx/ip-info';
import { useTranslation } from '@/hooks/use-translation';
import { timeAgo } from '@/lib/dashboard';
import type { MetricsRange, NginxLoad, NginxReport } from '@/types';

const RANGE_SECONDS: Record<MetricsRange, number> = {
    '1h': 3600,
    '6h': 21600,
    '24h': 86400,
    '7d': 604800,
    '30d': 2592000,
};

type Point = { t: number; value: number | null };

/** The web traffic next to what the machine did at the same time, one small chart each on a shared axis. */
export default function LoadView({
    report,
    load,
    range,
}: {
    report: NginxReport;
    load: NginxLoad;
    range: MetricsRange;
}) {
    const { t, locale } = useTranslation();
    const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
    const to = Math.floor(new Date(report.generated_at).getTime() / 1000);

    const ratio =
        load.now_rps !== null && load.usual_rps !== null && load.usual_rps > 0
            ? load.now_rps / load.usual_rps
            : null;

    const nginx = (key: 'requests' | 'peak' | 'ips' | 'status_5xx'): Point[] =>
        report.points.map((point) => ({ t: point.t, value: point[key] }));
    const tcp = (
        key: 'new_connections' | 'syn_recv' | 'conntrack_pct',
    ): Point[] => load.tcp.map((point) => ({ t: point.t, value: point[key] }));

    const charts: [string, Point[], string][] = [
        [t('Requests per second'), nginx('requests'), '#10b981'],
        [t('Busiest second'), nginx('peak'), '#f59e0b'],
        [t('Unique addresses'), nginx('ips'), '#3b82f6'],
        [t('Server errors per second (5xx)'), nginx('status_5xx'), '#ef4444'],
        [
            t('New TCP connections per second'),
            tcp('new_connections'),
            '#8b5cf6',
        ],
        [t('Half-open connections (SYN_RECV)'), tcp('syn_recv'), '#f43f5e'],
        [t('Incoming packets per second'), load.packets, '#06b6d4'],
        [t('Connection table used (%)'), tcp('conntrack_pct'), '#a16207'],
        [t('CPU usage (%)'), load.cpu, '#6366f1'],
    ];

    const alertText: Record<string, string> = {
        'web:down': t('nginx is not running'),
        'web:spike': t('Unusually high web traffic'),
        'web:errors': t('The website returns server errors'),
        'web:address': t('One address makes much of the traffic'),
    };

    return (
        <>
            {load.alerts.map((alert) => (
                <p
                    key={alert.key}
                    className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-sm"
                >
                    <TriangleAlert className="size-4 shrink-0 text-danger" />
                    <span className="font-medium">
                        {alertText[alert.key] ?? alert.key}
                    </span>
                    <span className="text-muted-foreground">
                        {timeAgo(
                            alert.opened_at,
                            new Date().toISOString(),
                            locale,
                        )}
                    </span>
                </p>
            ))}

            <TileStrip className="sm:grid-cols-4">
                <Tile
                    title={t('Requests per second now')}
                    value={
                        load.now_rps === null
                            ? '–'
                            : number.format(load.now_rps)
                    }
                />
                <Tile
                    title={t('Usual at this time')}
                    value={
                        load.usual_rps === null
                            ? '–'
                            : number.format(load.usual_rps)
                    }
                    detail={
                        load.usual_rps === null
                            ? t('Not enough history yet')
                            : undefined
                    }
                />
                <Tile
                    title={t('Compared with usual')}
                    value={ratio === null ? '–' : `${number.format(ratio)}×`}
                    level={
                        ratio !== null && ratio >= 4 && (load.now_rps ?? 0) >= 5
                            ? 'critical'
                            : ratio !== null && ratio >= 2
                              ? 'warning'
                              : 'ok'
                    }
                />
                <Tile
                    title={t('Busiest address')}
                    value={
                        load.address
                            ? `${number.format(load.address.share)} %`
                            : '–'
                    }
                    detail={
                        load.address && <IpAddress ip={load.address.ip} />
                    }
                    level={
                        load.address && load.address.share >= 40
                            ? 'warning'
                            : 'ok'
                    }
                />
            </TileStrip>

            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                {charts.map(([title, points, color]) => (
                    <ChartCard key={title} title={title}>
                        <LineChart
                            times={points.map((point) => point.t)}
                            series={[
                                {
                                    key: title,
                                    label: title,
                                    color,
                                    area: true,
                                    values: points.map((point) => point.value),
                                },
                            ]}
                            from={to - RANGE_SECONDS[range]}
                            to={to}
                            gap={report.bucket_seconds * 2.5}
                            formatValue={(value) => number.format(value)}
                            locale={locale}
                            label={title}
                            height={130}
                        />
                    </ChartCard>
                ))}
            </div>
        </>
    );
}
