import { useHttp } from '@inertiajs/react';
import { FileMinus, FilePen, FilePlus } from 'lucide-react';
import { useEffect, useState } from 'react';
import LogController from '@/actions/App/Http/Controllers/Servers/LogController';
import { Spinner } from '@/components/ui/spinner';
import { useTranslation } from '@/hooks/use-translation';
import { cn } from '@/lib/utils';

type FileChange = {
    kind: 'added' | 'modified' | 'deleted';
    path: string;
    size: number | null;
    previous_size: number | null;
    modified_at: string | null;
    mode: string | null;
    previous_mode: string | null;
    owner: string | null;
    previous_owner: string | null;
    group: string | null;
    previous_group: string | null;
    sha256: string | null;
};

const KIND = {
    added: {
        icon: FilePlus,
        label: 'New file',
        className: 'text-emerald-700 dark:text-emerald-400',
    },
    modified: {
        icon: FilePen,
        label: 'Modified file',
        className: 'text-amber-700 dark:text-amber-400',
    },
    deleted: {
        icon: FileMinus,
        label: 'Deleted file',
        className: 'text-red-700 dark:text-red-400',
    },
} as const;

function bytes(value: number | null): string {
    if (value === null) {
        return '?';
    }

    const units = ['B', 'kB', 'MB', 'GB'];
    let size = value;
    let unit = 0;

    while (size >= 1024 && unit < units.length - 1) {
        size /= 1024;
        unit++;
    }

    return `${unit === 0 ? size : size.toFixed(1)} ${units[unit]}`;
}

/** What differs from the previous scan, as "644 → 600". Only the parts that changed are shown. */
function differences(change: FileChange): string[] {
    if (change.kind !== 'modified') {
        return [];
    }

    const parts: string[] = [];

    if (change.previous_size !== change.size) {
        parts.push(`${bytes(change.previous_size)} → ${bytes(change.size)}`);
    }

    if (change.previous_mode !== change.mode) {
        parts.push(`${change.previous_mode ?? '?'} → ${change.mode ?? '?'}`);
    }

    const before = `${change.previous_owner ?? '?'}:${change.previous_group ?? '?'}`;
    const after = `${change.owner ?? '?'}:${change.group ?? '?'}`;

    if (before !== after) {
        parts.push(`${before} → ${after}`);
    }

    return parts;
}

/**
 * The files behind one entry of the file watch, loaded when the entry is opened.
 */
export default function FileChanges({ logId }: { logId: number }) {
    const { t, locale } = useTranslation();
    const http = useHttp<Record<string, never>, { changes: FileChange[] }>(
        {},
    );
    const [changes, setChanges] = useState<FileChange[] | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        setChanges(null);
        setFailed(false);

        http.get(LogController.files.url(logId))
            .then((response) => setChanges(response.changes))
            .catch(() => setFailed(true));
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [logId]);

    if (failed) {
        return (
            <p className="text-sm text-destructive">
                {t('The changed files could not be loaded.')}
            </p>
        );
    }

    if (changes === null) {
        return (
            <div className="space-y-2" aria-busy="true">
                <Spinner />
                {[0, 1, 2].map((row) => (
                    <div
                        key={row}
                        className="h-10 animate-pulse rounded-md bg-muted"
                    />
                ))}
            </div>
        );
    }

    return (
        <div className="space-y-2" data-test="file-changes">
            <h3 className="text-xs font-medium tracking-wide text-muted-foreground uppercase">
                {t('Changed files')}
            </h3>
            {changes.length === 0 ? (
                <p className="text-sm text-muted-foreground">
                    {t('The list of files is not available any more.')}
                </p>
            ) : (
                <ul className="divide-y rounded-lg border text-xs">
                    {changes.map((change) => {
                        const kind = KIND[change.kind];
                        const Icon = kind.icon;
                        const diff = differences(change);

                        return (
                            <li
                                key={`${change.kind}:${change.path}`}
                                className="flex gap-2 p-2.5"
                            >
                                <Icon
                                    className={cn(
                                        'mt-0.5 size-4 shrink-0',
                                        kind.className,
                                    )}
                                    aria-label={t(kind.label)}
                                />
                                <div className="min-w-0 space-y-0.5">
                                    <p className="font-mono break-all">
                                        {change.path}
                                    </p>
                                    <p className="text-muted-foreground">
                                        <span className={kind.className}>
                                            {t(kind.label)}
                                        </span>
                                        {change.kind !== 'deleted' && (
                                            <>
                                                {' · '}
                                                {bytes(change.size)}
                                                {' · '}
                                                {change.mode} {change.owner}:
                                                {change.group}
                                                {change.modified_at &&
                                                    ` · ${new Date(change.modified_at).toLocaleString(locale)}`}
                                            </>
                                        )}
                                        {diff.length > 0 &&
                                            ` · ${diff.join(' · ')}`}
                                    </p>
                                    {change.sha256 && (
                                        <p
                                            className="truncate font-mono text-[11px] text-muted-foreground"
                                            title={change.sha256}
                                        >
                                            sha256 {change.sha256}
                                        </p>
                                    )}
                                </div>
                            </li>
                        );
                    })}
                </ul>
            )}
        </div>
    );
}
