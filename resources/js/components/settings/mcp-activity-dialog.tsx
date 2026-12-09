import { CircleAlert, CircleCheck } from 'lucide-react';
import { useEffect, useState } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { Skeleton } from '@/components/ui/skeleton';
import { useTranslation } from '@/hooks/use-translation';

type ToolUsage = {
    tool: string;
    calls: number;
    failed: number;
    last_at: string | null;
};

type Call = {
    id: number;
    tool: string;
    arguments: Record<string, unknown> | null;
    failed: boolean;
    error: string | null;
    duration_ms: number;
    ip: string | null;
    created_at: string;
};

type Activity = {
    total: number;
    failed: number;
    retention_days: number;
    tools: ToolUsage[];
    recent: Call[];
};

/**
 * What one MCP client or token called: counts per tool and the latest calls, loaded when the dialog opens.
 */
export function McpActivityDialog({
    name,
    url,
    onClose,
}: {
    name: string;
    url: string | null;
    onClose: () => void;
}) {
    const { t, locale } = useTranslation();
    const [activity, setActivity] = useState<Activity | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (!url) {
            return;
        }

        const controller = new AbortController();
        setActivity(null);
        setFailed(false);

        fetch(url, {
            headers: {
                Accept: 'application/json',
                'X-Requested-With': 'XMLHttpRequest',
            },
            credentials: 'same-origin',
            signal: controller.signal,
        })
            .then((response) => {
                if (!response.ok) {
                    throw new Error(String(response.status));
                }

                return response.json() as Promise<Activity>;
            })
            .then(setActivity)
            .catch((error: unknown) => {
                if (!controller.signal.aborted) {
                    console.error(error);
                    setFailed(true);
                }
            });

        return () => controller.abort();
    }, [url]);

    const formatTime = (value: string | null) =>
        value
            ? new Date(value).toLocaleString(locale, {
                  dateStyle: 'short',
                  timeStyle: 'medium',
              })
            : '—';

    const formatArguments = (args: Record<string, unknown> | null) => {
        if (!args || Object.keys(args).length === 0) {
            return null;
        }

        return Object.entries(args)
            .map(([key, value]) => `${key}: ${JSON.stringify(value)}`)
            .join(', ');
    };

    return (
        <Dialog open={url !== null} onOpenChange={(open) => !open && onClose()}>
            <DialogContent className="max-h-[85vh] overflow-y-auto sm:max-w-2xl">
                <DialogHeader>
                    <DialogTitle>
                        {t('Activity of :name', { name })}
                    </DialogTitle>
                    <DialogDescription>
                        {t('What it called over MCP in the last :days days.', {
                            days: activity?.retention_days ?? 30,
                        })}
                    </DialogDescription>
                </DialogHeader>

                {failed && (
                    <p className="text-sm text-destructive">
                        {t('The activity could not be loaded.')}
                    </p>
                )}

                {!failed && !activity && (
                    <div className="space-y-3">
                        <Skeleton className="h-16 w-full" />
                        <Skeleton className="h-32 w-full" />
                        <Skeleton className="h-48 w-full" />
                    </div>
                )}

                {activity && activity.total === 0 && (
                    <p className="py-6 text-center text-sm text-muted-foreground">
                        {t('No calls yet.')}
                    </p>
                )}

                {activity && activity.total > 0 && (
                    <div className="space-y-6">
                        <div className="grid grid-cols-3 gap-3">
                            <Stat label={t('Calls')} value={activity.total} />
                            <Stat
                                label={t('Tools used')}
                                value={activity.tools.length}
                            />
                            <Stat
                                label={t('Failures')}
                                value={activity.failed}
                                danger={activity.failed > 0}
                            />
                        </div>

                        <section className="space-y-2">
                            <h3 className="text-sm font-medium">
                                {t('By tool')}
                            </h3>
                            <div className="overflow-hidden rounded-lg border">
                                <table className="w-full text-sm">
                                    <thead className="bg-muted/50 text-xs text-muted-foreground">
                                        <tr>
                                            <th className="px-3 py-2 text-left font-medium">
                                                {t('Tool')}
                                            </th>
                                            <th className="px-3 py-2 text-right font-medium">
                                                {t('Calls')}
                                            </th>
                                            <th className="px-3 py-2 text-right font-medium">
                                                {t('Failures')}
                                            </th>
                                            <th className="px-3 py-2 text-right font-medium max-sm:hidden">
                                                {t('Last call')}
                                            </th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y">
                                        {activity.tools.map((usage) => (
                                            <tr key={usage.tool}>
                                                <td className="px-3 py-2 font-mono text-xs">
                                                    {usage.tool}
                                                </td>
                                                <td className="px-3 py-2 text-right tabular-nums">
                                                    {usage.calls}
                                                </td>
                                                <td
                                                    className={
                                                        usage.failed > 0
                                                            ? 'px-3 py-2 text-right text-destructive tabular-nums'
                                                            : 'px-3 py-2 text-right text-muted-foreground tabular-nums'
                                                    }
                                                >
                                                    {usage.failed}
                                                </td>
                                                <td className="px-3 py-2 text-right text-xs text-muted-foreground max-sm:hidden">
                                                    {formatTime(usage.last_at)}
                                                </td>
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </section>

                        <section className="space-y-2">
                            <h3 className="text-sm font-medium">
                                {t('Latest calls')}
                            </h3>
                            <ul className="divide-y rounded-lg border">
                                {activity.recent.map((call) => {
                                    const args = formatArguments(
                                        call.arguments,
                                    );

                                    return (
                                        <li
                                            key={call.id}
                                            className="flex gap-3 px-3 py-2"
                                        >
                                            {call.failed ? (
                                                <CircleAlert className="mt-0.5 size-4 shrink-0 text-destructive" />
                                            ) : (
                                                <CircleCheck className="mt-0.5 size-4 shrink-0 text-emerald-600" />
                                            )}
                                            <div className="min-w-0 flex-1 space-y-0.5">
                                                <div className="flex flex-wrap items-baseline justify-between gap-x-3">
                                                    <span className="font-mono text-xs font-medium">
                                                        {call.tool}
                                                    </span>
                                                    <span className="text-xs text-muted-foreground tabular-nums">
                                                        {formatTime(
                                                            call.created_at,
                                                        )}
                                                        {' · '}
                                                        {call.duration_ms} ms
                                                    </span>
                                                </div>
                                                {args && (
                                                    <p className="font-mono text-xs break-all text-muted-foreground">
                                                        {args}
                                                    </p>
                                                )}
                                                {call.error && (
                                                    <p className="text-xs break-words text-destructive">
                                                        {call.error}
                                                    </p>
                                                )}
                                            </div>
                                        </li>
                                    );
                                })}
                            </ul>
                        </section>
                    </div>
                )}
            </DialogContent>
        </Dialog>
    );
}

function Stat({
    label,
    value,
    danger = false,
}: {
    label: string;
    value: number;
    danger?: boolean;
}) {
    return (
        <div className="rounded-lg border p-3">
            <p className="text-xs text-muted-foreground">{label}</p>
            <p
                className={
                    danger
                        ? 'text-xl font-semibold text-destructive tabular-nums'
                        : 'text-xl font-semibold tabular-nums'
                }
            >
                {value}
            </p>
        </div>
    );
}
