import { Link } from '@inertiajs/react';
import { ChevronRight } from 'lucide-react';
import { useTranslation } from '@/hooks/use-translation';
import { levelDot, usageLevel } from '@/lib/dashboard';
import type { Evaluated } from '@/lib/dashboard';
import { serverAddress } from '@/lib/server-address';
import { dotClass } from '@/lib/server-colors';
import { cn } from '@/lib/utils';
import { show as showServer } from '@/routes/servers';
import type { DashboardThresholds } from '@/types';

const fill = {
    ok: 'bg-emerald-500',
    warning: 'bg-amber-500',
    critical: 'bg-red-500',
} as const;

const tone = {
    ok: 'text-foreground',
    warning: 'text-amber-600 dark:text-amber-400',
    critical: 'text-red-600 dark:text-red-400',
} as const;

function Meter({
    label,
    value,
    limits,
}: {
    label: string;
    value: number | null;
    limits: { warn: number; critical: number };
}) {
    const level = value === null ? 'ok' : usageLevel(value, limits);

    return (
        <div className="min-w-0 space-y-1">
            <div className="flex items-baseline justify-between gap-1 text-[11px]">
                <span className="text-muted-foreground">{label}</span>
                <span
                    className={cn(
                        'font-medium tabular-nums',
                        value === null ? 'text-muted-foreground' : tone[level],
                    )}
                >
                    {value === null ? '–' : `${Math.round(value)}%`}
                </span>
            </div>
            <div className="h-1.5 overflow-hidden rounded-full bg-muted">
                {value !== null && (
                    <div
                        className={cn('h-full rounded-full', fill[level])}
                        style={{
                            width: `${Math.max(2, Math.min(100, value))}%`,
                        }}
                    />
                )}
            </div>
        </div>
    );
}

/** The servers as tappable cards, for phones where the table would scroll sideways. */
export default function FleetList({
    items,
    thresholds,
}: {
    items: Evaluated[];
    thresholds: DashboardThresholds;
}) {
    const { t } = useTranslation();

    return (
        <ul className="space-y-2" data-test="fleet-list">
            {items.map((item) => {
                const { server, level } = item;
                const bad = level !== 'ok' && level !== 'unknown';

                return (
                    <li key={server.id}>
                        <Link
                            href={showServer(server.id)}
                            prefetch
                            data-native-press
                            className={cn(
                                'block rounded-2xl border bg-card p-3.5 active:bg-muted',
                                bad &&
                                    (level === 'warning' || level === 'stale'
                                        ? 'border-amber-500/40'
                                        : 'border-red-500/40'),
                            )}
                            data-test="server-link"
                        >
                            <div className="flex items-center gap-2.5">
                                <span
                                    className={cn(
                                        'size-2.5 shrink-0 rounded-full',
                                        levelDot[level],
                                    )}
                                />
                                <span className="min-w-0 flex-1">
                                    <span className="flex items-center gap-2">
                                        <span className="truncate font-semibold">
                                            {server.name}
                                        </span>
                                        {server.category && (
                                            <span className="inline-flex shrink-0 items-center gap-1 text-[11px] text-muted-foreground">
                                                <span
                                                    className={cn(
                                                        'size-1.5 rounded-full',
                                                        dotClass(
                                                            server.category
                                                                .color,
                                                        ),
                                                    )}
                                                />
                                                {server.category.name}
                                            </span>
                                        )}
                                    </span>
                                    <span className="block truncate font-mono text-[11px] text-muted-foreground">
                                        {serverAddress(server, t('Agent'))}
                                    </span>
                                </span>
                                <ChevronRight className="size-4 shrink-0 text-muted-foreground/60" />
                            </div>

                            {item.problems.length > 0 && (
                                <p
                                    className={cn(
                                        'mt-2 line-clamp-2 text-xs',
                                        level === 'warning' || level === 'stale'
                                            ? tone.warning
                                            : tone.critical,
                                    )}
                                >
                                    {item.problems
                                        .map((problem) => problem.message)
                                        .join(' · ')}
                                </p>
                            )}

                            {server.metrics && (
                                <div className="mt-3 grid grid-cols-3 gap-3">
                                    <Meter
                                        label={t('CPU')}
                                        value={item.cpu}
                                        limits={thresholds.cpu}
                                    />
                                    <Meter
                                        label={t('RAM')}
                                        value={item.ram}
                                        limits={thresholds.ram}
                                    />
                                    <Meter
                                        label={t('Disk')}
                                        value={item.disk}
                                        limits={thresholds.disk}
                                    />
                                </div>
                            )}
                        </Link>
                    </li>
                );
            })}
        </ul>
    );
}
