import {
    AlertTriangle,
    CheckCircle2,
    MinusCircle,
    XCircle,
} from 'lucide-react';
import { useSyncExternalStore } from 'react';
import { useTranslation } from '@/hooks/use-translation';

export type StatusState = 'up' | 'down' | 'pending' | 'paused';

export type StatusDay = { day: string; uptime: number | null };

export type StatusLook = {
    title: string;
    description: string | null;
    footer: string | null;
    website_url: string | null;
    logo_url: string | null;
    accent: string;
    theme: 'auto' | 'light' | 'dark';
    history_days: number;
};

export type StatusRow = {
    id: number;
    name: string;
    section: string | null;
    status: StatusState;
    uptime: number | null;
    response_ms: number | null;
    days: StatusDay[];
};

const palettes = {
    light: {
        page: '#f6f7f9',
        card: '#ffffff',
        text: '#111827',
        muted: '#6b7280',
        line: '#e5e7eb',
        empty: '#e5e7eb',
    },
    dark: {
        page: '#0b0d10',
        card: '#14171c',
        text: '#f3f4f6',
        muted: '#9ca3af',
        line: '#262b33',
        empty: '#2a303a',
    },
};

const RED = '#ef4444';
const AMBER = '#f59e0b';

const DARK_QUERY = '(prefers-color-scheme: dark)';

/** The theme of the visitor's system; light while the server renders. */
function useSystemDark(): boolean {
    return useSyncExternalStore(
        (onChange) => {
            const query = window.matchMedia(DARK_QUERY);
            query.addEventListener('change', onChange);

            return () => query.removeEventListener('change', onChange);
        },
        () => window.matchMedia(DARK_QUERY).matches,
        () => false,
    );
}

/** A status page as visitors see it, also used as the preview of the editor. */
export function StatusView({
    page,
    rows,
    preview = false,
}: {
    page: StatusLook;
    rows: StatusRow[];
    preview?: boolean;
}) {
    const { t, locale } = useTranslation();
    const systemDark = useSystemDark();
    const dark = page.theme === 'auto' ? systemDark : page.theme === 'dark';
    const colors = palettes[dark ? 'dark' : 'light'];
    const accent = page.accent;

    const watched = rows.filter((row) => row.status !== 'paused');
    const down = watched.filter((row) => row.status === 'down').length;
    const overall =
        down === 0
            ? {
                  color: accent,
                  Icon: CheckCircle2,
                  text: t('All systems operational'),
              }
            : down < watched.length
              ? {
                    color: AMBER,
                    Icon: AlertTriangle,
                    text: t('Some systems are down'),
                }
              : { color: RED, Icon: XCircle, text: t('All systems are down') };

    const states: Record<StatusState, { label: string; color: string }> = {
        up: { label: t('Online'), color: accent },
        down: { label: t('Offline'), color: RED },
        pending: { label: t('Pending'), color: colors.muted },
        paused: { label: t('Not monitored'), color: colors.muted },
    };

    // Sections keep the order in which their first monitor is listed.
    const sections = [...new Set(rows.map((row) => row.section ?? ''))];

    const dayColor = (uptime: number | null): string =>
        uptime === null
            ? colors.empty
            : uptime >= 99.5
              ? accent
              : uptime >= 95
                ? AMBER
                : RED;

    return (
        <div
            className={preview ? 'rounded-xl p-4' : 'min-h-dvh px-4 py-10'}
            style={{ background: colors.page, color: colors.text }}
        >
            <div className="mx-auto w-full max-w-3xl space-y-6">
                <header className="flex flex-wrap items-center gap-4">
                    {page.logo_url && (
                        <img
                            src={page.logo_url}
                            alt=""
                            className="max-h-14 max-w-48 object-contain"
                        />
                    )}
                    <div className="min-w-0 flex-1">
                        <h1 className="text-2xl font-semibold break-words">
                            {page.title}
                        </h1>
                        {page.description && (
                            <p
                                className="text-sm break-words whitespace-pre-line"
                                style={{ color: colors.muted }}
                            >
                                {page.description}
                            </p>
                        )}
                    </div>
                    {page.website_url && (
                        <a
                            href={page.website_url}
                            target="_blank"
                            rel="noreferrer"
                            className="text-sm font-medium underline-offset-4 hover:underline"
                            style={{ color: accent }}
                        >
                            {t('Website')}
                        </a>
                    )}
                </header>

                {watched.length > 0 && (
                    <div
                        className="flex items-center gap-3 rounded-2xl border p-5"
                        style={{
                            borderColor: overall.color,
                            background: `${overall.color}1f`,
                        }}
                    >
                        <overall.Icon
                            className="size-7 shrink-0"
                            style={{ color: overall.color }}
                        />
                        <p className="text-lg font-semibold">{overall.text}</p>
                    </div>
                )}

                {rows.length === 0 && (
                    <p
                        className="flex items-center justify-center gap-2 py-10 text-sm"
                        style={{ color: colors.muted }}
                    >
                        <MinusCircle className="size-4" />
                        {t('Nothing is shown here yet.')}
                    </p>
                )}

                {sections.map((section) => (
                    <section key={section} className="space-y-2">
                        {section && (
                            <h2 className="text-sm font-semibold">{section}</h2>
                        )}
                        <ul
                            className="overflow-hidden rounded-2xl border"
                            style={{
                                background: colors.card,
                                borderColor: colors.line,
                            }}
                        >
                            {rows
                                .filter(
                                    (row) => (row.section ?? '') === section,
                                )
                                .map((row, index) => (
                                    <li
                                        key={row.id}
                                        className="space-y-2 p-4"
                                        style={{
                                            borderTop: index
                                                ? `1px solid ${colors.line}`
                                                : undefined,
                                        }}
                                    >
                                        <div className="flex items-center gap-3">
                                            <span className="min-w-0 flex-1 truncate font-medium">
                                                {row.name}
                                            </span>
                                            {row.response_ms !== null && (
                                                <span
                                                    className="text-xs tabular-nums"
                                                    style={{
                                                        color: colors.muted,
                                                    }}
                                                >
                                                    {row.response_ms} ms
                                                </span>
                                            )}
                                            {row.uptime !== null && (
                                                <span
                                                    className="text-xs tabular-nums"
                                                    style={{
                                                        color: colors.muted,
                                                    }}
                                                >
                                                    {row.uptime} %
                                                </span>
                                            )}
                                            <span
                                                className="flex items-center gap-1.5 text-sm font-medium"
                                                style={{
                                                    color: states[row.status]
                                                        .color,
                                                }}
                                            >
                                                <span
                                                    className="size-2 rounded-full bg-current"
                                                    aria-hidden
                                                />
                                                {states[row.status].label}
                                            </span>
                                        </div>
                                        <div
                                            className="flex h-8 gap-px"
                                            aria-hidden
                                        >
                                            {row.days.map((day) => (
                                                <span
                                                    key={day.day}
                                                    className="flex-1 rounded-[2px]"
                                                    style={{
                                                        background: dayColor(
                                                            day.uptime,
                                                        ),
                                                    }}
                                                    title={`${new Date(day.day).toLocaleDateString(locale)} · ${day.uptime === null ? t('No data') : `${day.uptime} %`}`}
                                                />
                                            ))}
                                        </div>
                                    </li>
                                ))}
                        </ul>
                    </section>
                ))}

                <footer
                    className="flex flex-wrap justify-between gap-2 text-xs"
                    style={{ color: colors.muted }}
                >
                    <span>
                        {page.footer ||
                            t('Last :days days', { days: page.history_days })}
                    </span>
                    <span>{t('Powered by :name', { name: 'RackAtlas' })}</span>
                </footer>
            </div>
        </div>
    );
}
