import RecentErrors from '@/components/dashboard/recent-errors';
import RecentLogs from '@/components/dashboard/recent-logs';
import { useTranslation } from '@/hooks/use-translation';
import { formatUptime, timeAgo } from '@/lib/dashboard';
import { cn } from '@/lib/utils';
import type {
    DashboardError,
    DashboardLog,
    MetricsIncident,
    MetricsReport,
} from '@/types';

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

export default function ServerEvents({
    alerts,
    logs,
    errors,
    report,
    generatedAt,
}: {
    alerts: MetricsIncident[];
    logs: DashboardLog[];
    errors: DashboardError[];
    report: MetricsReport | null;
    generatedAt: string;
}) {
    const { t, locale } = useTranslation();
    const ago = (iso: string) => timeAgo(iso, generatedAt, locale);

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

        if (alert.key === 'web:down') {
            return t('nginx is not running');
        }

        if (alert.key === 'web:spike') {
            return t('Unusually high web traffic');
        }

        if (alert.key === 'web:errors') {
            return t('The website returns server errors');
        }

        if (alert.key === 'web:address') {
            return t('One address makes much of the traffic');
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

    const incidentLabel = (incident: MetricsIncident): string => {
        if (incident.type === 'offline') {
            return t('Server was offline');
        }

        if (incident.key === 'cpu') {
            return t('High CPU usage');
        }

        if (incident.key === 'ram') {
            return t('High memory usage');
        }

        if (incident.key.startsWith('disk:')) {
            return t('Disk :mount almost full', {
                mount: incident.key.slice(5),
            });
        }

        if (incident.key.startsWith('unit:')) {
            return t('Service :unit has failed', {
                unit: incident.key.slice(5),
            });
        }

        return incident.key;
    };

    const durationOf = (incident: MetricsIncident): string => {
        const end = incident.resolved_at
            ? new Date(incident.resolved_at).getTime()
            : new Date(generatedAt).getTime();

        return formatUptime(
            Math.max(60, (end - new Date(incident.opened_at).getTime()) / 1000),
            t,
        );
    };

    return (
        <div className="space-y-4">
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
                                {typeof alert.context?.summary === 'string' && (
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

            {report && (
                <section className="space-y-3 rounded-xl border bg-card p-4 shadow-xs">
                    <h2 className="text-sm font-medium">
                        {t('Incidents and restarts')}
                    </h2>

                    {report.incidents.length === 0 &&
                    report.restarts.length === 0 ? (
                        <p className="text-sm text-muted-foreground">
                            {t('No incident in this period.')}
                        </p>
                    ) : (
                        <ul className="divide-y">
                            {report.incidents.map((incident) => (
                                <li
                                    key={incident.id}
                                    className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm"
                                >
                                    <span
                                        className={cn(
                                            'size-2 shrink-0 rounded-full',
                                            incident.resolved_at
                                                ? 'bg-emerald-500'
                                                : 'bg-red-500',
                                        )}
                                    />
                                    <span className="font-medium">
                                        {incidentLabel(incident)}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                        {new Date(
                                            incident.opened_at,
                                        ).toLocaleString(locale)}{' '}
                                        ·{' '}
                                        {incident.resolved_at
                                            ? t('lasted :time', {
                                                  time: durationOf(incident),
                                              })
                                            : t('still open')}
                                    </span>
                                </li>
                            ))}
                            {report.restarts.map((time) => (
                                <li
                                    key={time}
                                    className="flex flex-wrap items-center gap-x-3 gap-y-1 py-2 text-sm"
                                >
                                    <span className="size-2 shrink-0 rounded-full bg-zinc-400" />
                                    <span className="font-medium">
                                        {t('Server restarted')}
                                    </span>
                                    <span className="text-xs text-muted-foreground">
                                        {new Date(time * 1000).toLocaleString(
                                            locale,
                                        )}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    )}
                </section>
            )}

            <RecentLogs logs={logs} generatedAt={generatedAt} hours={168} />
            <RecentErrors
                errors={errors}
                generatedAt={generatedAt}
                hours={168}
            />
        </div>
    );
}
