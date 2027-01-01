import { Head, Link, router, useForm, usePoll } from '@inertiajs/react';
import {
    HeartPulse,
    Pause,
    Pencil,
    Play,
    Plus,
    RefreshCw,
    Trash2,
} from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import MonitorController from '@/actions/App/Http/Controllers/MonitorController';
import InputError from '@/components/input-error';
import { Tile, TileStrip } from '@/components/metrics/cards';
import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { useTranslation } from '@/hooks/use-translation';
import { timeAgo } from '@/lib/dashboard';
import { cn } from '@/lib/utils';
import { index } from '@/routes/monitors';
import { index as teamsIndex } from '@/routes/teams';

type MonitorType = 'http' | 'ping' | 'port';

type Check = {
    id: number;
    is_up: boolean;
    response_ms: number | null;
    message: string | null;
    checked_at: string;
};

type Monitor = {
    id: number;
    name: string;
    tags: string[];
    type: MonitorType;
    target: string;
    port: number | null;
    interval_minutes: number;
    timeout_seconds: number;
    retries: number;
    expected_status: number | null;
    is_active: boolean;
    status: 'pending' | 'up' | 'down';
    response_ms: number | null;
    message: string | null;
    last_checked_at: string | null;
    status_changed_at: string | null;
    uptime_day: number | null;
    checks: Check[];
};

type Props = {
    team: { id: number; name: string } | null;
    canManage: boolean;
    monitors: Monitor[];
};

const BAR = 40;

type State = Monitor['status'] | 'paused';

/** Problems come first in the list. */
const ORDER: State[] = ['down', 'pending', 'up', 'paused'];

const styles: Record<State, { label: string; badge: string }> = {
    down: {
        label: 'Offline',
        badge: 'bg-red-500/10 text-red-700 dark:text-red-300',
    },
    pending: { label: 'Pending', badge: 'bg-muted text-muted-foreground' },
    up: {
        label: 'Online',
        badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    },
    paused: { label: 'Stopped', badge: 'bg-muted text-muted-foreground' },
};

const typeLabels: Record<MonitorType, string> = {
    http: 'Website (HTTP)',
    ping: 'Ping',
    port: 'TCP port',
};

const stateOf = (monitor: Monitor): State =>
    monitor.is_active ? monitor.status : 'paused';

const addressOf = (monitor: Monitor): string =>
    monitor.type === 'port'
        ? `${monitor.target}:${monitor.port}`
        : monitor.target;

const fieldClass =
    'w-full rounded-md border border-input bg-white dark:bg-input/30 px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50';

function MonitorDialog({
    monitor,
    allTags,
    onClose,
}: {
    monitor: Monitor | null;
    allTags: string[];
    onClose: () => void;
}) {
    const { t } = useTranslation();
    const form = useForm({
        name: monitor?.name ?? '',
        tags: monitor?.tags.join(', ') ?? '',
        type: monitor?.type ?? ('http' as MonitorType),
        target: monitor?.target ?? '',
        port: String(monitor?.port ?? ''),
        interval_minutes: String(monitor?.interval_minutes ?? 1),
        timeout_seconds: String(monitor?.timeout_seconds ?? 10),
        retries: String(monitor?.retries ?? 1),
        expected_status: String(monitor?.expected_status ?? ''),
    });
    const { type } = form.data;
    const chosen = form.data.tags
        .split(',')
        .map((tag) => tag.trim())
        .filter(Boolean);

    const toggleTag = (tag: string) =>
        form.setData(
            'tags',
            (chosen.includes(tag)
                ? chosen.filter((item) => item !== tag)
                : [...chosen, tag]
            ).join(', '),
        );

    const submit = (event: FormEvent) => {
        event.preventDefault();

        const options = { preserveScroll: true, onSuccess: onClose };
        // Typed as one line, sent as a list.
        form.transform((data) => ({ ...data, tags: data.tags.split(',') }));

        if (monitor) {
            form.put(MonitorController.update.url(monitor.id), options);
        } else {
            form.post(MonitorController.store.url(), options);
        }
    };

    const field = (
        key: keyof typeof form.data,
        label: string,
        props: React.ComponentProps<typeof Input> = {},
    ) => (
        <div className="space-y-1.5">
            <Label htmlFor={`monitor-${key}`}>{label}</Label>
            <Input
                id={`monitor-${key}`}
                value={form.data[key]}
                onChange={(e) => form.setData(key, e.target.value)}
                {...props}
            />
            <InputError message={form.errors[key]} />
        </div>
    );

    return (
        <Dialog open onOpenChange={(value) => !value && onClose()}>
            <DialogContent className="max-h-[90dvh] overflow-y-auto">
                <DialogTitle>
                    {monitor ? t('Edit monitor') : t('Add monitor')}
                </DialogTitle>
                <DialogDescription>
                    {t(
                        'The team gets a notification when it goes down and when it is back.',
                    )}
                </DialogDescription>

                <form onSubmit={submit} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="monitor-type">{t('Type')}</Label>
                        <select
                            id="monitor-type"
                            className={fieldClass}
                            value={type}
                            onChange={(e) =>
                                form.setData(
                                    'type',
                                    e.target.value as MonitorType,
                                )
                            }
                        >
                            {Object.entries(typeLabels).map(
                                ([value, label]) => (
                                    <option key={value} value={value}>
                                        {t(label)}
                                    </option>
                                ),
                            )}
                        </select>
                    </div>
                    {field('name', t('Name'), { autoFocus: true })}
                    <div className="space-y-1.5">
                        {field('tags', t('Tags'), {
                            placeholder: t('production, client'),
                        })}
                        {Object.entries(form.errors)
                            .filter(([key]) => key.startsWith('tags.'))
                            .slice(0, 1)
                            .map(([key, message]) => (
                                <InputError key={key} message={message} />
                            ))}
                        <p className="text-xs text-muted-foreground">
                            {t('Separate tags with commas.')}
                        </p>
                        {allTags.length > 0 && (
                            <div className="flex flex-wrap gap-1">
                                {allTags.map((tag) => (
                                    <button
                                        key={tag}
                                        type="button"
                                        onClick={() => toggleTag(tag)}
                                        aria-pressed={chosen.includes(tag)}
                                        className={cn(
                                            'rounded-full border px-2 py-0.5 text-xs',
                                            chosen.includes(tag) &&
                                                'border-primary bg-primary/10',
                                        )}
                                    >
                                        {tag}
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>
                    {field(
                        'target',
                        type === 'http' ? 'URL' : t('IP address or host name'),
                        {
                            placeholder:
                                type === 'http'
                                    ? 'https://example.com'
                                    : 'example.com',
                        },
                    )}
                    {type === 'port' &&
                        field('port', t('Port'), {
                            type: 'number',
                            placeholder: '443',
                        })}
                    {type === 'http' &&
                        field('expected_status', t('Expected status code'), {
                            type: 'number',
                            placeholder: t('any below 400'),
                        })}
                    <div className="grid grid-cols-3 gap-3">
                        <div className="space-y-1.5">
                            <Label htmlFor="monitor-interval">
                                {t('Every')}
                            </Label>
                            <select
                                id="monitor-interval"
                                className={fieldClass}
                                value={form.data.interval_minutes}
                                onChange={(e) =>
                                    form.setData(
                                        'interval_minutes',
                                        e.target.value,
                                    )
                                }
                            >
                                {[1, 5, 15, 60].map((minutes) => (
                                    <option key={minutes} value={minutes}>
                                        {minutes} min
                                    </option>
                                ))}
                            </select>
                        </div>
                        {field('timeout_seconds', t('Timeout (s)'), {
                            type: 'number',
                            min: 1,
                            max: 30,
                        })}
                        {field('retries', t('Retries'), {
                            type: 'number',
                            min: 0,
                            max: 10,
                        })}
                    </div>

                    <div className="flex justify-end gap-2">
                        <Button type="button" variant="ghost" onClick={onClose}>
                            {t('Cancel')}
                        </Button>
                        <Button type="submit" disabled={form.processing}>
                            {t('Save')}
                        </Button>
                    </div>
                </form>
            </DialogContent>
        </Dialog>
    );
}

/** The last checks side by side, the newest on the right. */
function Bar({ checks }: { checks: Check[] }) {
    const { locale } = useTranslation();

    return (
        <div className="flex h-7 items-stretch gap-px" aria-hidden>
            {Array.from({ length: BAR - checks.length }, (_, i) => (
                <span
                    key={`empty-${i}`}
                    className="flex-1 rounded-sm bg-muted"
                />
            ))}
            {checks.map((check) => (
                <span
                    key={check.id}
                    className={cn(
                        'flex-1 rounded-sm',
                        check.is_up ? 'bg-emerald-500' : 'bg-red-500',
                    )}
                    title={[
                        new Date(check.checked_at).toLocaleString(locale),
                        check.message,
                        check.response_ms !== null
                            ? `${check.response_ms} ms`
                            : null,
                    ]
                        .filter(Boolean)
                        .join(' · ')}
                />
            ))}
        </div>
    );
}

function MonitorRow({
    monitor,
    canManage,
    onEdit,
    onTag,
}: {
    monitor: Monitor;
    canManage: boolean;
    onEdit: () => void;
    onTag: (tag: string) => void;
}) {
    const { t, locale } = useTranslation();
    const state = stateOf(monitor);
    const options = { preserveScroll: true };

    const action = (
        label: string,
        Icon: typeof Pencil,
        onClick: () => void,
        className?: string,
    ) => (
        <Button
            variant="ghost"
            size="icon"
            className={cn('size-8', className)}
            onClick={onClick}
            title={label}
            aria-label={label}
        >
            <Icon className="size-4" />
        </Button>
    );

    return (
        <li
            className={cn(
                'grid items-center gap-x-4 gap-y-2 px-4 py-3 @2xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_4rem_3.5rem_auto]',
                state === 'paused' && 'opacity-60',
            )}
        >
            <div className="flex min-w-0 items-center gap-3">
                <span
                    className={cn(
                        'w-20 shrink-0 rounded-full px-2 py-0.5 text-center text-xs font-medium',
                        styles[state].badge,
                    )}
                >
                    {t(styles[state].label)}
                </span>
                <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5">
                        <span className="max-w-full truncate font-medium">
                            {monitor.name}
                        </span>
                        {monitor.tags.map((tag) => (
                            <button
                                key={tag}
                                type="button"
                                onClick={() => onTag(tag)}
                                className="rounded-full bg-muted px-2 py-px text-[11px] text-muted-foreground hover:text-foreground"
                            >
                                {tag}
                            </button>
                        ))}
                    </p>
                    <p className="truncate font-mono text-xs text-muted-foreground">
                        {t(typeLabels[monitor.type])} · {addressOf(monitor)}
                    </p>
                    <p
                        className={cn(
                            'truncate text-xs text-muted-foreground',
                            state === 'down' &&
                                'text-red-600 dark:text-red-400',
                        )}
                        title={monitor.message ?? undefined}
                    >
                        {[
                            monitor.message,
                            monitor.last_checked_at
                                ? timeAgo(
                                      monitor.last_checked_at,
                                      new Date().toISOString(),
                                      locale,
                                  )
                                : null,
                        ]
                            .filter(Boolean)
                            .join(' · ')}
                    </p>
                </div>
            </div>
            <Bar checks={monitor.checks} />
            <p className="text-sm tabular-nums @2xl:text-right">
                {monitor.response_ms !== null
                    ? `${monitor.response_ms} ms`
                    : '—'}
            </p>
            <p
                className="text-sm tabular-nums @2xl:text-right"
                title={t('Availability in the last 24 hours')}
            >
                {monitor.uptime_day !== null ? `${monitor.uptime_day} %` : '—'}
            </p>
            {canManage && (
                <div className="flex justify-end">
                    {action(t('Check now'), RefreshCw, () =>
                        router.post(
                            MonitorController.check.url(monitor.id),
                            {},
                            options,
                        ),
                    )}
                    {action(
                        monitor.is_active ? t('Pause') : t('Resume'),
                        monitor.is_active ? Pause : Play,
                        () =>
                            router.post(
                                MonitorController.toggle.url(monitor.id),
                                {},
                                options,
                            ),
                    )}
                    {action(t('Edit'), Pencil, onEdit)}
                    {action(
                        t('Delete'),
                        Trash2,
                        () => {
                            if (
                                window.confirm(
                                    t('Delete the monitor :name?', {
                                        name: monitor.name,
                                    }),
                                )
                            ) {
                                router.delete(
                                    MonitorController.destroy.url(monitor.id),
                                    options,
                                );
                            }
                        },
                        'text-destructive hover:text-destructive',
                    )}
                </div>
            )}
        </li>
    );
}

export default function Monitors({ team, canManage, monitors }: Props) {
    const { t } = useTranslation();
    const [editing, setEditing] = useState<Monitor | 'new' | null>(null);

    const [tag, setTag] = useState<string | null>(null);

    usePoll(30_000, { only: ['monitors'] });

    if (!team) {
        return (
            <>
                <Head title={t('Monitors')} />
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

    const allTags = [
        ...new Set(monitors.flatMap((monitor) => monitor.tags)),
    ].sort((a, b) => a.localeCompare(b));
    // A tag whose last monitor went away stops filtering.
    const current = tag !== null && allTags.includes(tag) ? tag : null;
    const visible = monitors.filter(
        (monitor) => current === null || monitor.tags.includes(current),
    );
    const count = (state: State) =>
        visible.filter((monitor) => stateOf(monitor) === state).length;
    const sorted = [...visible].sort(
        (a, b) =>
            ORDER.indexOf(stateOf(a)) - ORDER.indexOf(stateOf(b)) ||
            a.name.localeCompare(b.name),
    );

    return (
        <>
            <Head title={t('Monitors')} />

            <div className="mx-auto w-full max-w-[100rem] space-y-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold">
                            {t('Monitors')}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {t(
                                'Websites, ping and ports checked from the outside.',
                            )}
                        </p>
                    </div>
                    {canManage && (
                        <Button onClick={() => setEditing('new')}>
                            <Plus className="size-4" />
                            {t('Add monitor')}
                        </Button>
                    )}
                </div>

                {monitors.length === 0 ? (
                    <div className="rounded-xl border border-dashed bg-card p-10 text-center">
                        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-muted">
                            <HeartPulse className="size-7 text-muted-foreground" />
                        </div>
                        <p className="font-medium">{t('No monitors yet')}</p>
                    </div>
                ) : (
                    <>
                        <TileStrip>
                            <Tile title={t('Online')} value={count('up')} />
                            <Tile
                                title={t('Offline')}
                                value={count('down')}
                                level={count('down') > 0 ? 'critical' : 'ok'}
                            />
                            <Tile
                                title={t('Pending')}
                                value={count('pending')}
                            />
                            <Tile
                                title={t('Stopped')}
                                value={count('paused')}
                            />
                        </TileStrip>

                        {allTags.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                                {[null, ...allTags].map((item) => (
                                    <Button
                                        key={item ?? ''}
                                        size="sm"
                                        variant={
                                            current === item
                                                ? 'default'
                                                : 'outline'
                                        }
                                        aria-pressed={current === item}
                                        onClick={() => setTag(item)}
                                    >
                                        {item ?? t('All')}
                                        <span className="tabular-nums opacity-70">
                                            {item === null
                                                ? monitors.length
                                                : monitors.filter((monitor) =>
                                                      monitor.tags.includes(
                                                          item,
                                                      ),
                                                  ).length}
                                        </span>
                                    </Button>
                                ))}
                            </div>
                        )}

                        <ul className="@container divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                            {sorted.map((monitor) => (
                                <MonitorRow
                                    key={monitor.id}
                                    monitor={monitor}
                                    canManage={canManage}
                                    onEdit={() => setEditing(monitor)}
                                    onTag={setTag}
                                />
                            ))}
                        </ul>
                    </>
                )}
            </div>

            {editing !== null && (
                <MonitorDialog
                    key={editing === 'new' ? 'new' : editing.id}
                    monitor={editing === 'new' ? null : editing}
                    allTags={allTags}
                    onClose={() => setEditing(null)}
                />
            )}
        </>
    );
}

Monitors.layout = {
    breadcrumbs: [{ title: 'Monitors', href: index() }],
};
