import { Head, Link, router, useForm } from '@inertiajs/react';
import {
    CheckCircle2,
    ChevronDown,
    Clock,
    DatabaseBackup,
    Hourglass,
    PauseCircle,
    Pencil,
    Plus,
    RefreshCw,
    Trash2,
    XCircle,
} from 'lucide-react';
import type { LucideIcon } from 'lucide-react';
import { useState } from 'react';
import type { FormEvent } from 'react';
import BackupController from '@/actions/App/Http/Controllers/BackupController';
import InputError from '@/components/input-error';
import CopyField from '@/components/servers/copy-field';
import { Button } from '@/components/ui/button';
import {
    Collapsible,
    CollapsibleContent,
    CollapsibleTrigger,
} from '@/components/ui/collapsible';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useTranslation } from '@/hooks/use-translation';
import { formatBytes, timeAgo } from '@/lib/dashboard';
import { cn } from '@/lib/utils';
import { index as teamsIndex } from '@/routes/teams';
import type { Backup } from '@/types';

type Props = {
    team: { id: number; name: string } | null;
    canManage: boolean;
    servers: { id: number; name: string }[];
    backups: Backup[];
};

type FormData = {
    name: string;
    is_active: boolean;
    notes: string;
    server_id: string;
    expected_interval_hours: string;
};

type State = 'failed' | 'overdue' | 'waiting' | 'ok' | 'paused';

/** Problems come first in the list. */
const ORDER: State[] = ['failed', 'overdue', 'waiting', 'ok', 'paused'];

type Filter = 'all' | 'problems' | 'ok' | 'waiting' | 'paused';

const FILTERS: Record<Filter, State[]> = {
    all: ORDER,
    problems: ['failed', 'overdue'],
    ok: ['ok'],
    waiting: ['waiting'],
    paused: ['paused'],
};

const styles: Record<
    State,
    { icon: LucideIcon; label: string; text: string; badge: string }
> = {
    failed: {
        icon: XCircle,
        label: 'Failed',
        text: 'text-red-600 dark:text-red-400',
        badge: 'bg-red-500/10 text-red-700 dark:text-red-300',
    },
    overdue: {
        icon: Clock,
        label: 'Overdue',
        text: 'text-amber-600 dark:text-amber-400',
        badge: 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
    },
    waiting: {
        icon: Hourglass,
        label: 'Waiting for first run',
        text: 'text-muted-foreground',
        badge: 'bg-muted text-muted-foreground',
    },
    ok: {
        icon: CheckCircle2,
        label: 'OK',
        text: 'text-emerald-600 dark:text-emerald-400',
        badge: 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300',
    },
    paused: {
        icon: PauseCircle,
        label: 'Paused',
        text: 'text-muted-foreground',
        badge: 'bg-muted text-muted-foreground',
    },
};

const stateOf = (backup: Backup): State => {
    if (!backup.is_active) {
        return 'paused';
    }

    if (backup.last_status === 'failed') {
        return 'failed';
    }

    if (backup.overdue) {
        return 'overdue';
    }

    return backup.last_run_at ? 'ok' : 'waiting';
};

const fieldClass =
    'w-full rounded-md border border-input bg-white dark:bg-input/30 px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50';

function BackupDialog({
    backup,
    servers,
    open,
    onClose,
    onCreated,
}: {
    backup: Backup | null;
    servers: Props['servers'];
    open: boolean;
    onClose: () => void;
    onCreated: (ids: number[]) => void;
}) {
    const { t } = useTranslation();
    const form = useForm<FormData>({
        name: backup?.name ?? '',
        is_active: backup?.is_active ?? true,
        notes: backup?.notes ?? '',
        server_id: backup?.server_id ? String(backup.server_id) : '',
        expected_interval_hours: backup?.expected_interval_hours
            ? String(backup.expected_interval_hours)
            : '',
    });

    const submit = (event: FormEvent) => {
        event.preventDefault();

        if (backup) {
            form.put(BackupController.update.url(backup.id), {
                preserveScroll: true,
                onSuccess: () => onClose(),
            });
        } else {
            form.post(BackupController.store.url(), {
                preserveScroll: true,
                onSuccess: (page) => {
                    onCreated(
                        (page.props.backups as Backup[]).map((item) => item.id),
                    );
                    onClose();
                },
            });
        }
    };

    return (
        <Dialog open={open} onOpenChange={(value) => !value && onClose()}>
            <DialogContent className="max-h-[90dvh] overflow-y-auto">
                <DialogTitle>
                    {backup ? t('Edit backup') : t('Add backup')}
                </DialogTitle>
                <DialogDescription>
                    {t(
                        'The webhook URL is generated after saving. Call it from your backup script when the backup finishes.',
                    )}
                </DialogDescription>

                <form onSubmit={submit} className="space-y-4">
                    <div className="space-y-1.5">
                        <Label htmlFor="backup-name">{t('Name')}</Label>
                        <Input
                            id="backup-name"
                            value={form.data.name}
                            onChange={(e) =>
                                form.setData('name', e.target.value)
                            }
                            autoFocus
                        />
                        <InputError message={form.errors.name} />
                    </div>

                    <div className="flex items-start justify-between gap-4 rounded-lg border p-3">
                        <div className="space-y-0.5">
                            <Label htmlFor="backup-active">{t('Active')}</Label>
                            <p className="text-xs text-muted-foreground">
                                {t(
                                    'A paused backup is not checked, sends no notifications and is hidden from the dashboard.',
                                )}
                            </p>
                        </div>
                        <Switch
                            id="backup-active"
                            checked={form.data.is_active}
                            onCheckedChange={(value) =>
                                form.setData('is_active', value)
                            }
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="backup-server">
                            {t('Server (optional)')}
                        </Label>
                        <select
                            id="backup-server"
                            className={fieldClass}
                            value={form.data.server_id}
                            onChange={(e) =>
                                form.setData('server_id', e.target.value)
                            }
                        >
                            <option value="">—</option>
                            {servers.map((server) => (
                                <option key={server.id} value={server.id}>
                                    {server.name}
                                </option>
                            ))}
                        </select>
                        <InputError message={form.errors.server_id} />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="backup-interval">
                            {t('Expected every (hours)')}
                        </Label>
                        <Input
                            id="backup-interval"
                            type="number"
                            min={1}
                            placeholder="24"
                            value={form.data.expected_interval_hours}
                            onChange={(e) =>
                                form.setData(
                                    'expected_interval_hours',
                                    e.target.value,
                                )
                            }
                        />
                        <p className="text-xs text-muted-foreground">
                            {t(
                                'If no run is reported in this time, the backup is marked as overdue.',
                            )}
                        </p>
                        <InputError
                            message={form.errors.expected_interval_hours}
                        />
                    </div>

                    <div className="space-y-1.5">
                        <Label htmlFor="backup-notes">{t('Notes')}</Label>
                        <textarea
                            id="backup-notes"
                            rows={3}
                            className={fieldClass}
                            value={form.data.notes}
                            onChange={(e) =>
                                form.setData('notes', e.target.value)
                            }
                        />
                        <InputError message={form.errors.notes} />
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

function BackupRow({
    backup,
    canManage,
    open,
    onToggle,
    onEdit,
}: {
    backup: Backup;
    canManage: boolean;
    open: boolean;
    onToggle: (open: boolean) => void;
    onEdit: () => void;
}) {
    const { t, locale } = useTranslation();
    const state = stateOf(backup);
    const style = styles[state];
    const lastRun = backup.last_run_at
        ? new Date(backup.last_run_at).toLocaleString(locale)
        : null;
    const details = [
        backup.server_name,
        backup.expected_interval_hours
            ? t('Every :hours h', { hours: backup.expected_interval_hours })
            : null,
    ]
        .filter(Boolean)
        .join(' · ');

    const remove = () => {
        if (
            window.confirm(t('Delete the backup :name?', { name: backup.name }))
        ) {
            router.delete(BackupController.destroy.url(backup.id), {
                preserveScroll: true,
            });
        }
    };

    const regenerate = () => {
        if (
            window.confirm(t('Generate a new URL? The old one stops working.'))
        ) {
            router.post(
                BackupController.regenerate.url(backup.id),
                {},
                { preserveScroll: true },
            );
        }
    };

    return (
        <li className="min-w-0">
            <Collapsible open={open} onOpenChange={onToggle}>
                <CollapsibleTrigger
                    className={cn(
                        'flex w-full items-center gap-3 px-4 py-3 text-left outline-none hover:bg-muted/50 focus-visible:ring-[3px] focus-visible:ring-ring/50 focus-visible:ring-inset',
                        state === 'paused' && 'opacity-60',
                    )}
                >
                    <style.icon
                        className={cn('size-5 shrink-0', style.text)}
                        aria-hidden
                    />
                    <span className="grid min-w-0 flex-1 gap-0.5">
                        <span className="truncate font-medium">
                            {backup.name}
                        </span>
                        {details && (
                            <span className="truncate text-xs text-muted-foreground">
                                {details}
                            </span>
                        )}
                        {state === 'failed' && backup.last_message && (
                            <span
                                className={cn('truncate text-xs', style.text)}
                            >
                                {backup.last_message}
                            </span>
                        )}
                    </span>
                    <span
                        className={cn(
                            'shrink-0 rounded-full px-2 py-0.5 text-xs font-medium',
                            style.badge,
                        )}
                    >
                        {t(style.label)}
                    </span>
                    <span
                        className="hidden w-32 shrink-0 text-right text-sm sm:block"
                        title={lastRun ?? undefined}
                    >
                        {backup.last_run_at
                            ? timeAgo(
                                  backup.last_run_at,
                                  new Date().toISOString(),
                                  locale,
                              )
                            : '—'}
                    </span>
                    <span className="hidden w-20 shrink-0 text-right text-sm text-muted-foreground tabular-nums md:block">
                        {backup.last_size_bytes !== null
                            ? formatBytes(backup.last_size_bytes)
                            : '—'}
                    </span>
                    <ChevronDown
                        className={cn(
                            'size-4 shrink-0 text-muted-foreground transition-transform',
                            open && 'rotate-180',
                        )}
                        aria-hidden
                    />
                </CollapsibleTrigger>

                <CollapsibleContent className="space-y-4 border-t bg-muted/30 p-4">
                    <dl className="grid grid-cols-2 gap-3 text-sm sm:max-w-md">
                        <div>
                            <dt className="text-xs text-muted-foreground">
                                {t('Last run')}
                            </dt>
                            <dd>{lastRun ?? '—'}</dd>
                        </div>
                        <div>
                            <dt className="text-xs text-muted-foreground">
                                {t('Size')}
                            </dt>
                            <dd>
                                {backup.last_size_bytes !== null
                                    ? formatBytes(backup.last_size_bytes)
                                    : '—'}
                            </dd>
                        </div>
                    </dl>

                    {backup.last_message && (
                        <p className="text-sm break-words text-muted-foreground">
                            {backup.last_message}
                        </p>
                    )}
                    {backup.notes && (
                        <p className="text-sm break-words whitespace-pre-line">
                            {backup.notes}
                        </p>
                    )}

                    {canManage && (
                        <>
                            <CopyField
                                label={t('Webhook URL')}
                                value={backup.webhook_url ?? ''}
                            />
                            <CopyField
                                label={t('Example for your script')}
                                value={`curl -fsS "${backup.webhook_url}?status=success"`}
                            />
                            <div className="flex flex-wrap gap-2">
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={onEdit}
                                >
                                    <Pencil className="size-4" />
                                    {t('Edit')}
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={regenerate}
                                >
                                    <RefreshCw className="size-4" />
                                    {t('Regenerate URL')}
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="ml-auto text-destructive hover:text-destructive"
                                    onClick={remove}
                                >
                                    <Trash2 className="size-4" />
                                    {t('Delete')}
                                </Button>
                            </div>
                        </>
                    )}
                </CollapsibleContent>
            </Collapsible>
        </li>
    );
}

export default function Backups({ team, canManage, servers, backups }: Props) {
    const { t } = useTranslation();
    const [editing, setEditing] = useState<Backup | 'new' | null>(null);
    const [filter, setFilter] = useState<Filter>('all');
    const [openId, setOpenId] = useState<number | null>(null);

    if (!team) {
        return (
            <>
                <Head title={t('Backups')} />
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

    const count = (key: Filter) =>
        backups.filter((backup) => FILTERS[key].includes(stateOf(backup)))
            .length;
    // A filter whose last backup went away falls back to the whole list.
    const current = count(filter) > 0 ? filter : 'all';
    const visible = backups
        .filter((backup) => FILTERS[current].includes(stateOf(backup)))
        .sort(
            (a, b) =>
                ORDER.indexOf(stateOf(a)) - ORDER.indexOf(stateOf(b)) ||
                a.name.localeCompare(b.name),
        );
    const filterLabels: Record<Filter, string> = {
        all: t('All'),
        problems: t('Problems'),
        ok: t('OK'),
        waiting: t('Waiting for first run'),
        paused: t('Paused'),
    };

    /** Opens the new backup, so its webhook URL is right there to copy. */
    const openCreated = (ids: number[]) => {
        const known = new Set(backups.map((backup) => backup.id));

        setFilter('all');
        setOpenId(ids.find((id) => !known.has(id)) ?? null);
    };

    return (
        <>
            <Head title={t('Backups')} />

            <div className="mx-auto w-full max-w-[100rem] space-y-6 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold">
                            {t('Backups')}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {t(
                                'Each backup has a webhook URL. Your script calls it when the backup finishes.',
                            )}
                        </p>
                    </div>
                    {canManage && (
                        <Button onClick={() => setEditing('new')}>
                            <Plus className="size-4" />
                            {t('Add backup')}
                        </Button>
                    )}
                </div>

                {backups.length === 0 ? (
                    <div className="rounded-xl border border-dashed bg-card p-10 text-center">
                        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-muted">
                            <DatabaseBackup className="size-7 text-muted-foreground" />
                        </div>
                        <p className="font-medium">{t('No backups yet')}</p>
                    </div>
                ) : (
                    <div className="space-y-3">
                        <div className="flex flex-wrap gap-2">
                            {(Object.keys(FILTERS) as Filter[])
                                .filter(
                                    (key) => key === 'all' || count(key) > 0,
                                )
                                .map((key) => (
                                    <Button
                                        key={key}
                                        size="sm"
                                        variant={
                                            current === key
                                                ? 'default'
                                                : 'outline'
                                        }
                                        aria-pressed={current === key}
                                        onClick={() => setFilter(key)}
                                    >
                                        {filterLabels[key]}
                                        <span className="tabular-nums opacity-70">
                                            {count(key)}
                                        </span>
                                    </Button>
                                ))}
                        </div>

                        <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                            {visible.map((backup) => (
                                <BackupRow
                                    key={backup.id}
                                    backup={backup}
                                    canManage={canManage}
                                    open={openId === backup.id}
                                    onToggle={(open) =>
                                        setOpenId(open ? backup.id : null)
                                    }
                                    onEdit={() => setEditing(backup)}
                                />
                            ))}
                        </ul>
                    </div>
                )}
            </div>

            {editing !== null && (
                <BackupDialog
                    key={editing === 'new' ? 'new' : editing.id}
                    backup={editing === 'new' ? null : editing}
                    servers={servers}
                    open
                    onClose={() => setEditing(null)}
                    onCreated={openCreated}
                />
            )}
        </>
    );
}
