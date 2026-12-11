import { Head, Link, router } from '@inertiajs/react';
import {
    Check,
    CheckCheck,
    Copy,
    RotateCcw,
    ScrollText,
    Share2,
    Sparkles,
} from 'lucide-react';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import LogController from '@/actions/App/Http/Controllers/Servers/LogController';
import { levelStyle } from '@/components/dashboard/recent-logs';
import FileChanges from '@/components/servers/file-changes';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { usePermissions } from '@/hooks/use-permissions';
import { useTranslation } from '@/hooks/use-translation';
import { timeAgo } from '@/lib/dashboard';
import { isNativeApp, shareText } from '@/lib/native';
import { cn } from '@/lib/utils';
import { index } from '@/routes/logs';
import { index as teamsIndex } from '@/routes/teams';
import type { DashboardLog } from '@/types';

type LogEntry = DashboardLog & {
    resolved_at: string | null;
    resolved_by: string | null;
    ai_summary: string | null;
    ai_model: string | null;
    ai_pending: boolean;
};

type Props = {
    team: { id: number; name: string } | null;
    logs: {
        data: LogEntry[];
        prev_page_url: string | null;
        next_page_url: string | null;
    };
    servers: { id: number; name: string }[];
    filters: {
        server: number | null;
        level: string | null;
        status: 'open' | 'resolved' | 'all';
    };
    ai_enabled: boolean;
    open_count: number;
    retention_days: number;
    generated_at: string;
};

const ALL = 'all';

const DOT = {
    critical: 'bg-red-500',
    error: 'bg-amber-500',
} as const;

function LogDetail({
    log,
    generatedAt,
    onResolve,
    onReopen,
    onAnalyze,
    canEdit,
    aiEnabled,
}: {
    log: LogEntry;
    canEdit: boolean;
    aiEnabled: boolean;
    onAnalyze: () => void;
    generatedAt: string;
    onResolve: () => void;
    onReopen: () => void;
}) {
    const { t, locale } = useTranslation();

    const share = async () => {
        const shared = await shareText(
            `${log.server_name} · ${log.level}`,
            log.message,
        );

        if (!shared) {
            await copy();
        }
    };

    const copy = async () => {
        try {
            await navigator.clipboard.writeText(log.message);
            toast.success(t('Copied.'));
        } catch {
            toast.error(t('Copy failed.'));
        }
    };

    const levelBadge = (
        <span
            className={cn(
                'inline-block rounded-full px-2.5 py-0.5 text-xs font-medium',
                log.source === 'files'
                    ? 'bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-300'
                    : levelStyle[log.level],
            )}
        >
            {log.source === 'files'
                ? t('Changed files')
                : t(log.level === 'critical' ? 'Critical' : 'Error')}
        </span>
    );

    return (
        <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-lg font-semibold">
                            {log.server_name}
                        </h2>
                        {levelBadge}
                    </div>
                    <p className="text-sm text-muted-foreground">
                        {new Date(log.occurred_at).toLocaleString(locale)}
                        {' · '}
                        {timeAgo(log.occurred_at, generatedAt, locale)}
                    </p>
                </div>
                {!canEdit ? null : log.resolved_at ? (
                    <Button variant="outline" onClick={onReopen}>
                        <RotateCcw className="size-4" />
                        {t('Reopen')}
                    </Button>
                ) : (
                    <Button onClick={onResolve}>
                        <Check className="size-4" />
                        {t('Mark as resolved')}
                    </Button>
                )}
            </div>

            <dl className="grid grid-cols-3 divide-x overflow-hidden rounded-lg border text-sm">
                <div className="min-w-0 px-3 py-2.5">
                    <dt className="text-xs text-muted-foreground">
                        {t('Source')}
                    </dt>
                    <dd className="mt-0.5 font-medium break-words">
                        {log.source}
                    </dd>
                </div>
                <div className="min-w-0 px-3 py-2.5">
                    <dt className="text-xs text-muted-foreground">
                        {t('Occurrences')}
                    </dt>
                    <dd className="mt-0.5 font-medium tabular-nums">
                        ×{log.count}
                    </dd>
                </div>
                <div className="min-w-0 px-3 py-2.5">
                    <dt className="text-xs text-muted-foreground">
                        {t('Status')}
                    </dt>
                    <dd className="mt-0.5 font-medium">
                        {log.resolved_at ? (
                            <span className="flex items-center gap-1.5 text-emerald-700 dark:text-emerald-400">
                                <Check className="size-4 shrink-0" />
                                {log.resolved_by
                                    ? t('Resolved by :name', {
                                          name: log.resolved_by,
                                      })
                                    : t('Resolved automatically')}
                            </span>
                        ) : (
                            t('Open')
                        )}
                    </dd>
                </div>
            </dl>

            <div className="space-y-2">
                <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold">{t('Message')}</h3>
                    <div className="flex items-center gap-1">
                        {isNativeApp() && (
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={share}
                                data-test="log-share"
                            >
                                <Share2 className="size-3.5" />
                                {t('Share')}
                            </Button>
                        )}
                        <Button variant="ghost" size="sm" onClick={copy}>
                            <Copy className="size-3.5" />
                            {t('Copy')}
                        </Button>
                    </div>
                </div>
                <pre className="max-h-80 overflow-auto rounded-lg border bg-muted/50 p-4 font-mono text-xs leading-relaxed break-words whitespace-pre-wrap">
                    {log.message}
                </pre>
            </div>

            {log.source === 'files' && <FileChanges logId={log.id} />}

            {log.ai_summary && (
                <div className="space-y-2" data-test="log-ai-summary">
                    <h3 className="flex items-center gap-1.5 text-sm font-semibold">
                        <Sparkles className="size-4 text-primary" />
                        {t('AI analysis')}
                    </h3>
                    <p className="rounded-lg border border-primary/20 bg-primary/[0.04] p-4 text-sm leading-relaxed whitespace-pre-line">
                        {log.ai_summary}
                    </p>
                    {log.ai_model && (
                        <p className="text-xs text-muted-foreground">
                            {t(
                                'Written by the AI model :model. It can be wrong, check the message above.',
                                { model: log.ai_model },
                            )}
                        </p>
                    )}
                </div>
            )}

            {aiEnabled && canEdit && (
                <Button
                    variant="outline"
                    onClick={onAnalyze}
                    disabled={log.ai_pending}
                    data-test="log-analyze"
                >
                    {log.ai_pending ? (
                        <Spinner />
                    ) : (
                        <Sparkles className="size-4" />
                    )}
                    {log.ai_pending
                        ? t('Analyzing…')
                        : log.ai_summary
                          ? t('Analyze again')
                          : t('Analyze with AI')}
                </Button>
            )}
        </div>
    );
}

export default function Logs({
    team,
    logs,
    servers,
    filters,
    open_count,
    retention_days,
    ai_enabled,
    generated_at,
}: Props) {
    const { t, locale } = useTranslation();
    const canEdit = usePermissions().can('logs.edit');
    const [selectedId, setSelectedId] = useState<number | null>(null);
    const waiting = logs.data.some((log) => log.ai_pending);

    useEffect(() => {
        if (!waiting) {
            return;
        }

        const timer = setInterval(
            () => router.reload({ only: ['logs'] }),
            4000,
        );

        return () => clearInterval(timer);
    }, [waiting]);

    if (!team) {
        return (
            <>
                <Head title={t('Logs')} />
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

    const filter = (next: {
        server?: string;
        level?: string;
        status?: string;
    }) => {
        const server = next.server ?? String(filters.server ?? ALL);
        const level = next.level ?? filters.level ?? ALL;
        const status = next.status ?? filters.status;

        router.get(
            index(),
            {
                ...(server !== ALL && { server }),
                ...(level !== ALL && { level }),
                ...(status !== 'open' && { status }),
            },
            { preserveState: true, replace: true },
        );
    };

    const resolve = (log: LogEntry) =>
        router.post(
            LogController.resolve.url(log.id),
            {},
            { preserveScroll: true },
        );

    const analyze = (log: LogEntry) =>
        router.post(
            LogController.analyze.url(log.id),
            {},
            { preserveScroll: true },
        );

    const reopen = (log: LogEntry) =>
        router.delete(LogController.reopen.url(log.id), {
            preserveScroll: true,
        });

    const resolveAll = () =>
        router.post(
            LogController.resolveAll.url(),
            {
                ...(filters.server && { server: filters.server }),
                ...(filters.level && { level: filters.level }),
            },
            { preserveScroll: true },
        );

    const activeId = logs.data.some((log) => log.id === selectedId)
        ? selectedId
        : (logs.data[0]?.id ?? null);
    const active = logs.data.find((log) => log.id === activeId) ?? null;

    const statuses = [
        { value: 'open', label: t('Open') },
        { value: 'resolved', label: t('Resolved') },
        { value: 'all', label: t('All entries') },
    ] as const;

    return (
        <>
            <Head title={t('Logs')} />

            <div className="mx-auto flex w-full max-w-[100rem] flex-col gap-4 p-4 md:p-6 lg:h-[calc(100svh-5rem-var(--server-header-height,0px))] lg:overflow-hidden">
                <div className="space-y-1 lg:shrink-0">
                    <h1 className="text-2xl font-semibold">{t('Logs')}</h1>
                    <p className="text-sm text-muted-foreground">
                        {t(
                            'Only what is wrong: critical and error entries from the servers with the agent. Kept for :days days.',
                            { days: retention_days },
                        )}
                    </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-4 lg:shrink-0">
                    <div
                        role="tablist"
                        className="flex w-full rounded-lg bg-muted p-1 sm:inline-flex sm:w-auto"
                    >
                        {statuses.map((status) => (
                            <button
                                key={status.value}
                                type="button"
                                role="tab"
                                aria-selected={filters.status === status.value}
                                onClick={() => filter({ status: status.value })}
                                className={cn(
                                    'flex flex-1 items-center justify-center gap-2 rounded-md px-3.5 py-1.5 text-sm transition-colors sm:flex-none',
                                    filters.status === status.value
                                        ? 'bg-card font-medium shadow-xs'
                                        : 'text-muted-foreground hover:text-foreground',
                                )}
                            >
                                {status.label}
                                {status.value === 'open' && open_count > 0 && (
                                    <span className="rounded-full bg-red-500/10 px-1.5 text-xs text-red-700 tabular-nums dark:text-red-300">
                                        {open_count}
                                    </span>
                                )}
                            </button>
                        ))}
                    </div>

                    <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
                        <Select
                            value={String(filters.server ?? ALL)}
                            onValueChange={(server) => filter({ server })}
                        >
                            <SelectTrigger
                                className="w-full sm:w-44"
                                aria-label={t('Server')}
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value={ALL}>
                                    {t('All servers')}
                                </SelectItem>
                                {servers.map((server) => (
                                    <SelectItem
                                        key={server.id}
                                        value={String(server.id)}
                                    >
                                        {server.name}
                                    </SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                        <Select
                            value={filters.level ?? ALL}
                            onValueChange={(level) => filter({ level })}
                        >
                            <SelectTrigger
                                className="w-full sm:w-44"
                                aria-label={t('Level')}
                            >
                                <SelectValue />
                            </SelectTrigger>
                            <SelectContent>
                                <SelectItem value={ALL}>
                                    {t('All levels')}
                                </SelectItem>
                                <SelectItem value="critical">
                                    {t('Critical')}
                                </SelectItem>
                                <SelectItem value="error">
                                    {t('Error')}
                                </SelectItem>
                                <SelectItem value="files">
                                    {t('Changed files')}
                                </SelectItem>
                            </SelectContent>
                        </Select>
                        {canEdit &&
                            open_count > 0 &&
                            filters.status !== 'resolved' && (
                                <Button variant="outline" onClick={resolveAll}>
                                    <CheckCheck className="size-4" />
                                    {t('Mark all as resolved')}
                                </Button>
                            )}
                    </div>
                </div>

                {logs.data.length === 0 ? (
                    <div className="rounded-xl border border-dashed bg-card p-14 text-center">
                        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-muted">
                            <ScrollText className="size-7 text-muted-foreground" />
                        </div>
                        <p className="font-medium">
                            {filters.status === 'resolved'
                                ? t('No resolved entries yet')
                                : t('No problems in the logs')}
                        </p>
                        <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                            {t(
                                'When a server with the agent logs an error, it shows up here.',
                            )}
                        </p>
                    </div>
                ) : (
                    <div className="grid gap-6 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,24rem)_minmax(0,1fr)]">
                        <div className="flex flex-col gap-3 lg:min-h-0">
                            <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs lg:min-h-0 lg:overflow-y-auto">
                                {logs.data.map((log) => (
                                    <li
                                        key={log.id}
                                        className={cn(
                                            'relative',
                                            log.id === activeId &&
                                                'lg:bg-primary/[0.05] lg:before:absolute lg:before:inset-y-0 lg:before:left-0 lg:before:w-0.5 lg:before:bg-primary',
                                        )}
                                    >
                                        <button
                                            type="button"
                                            onClick={() =>
                                                setSelectedId(
                                                    log.id === selectedId
                                                        ? null
                                                        : log.id,
                                                )
                                            }
                                            aria-current={
                                                log.id === activeId
                                                    ? 'true'
                                                    : undefined
                                            }
                                            className={cn(
                                                'flex w-full items-start gap-3 px-4 py-3.5 text-left hover:bg-muted/40',
                                                log.resolved_at && 'opacity-70',
                                            )}
                                        >
                                            <span
                                                className={cn(
                                                    'mt-1.5 size-2.5 shrink-0 rounded-full',
                                                    log.resolved_at
                                                        ? 'bg-emerald-500'
                                                        : log.source === 'files'
                                                          ? 'bg-sky-500'
                                                          : DOT[log.level],
                                                )}
                                            />
                                            <span className="min-w-0 flex-1 space-y-1">
                                                <span className="flex items-baseline justify-between gap-3">
                                                    <span className="flex min-w-0 items-center gap-1.5">
                                                        <span className="truncate text-sm font-semibold">
                                                            {log.server_name}
                                                        </span>
                                                        {log.count > 1 && (
                                                            <span className="shrink-0 rounded-full bg-muted px-1.5 text-xs text-muted-foreground tabular-nums">
                                                                ×{log.count}
                                                            </span>
                                                        )}
                                                        {log.ai_summary && (
                                                            <Sparkles
                                                                className="size-3.5 shrink-0 text-primary"
                                                                aria-label={t(
                                                                    'AI analysis',
                                                                )}
                                                            />
                                                        )}
                                                    </span>
                                                    <span className="shrink-0 text-xs text-muted-foreground">
                                                        {timeAgo(
                                                            log.occurred_at,
                                                            generated_at,
                                                            locale,
                                                        )}
                                                    </span>
                                                </span>
                                                <span className="line-clamp-2 block font-mono text-xs leading-relaxed break-words text-muted-foreground">
                                                    {log.message}
                                                </span>
                                                <span className="block truncate text-xs text-muted-foreground/80">
                                                    {log.source === 'files'
                                                        ? t('Changed files')
                                                        : `${t(log.level === 'critical' ? 'Critical' : 'Error')} · ${log.source}`}
                                                </span>
                                            </span>
                                        </button>

                                        {log.id === selectedId && (
                                            <div className="border-t bg-background p-4 lg:hidden">
                                                <LogDetail
                                                    log={log}
                                                    generatedAt={generated_at}
                                                    onResolve={() =>
                                                        resolve(log)
                                                    }
                                                    onReopen={() => reopen(log)}
                                                    canEdit={canEdit}
                                                    aiEnabled={ai_enabled}
                                                    onAnalyze={() =>
                                                        analyze(log)
                                                    }
                                                />
                                            </div>
                                        )}
                                    </li>
                                ))}
                            </ul>

                            {(logs.prev_page_url || logs.next_page_url) && (
                                <div className="flex shrink-0 justify-between">
                                    <Button
                                        variant="outline"
                                        disabled={!logs.prev_page_url}
                                        asChild={!!logs.prev_page_url}
                                    >
                                        {logs.prev_page_url ? (
                                            <Link href={logs.prev_page_url}>
                                                {t('Newer')}
                                            </Link>
                                        ) : (
                                            <span>{t('Newer')}</span>
                                        )}
                                    </Button>
                                    <Button
                                        variant="outline"
                                        disabled={!logs.next_page_url}
                                        asChild={!!logs.next_page_url}
                                    >
                                        {logs.next_page_url ? (
                                            <Link href={logs.next_page_url}>
                                                {t('Older')}
                                            </Link>
                                        ) : (
                                            <span>{t('Older')}</span>
                                        )}
                                    </Button>
                                </div>
                            )}
                        </div>

                        <aside className="hidden min-h-0 overflow-y-auto rounded-xl border bg-card p-6 shadow-xs lg:block">
                            {active ? (
                                <LogDetail
                                    key={active.id}
                                    log={active}
                                    generatedAt={generated_at}
                                    onResolve={() => resolve(active)}
                                    onReopen={() => reopen(active)}
                                    canEdit={canEdit}
                                    aiEnabled={ai_enabled}
                                    onAnalyze={() => analyze(active)}
                                />
                            ) : (
                                <p className="text-sm text-muted-foreground">
                                    {t('Select an entry to see its details')}
                                </p>
                            )}
                        </aside>
                    </div>
                )}
            </div>
        </>
    );
}

Logs.layout = {
    breadcrumbs: [{ title: 'Logs', href: index() }],
};
