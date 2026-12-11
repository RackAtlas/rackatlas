import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

const levelText = {
    ok: '',
    warning: 'text-warning',
    critical: 'text-danger',
} as const;

const levelFill = {
    ok: 'bg-emerald-500',
    warning: 'bg-amber-500',
    critical: 'bg-red-500',
} as const;

/**
 * One figure with its label. With `percent` it also draws a meter, so a share reads at a glance.
 */
export function Tile({
    title,
    value,
    detail,
    level = 'ok',
    percent,
}: {
    title: string;
    value: ReactNode;
    detail?: ReactNode;
    level?: 'ok' | 'warning' | 'critical';
    percent?: number | null;
}) {
    return (
        <div className="min-w-0 rounded-xl border bg-card p-4 shadow-xs">
            <p className="truncate text-xs text-muted-foreground">{title}</p>
            <p
                className={cn(
                    'mt-1 text-xl leading-tight font-semibold tabular-nums sm:text-2xl',
                    levelText[level],
                )}
            >
                {value}
            </p>
            {percent !== undefined && (
                <div
                    className="mt-2 h-1 overflow-hidden rounded-full bg-muted"
                    aria-hidden
                >
                    <div
                        className={cn('h-full rounded-full', levelFill[level])}
                        style={{
                            width: `${Math.max(0, Math.min(100, percent ?? 0))}%`,
                        }}
                    />
                </div>
            )}
            {detail && (
                <p className="mt-1.5 line-clamp-2 text-xs break-words text-muted-foreground">
                    {detail}
                </p>
            )}
        </div>
    );
}

/**
 * Tiles joined into one panel, divided by hairlines. Pass the grid columns in `className`.
 */
export function TileStrip({
    children,
    className,
}: {
    children: ReactNode;
    className?: string;
}) {
    return (
        <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
            <div
                className={cn(
                    '-mr-px -mb-px grid grid-cols-2 *:rounded-none *:border-0 *:border-r *:border-b *:shadow-none',
                    className,
                )}
            >
                {children}
            </div>
        </div>
    );
}

export function ChartCard({
    title,
    summary,
    legend,
    children,
    className,
}: {
    title: string;
    summary?: ReactNode;
    legend?: { label: string; color: string }[];
    children: ReactNode;
    className?: string;
}) {
    return (
        <section
            className={cn(
                'min-w-0 space-y-3 rounded-xl border bg-card p-4 shadow-xs',
                className,
            )}
        >
            <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
                <h2 className="text-sm font-semibold">{title}</h2>
                {summary && (
                    <p className="text-xs text-muted-foreground">{summary}</p>
                )}
            </div>
            {children}
            {legend && (
                <ul className="flex flex-wrap gap-x-4 gap-y-1 text-xs text-muted-foreground">
                    {legend.map((item) => (
                        <li
                            key={item.label}
                            className="flex items-center gap-1.5"
                        >
                            <span
                                className="inline-block h-0.5 w-3 rounded-full"
                                style={{ backgroundColor: item.color }}
                            />
                            {item.label}
                        </li>
                    ))}
                </ul>
            )}
        </section>
    );
}
