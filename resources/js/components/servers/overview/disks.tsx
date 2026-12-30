import UsageBar from '@/components/dashboard/usage-bar';
import { ChartCard } from '@/components/metrics/cards';
import { useTranslation } from '@/hooks/use-translation';
import { formatBytes, percent, usageLevel } from '@/lib/dashboard';
import type {
    DashboardThresholds,
    MetricsCurrent,
    MetricsReport,
} from '@/types';

export default function ServerDisks({
    current,
    report,
    thresholds,
}: {
    current: MetricsCurrent;
    report: MetricsReport | null;
    thresholds: DashboardThresholds;
}) {
    const { t } = useTranslation();

    return (
        <ChartCard title={t('Disks now')}>
            <ul className="divide-y">
                {current.disks.map((disk) => {
                    const used = percent(disk.used_bytes, disk.total_bytes);
                    const forecast = report?.forecast[disk.mount];

                    return (
                        <li
                            key={disk.mount}
                            className="grid gap-2 py-3 sm:grid-cols-[minmax(0,1fr)_minmax(0,2fr)_minmax(0,1.2fr)] sm:items-center sm:gap-4"
                        >
                            <div className="min-w-0">
                                <p className="truncate font-mono text-sm">
                                    {disk.mount}
                                </p>
                                <p className="truncate text-xs text-muted-foreground">
                                    {disk.device} · {disk.filesystem}
                                </p>
                            </div>
                            <UsageBar
                                label={`${formatBytes(disk.used_bytes)} / ${formatBytes(disk.total_bytes)}`}
                                value={used}
                                level={usageLevel(used, thresholds.disk)}
                                detail={t(':free free', {
                                    free: formatBytes(
                                        Math.max(
                                            0,
                                            disk.total_bytes - disk.used_bytes,
                                        ),
                                    ),
                                })}
                            />
                            <p className="text-xs text-muted-foreground sm:text-right">
                                {forecast
                                    ? forecast.days !== null &&
                                      forecast.days < 365
                                        ? t(
                                              'Grows :size/day, full in about :days days',
                                              {
                                                  size: formatBytes(
                                                      Math.max(
                                                          0,
                                                          forecast.per_day,
                                                      ),
                                                  ),
                                                  days: Math.round(
                                                      forecast.days,
                                                  ),
                                              },
                                          )
                                        : t('Not growing noticeably')
                                    : t(
                                          'Forecast needs at least a day of data',
                                      )}
                            </p>
                        </li>
                    );
                })}
            </ul>
        </ChartCard>
    );
}
