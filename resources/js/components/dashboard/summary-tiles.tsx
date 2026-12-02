import { Link } from '@inertiajs/react';
import { useTranslation } from '@/hooks/use-translation';
import type { Evaluated } from '@/lib/dashboard';
import { cn } from '@/lib/utils';
import type { DashboardBackup } from '@/types';

function average(values: (number | null)[]): number | null {
    const present = values.filter((value): value is number => value !== null);

    return present.length
        ? present.reduce((sum, value) => sum + value, 0) / present.length
        : null;
}

export type SummaryFilter = 'all' | 'attention' | 'healthy';

type Tile = {
    label: string;
    value: string;
    tone: string;
    filter?: SummaryFilter;
    href?: string;
};

/**
 * The fleet in a few numbers. The status tiles double as the filter of the server list below.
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
    const critical = count('critical', 'offline');
    const warnings = count('warning', 'stale');

    const backupsOk = backups.filter(
        (backup) =>
            backup.last_status !== 'failed' &&
            !backup.overdue &&
            backup.last_run_at !== null,
    ).length;
    const backupsBad = backups.filter(
        (backup) => backup.last_status === 'failed' || backup.overdue,
    ).length;

    const tiles: Tile[] = [
        {
            label: t('Servers'),
            value: String(items.length),
            tone: '',
            filter: 'all',
        },
        {
            label: t('Healthy'),
            value: String(count('ok')),
            tone: 'text-emerald-600 dark:text-emerald-400',
            filter: 'healthy',
        },
        {
            label: t('Warnings'),
            value: String(warnings),
            tone: warnings > 0 ? 'text-amber-600 dark:text-amber-400' : '',
            filter: 'attention',
        },
        {
            label: t('Critical'),
            value: String(critical),
            tone: critical > 0 ? 'text-red-600 dark:text-red-400' : '',
            filter: 'attention',
        },
        {
            label: t('Average CPU'),
            value: cpu === null ? '–' : `${Math.round(cpu)}%`,
            tone: '',
        },
        {
            label: t('Average memory'),
            value: ram === null ? '–' : `${Math.round(ram)}%`,
            tone: '',
        },
        {
            label: t('Backups'),
            value:
                backups.length === 0 ? '–' : `${backupsOk}/${backups.length}`,
            tone: backupsBad > 0 ? 'text-red-600 dark:text-red-400' : '',
            href: backupsHref,
        },
    ];

    return (
        <section
            aria-label={t('Summary')}
            className="-mx-4 flex [scrollbar-width:none] gap-px overflow-x-auto border-y bg-border sm:mx-0 sm:grid sm:grid-cols-4 sm:overflow-hidden sm:rounded-xl sm:border xl:grid-cols-7"
        >
            {tiles.map((tile) => {
                const body = (
                    <>
                        <p className="truncate text-xs text-muted-foreground">
                            {tile.label}
                        </p>
                        <p
                            className={cn(
                                'mt-0.5 font-display text-3xl leading-none font-semibold tabular-nums sm:text-4xl',
                                tile.tone,
                            )}
                        >
                            {tile.value}
                        </p>
                    </>
                );
                const base =
                    'min-w-28 shrink-0 bg-card px-4 py-3 text-left sm:min-w-0 sm:py-3.5';
                const interactive =
                    'transition-colors hover:bg-muted/60 focus-visible:relative focus-visible:outline-2 focus-visible:outline-ring';

                if (tile.filter && onFilter) {
                    const selected = filter === tile.filter;

                    return (
                        <button
                            key={tile.label}
                            type="button"
                            onClick={() =>
                                onFilter(
                                    selected && tile.filter !== 'all'
                                        ? 'all'
                                        : tile.filter!,
                                )
                            }
                            aria-pressed={selected}
                            className={cn(
                                base,
                                interactive,
                                selected &&
                                    tile.filter !== 'all' &&
                                    'bg-primary/[0.07] shadow-[inset_0_-2px_0_var(--color-primary)]',
                            )}
                            data-test={`overview-filter-${tile.filter}`}
                        >
                            {body}
                        </button>
                    );
                }

                if (tile.href) {
                    return (
                        <Link
                            key={tile.label}
                            href={tile.href}
                            className={cn(base, interactive)}
                        >
                            {body}
                        </Link>
                    );
                }

                return (
                    <div key={tile.label} className={base}>
                        {body}
                    </div>
                );
            })}
        </section>
    );
}
