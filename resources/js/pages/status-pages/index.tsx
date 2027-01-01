import { Head, Link, useForm } from '@inertiajs/react';
import { ExternalLink, Megaphone, Pencil, Plus } from 'lucide-react';
import type { FormEvent } from 'react';
import StatusPageController from '@/actions/App/Http/Controllers/StatusPageController';
import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useTranslation } from '@/hooks/use-translation';
import { index } from '@/routes/status-pages';
import { index as teamsIndex } from '@/routes/teams';

type Props = {
    team: { id: number; name: string } | null;
    canManage: boolean;
    pages: {
        id: number;
        title: string;
        is_published: boolean;
        monitors_count: number;
        url: string;
    }[];
};

export default function StatusPages({ team, canManage, pages }: Props) {
    const { t } = useTranslation();
    const form = useForm({ title: '' });

    const create = (event: FormEvent) => {
        event.preventDefault();
        form.post(StatusPageController.store.url());
    };

    if (!team) {
        return (
            <>
                <Head title={t('Status pages')} />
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

    return (
        <>
            <Head title={t('Status pages')} />

            <div className="mx-auto w-full max-w-5xl space-y-6 p-4 md:p-6">
                <div>
                    <h1 className="text-2xl font-semibold">
                        {t('Status pages')}
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        {t('Public pages that show whether your services run.')}
                    </p>
                </div>

                {canManage && (
                    <form onSubmit={create} className="space-y-1.5">
                        <div className="flex gap-2">
                            <Input
                                value={form.data.title}
                                onChange={(e) =>
                                    form.setData('title', e.target.value)
                                }
                                placeholder={t('Name of the new page')}
                                aria-label={t('Name of the new page')}
                            />
                            <Button type="submit" disabled={form.processing}>
                                <Plus className="size-4" />
                                {t('Create')}
                            </Button>
                        </div>
                        <InputError message={form.errors.title} />
                    </form>
                )}

                {pages.length === 0 ? (
                    <div className="rounded-xl border border-dashed bg-card p-10 text-center">
                        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-muted">
                            <Megaphone className="size-7 text-muted-foreground" />
                        </div>
                        <p className="font-medium">{t('No status pages yet')}</p>
                    </div>
                ) : (
                    <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                        {pages.map((page) => (
                            <li
                                key={page.id}
                                className="flex flex-wrap items-center gap-3 px-4 py-3"
                            >
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium">
                                        {page.title}
                                    </p>
                                    <p className="truncate font-mono text-xs text-muted-foreground">
                                        {page.url}
                                    </p>
                                </div>
                                <span className="text-xs text-muted-foreground">
                                    {t('Monitors')}: {page.monitors_count}
                                </span>
                                <span className="rounded-full bg-muted px-2 py-0.5 text-xs">
                                    {page.is_published
                                        ? t('Published')
                                        : t('Draft')}
                                </span>
                                {page.is_published && (
                                    <Button variant="outline" size="sm" asChild>
                                        <a
                                            href={page.url}
                                            target="_blank"
                                            rel="noreferrer"
                                        >
                                            <ExternalLink className="size-4" />
                                            {t('Open page')}
                                        </a>
                                    </Button>
                                )}
                                {canManage && (
                                    <Button variant="outline" size="sm" asChild>
                                        <Link
                                            href={StatusPageController.edit.url(
                                                page.id,
                                            )}
                                        >
                                            <Pencil className="size-4" />
                                            {t('Edit')}
                                        </Link>
                                    </Button>
                                )}
                            </li>
                        ))}
                    </ul>
                )}
            </div>
        </>
    );
}

StatusPages.layout = {
    breadcrumbs: [{ title: 'Status pages', href: index() }],
};
