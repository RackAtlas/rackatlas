import { Link } from '@inertiajs/react';
import { useTranslation } from '@/hooks/use-translation';
import { levelDot } from '@/lib/dashboard';
import type { Evaluated } from '@/lib/dashboard';
import { cn } from '@/lib/utils';
import { show as showServer } from '@/routes/servers';
import type { DashboardBackup } from '@/types';

function average(values: (number | null)[]): number | null {
    const present = values.filter((value): value is number => value !== null);

    return present.length
        ? present.reduce((sum, value) => sum + value, 0) / present.length
        : null;
}

export type SummaryFilter = 'all' | 'attention' | 'healthy';

/** An average with a thin meter under it, so the number can be read at a glance. */
function Meter({ label, value }: { label: string; value: number | null }) {
    return (
        <div className="min-w-0 px-5 py-4">
            <p className="truncate text-xs text-muted-foreground">{label}</p>
            <p className="mt-1 text-2xl leading-none font-semibold tabular-nums">
                {value === null ? '–' : `${Math.round(value)}%`}
            </p>
            <div
                className="mt-3 h-1 overflow-hidden rounded-full bg-muted"
                aria-hidden
            >
                <div
                    className="h-full rounded-full bg-foreground/55"
                    style={{
                        width: `${Math.max(0, Math.min(100, value ?? 0))}%`,
                    }}
                />
            </div>
        </div>
    );
}

/**
 * The fleet at a glance: one sentence that says whether anything needs you, a strip with one bay
 * per server, and the averages. The counts under the strip filter the server list below.
 */
export default function SummaryTiles({
    items,
    backups,
    backupsHref,
    filter,
    onFilter,
}: {
    items: Evaluated[];
    backups: DashboardBackup[];
    backupsHref?: string;
    filter?: SummaryFilter;
    onFilter?: (filter: SummaryFilter) => void;
}) {
    const { t } = useTranslation();

    const count = (...levels: Evaluated['level'][]) =>
        items.filter((item) => levels.includes(item.level)).length;

    const cpu = average(items.map((item) => item.cpu));
    const ram = average(items.map((item) => item.ram));
    const healthy = count('ok');
    const critical = count('critical', 'offline');
    const warnings = count('warning', 'stale');
    const attention = critical + warnings;

    const backupsOk = backups.filter(
        (backup) =>
            backup.last_status !== 'failed' &&
            !backup.overdue &&
            backup.last_run_at !== null,
    ).length;
    const backupsBad = backups.filter(
        (backup) => backup.last_status === 'failed' || backup.overdue,
    ).length;

    const chips: { filter: SummaryFilter; label: string; value: number }[] = [
        { filter: 'all', label: t('All'), value: items.length },
        { filter: 'healthy', label: t('Healthy'), value: healthy },
        { filter: 'attention', label: t('Needs attention'), value: attention },
    ];

    const backupsBody = (
        <>
            <p className="truncate text-xs text-muted-foreground">
                {t('Backups')}
            </p>
            <p
                className={cn(
                    'mt-1 text-2xl leading-none font-semibold tabular-nums',
                    backupsBad > 0 && 'text-danger',
                )}
            >
                {backups.length === 0 ? '–' : `${backupsOk}/${backups.length}`}
            </p>
            <div
                className="mt-3 flex h-1 gap-0.5 overflow-hidden rounded-full"
                aria-hidden
            >
                {backups.length === 0 ? (
                    <span className="flex-1 bg-muted" />
                ) : (
                    backups.map((backup) => (
                        <span
                            key={backup.id}
                            className={cn(
                                'flex-1',
                                backup.last_status === 'failed' ||
                                    backup.overdue
                                    ? 'bg-red-500'
                                    : backup.last_run_at === null
                                      ? 'bg-muted-foreground/30'
                                      : 'bg-emerald-500',
                            )}
                        />
                    ))
                )}
            </div>
        </>
    );

    return (
        <section
            aria-label={t('Summary')}
            className="grid overflow-hidden rounded-xl border bg-card shadow-xs lg:grid-cols-[minmax(0,1fr)_auto]"
        >
            <div className="min-w-0 px-5 py-4">
                <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                    <p
                        className={cn(
                            'text-lg leading-tight font-semibold',
                            critical > 0
                                ? 'text-danger'
                                : warnings > 0
                                  ? 'text-warning'
                                  : '',
                        )}
                    >
                        {attention > 0
                            ? `${t('Needs attention')}: ${attention}`
                            : t('Everything looks fine')}
                    </p>
                    {attention > 0 && (
                        <p className="text-sm text-muted-foreground">
                            {[
                                critical > 0 && `${t('Critical')}: ${critical}`,
                                warnings > 0 && `${t('Warnings')}: ${warnings}`,
                            ]
                                .filter(Boolean)
                                .join(', ')}
                        </p>
                    )}
                </div>

                <div className="mt-3 flex flex-wrap gap-1">
                    {items.map((item) => (
                        <Link
                            key={item.server.id}
                            href={showServer(item.server.id)}
                            title={item.server.name}
                            aria-label={item.server.name}
                            className={cn(
                                'h-7 max-w-12 min-w-2.5 flex-1 rounded-[4px] opacity-90 transition-opacity hover:opacity-100 focus-visible:outline-2 focus-visible:outline-offset-2',
                                levelDot[item.level],
                            )}
                        />
                    ))}
                </div>

                <div className="mt-3 flex flex-wrap gap-1.5">
                    {chips.map((chip) => {
                        const selected = filter === chip.filter;
                        const className = cn(
                            'inline-flex h-7 items-center gap-1.5 rounded-full border px-2.5 text-xs font-medium transition-colors',
                            selected
                                ? 'border-foreground bg-foreground text-background'
                                : 'bg-card text-muted-foreground',
                        );
                        const content = (
                            <>
                                {chip.label}
                                <span className="tabular-nums opacity-70">
                                    {chip.value}
                                </span>
                            </>
                        );

                        return onFilter ? (
                            <button
                                key={chip.filter}
                                type="button"
                                onClick={() => onFilter(chip.filter)}
                                aria-pressed={selected}
                                className={cn(
                                    className,
                                    !selected &&
                                        'hover:border-foreground/30 hover:text-foreground',
                                )}
                                data-test={`overview-filter-${chip.filter}`}
                            >
                                {content}
                            </button>
                        ) : (
                            <span key={chip.filter} className={className}>
                                {content}
                            </span>
                        );
                    })}
                </div>
            </div>

            <div className="grid grid-cols-3 divide-x border-t lg:w-[30rem] lg:border-t-0 lg:border-l">
                <Meter label={t('Average CPU')} value={cpu} />
                <Meter label={t('Average memory')} value={ram} />
                {backupsHref ? (
                    <Link
                        href={backupsHref}
                        className="min-w-0 px-5 py-4 transition-colors hover:bg-muted/50"
                    >
                        {backupsBody}
                    </Link>
                ) : (
                    <div className="min-w-0 px-5 py-4">{backupsBody}</div>
                )}
            </div>
        </section>
    );
}
