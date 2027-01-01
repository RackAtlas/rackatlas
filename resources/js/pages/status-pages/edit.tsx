import { Head, router, useForm } from '@inertiajs/react';
import { ArrowDown, ArrowUp, ExternalLink, Trash2 } from 'lucide-react';
import { useEffect, useMemo } from 'react';
import type { ComponentProps, FormEvent } from 'react';
import StatusPageController from '@/actions/App/Http/Controllers/StatusPageController';
import StatusPageDomainController from '@/actions/App/Http/Controllers/StatusPageDomainController';
import InputError from '@/components/input-error';
import CopyField from '@/components/servers/copy-field';
import { StatusView } from '@/components/status/status-view';
import type {
    StatusDay,
    StatusLook,
    StatusRow,
    StatusState,
} from '@/components/status/status-view';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { useTranslation } from '@/hooks/use-translation';
import { cn } from '@/lib/utils';
import { index } from '@/routes/status-pages';

type Entry = { id: number; label: string; section: string };

type Page = Omit<StatusLook, 'logo_url'> & {
    id: number;
    slug: string;
    show_uptime: boolean;
    show_response_time: boolean;
    is_published: boolean;
    logo_url: string | null;
    url: string;
    domain: Domain;
    monitors: { id: number; label: string | null; section: string | null }[];
};

type Domain = {
    name: string | null;
    verified: boolean;
    cname_target: string;
    txt_name: string | null;
    txt_value: string | null;
};

type Monitor = {
    id: number;
    name: string;
    status: StatusState;
    uptime: number | null;
    uptime_30: number | null;
    response_ms: number | null;
    days: StatusDay[];
};

const ACCENTS = [
    '#10b981',
    '#3b82f6',
    '#8b5cf6',
    '#ec4899',
    '#f97316',
    '#14b8a6',
    '#64748b',
];

const fieldClass =
    'w-full rounded-md border border-input bg-white dark:bg-input/30 px-3 py-2 text-sm shadow-xs outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50';

const card = 'space-y-4 rounded-xl border bg-card p-4 shadow-xs';

/** The own domain of the page, saved on its own, with the DNS records to set. */
function CustomDomain({ pageId, domain }: { pageId: number; domain: Domain }) {
    const { t } = useTranslation();
    const form = useForm({ domain: domain.name ?? '' });

    const save = (event: FormEvent) => {
        event.preventDefault();
        form.put(StatusPageDomainController.update.url(pageId), {
            preserveScroll: true,
        });
    };

    const verify = () =>
        router.post(
            StatusPageDomainController.verify.url(pageId),
            {},
            {
                preserveScroll: true,
                onError: (errors) => form.setError('domain', errors.domain),
                onSuccess: () => form.clearErrors(),
            },
        );

    const record = (type: string, name: string, value: string) => (
        <div className="space-y-2 rounded-lg border p-3">
            <p className="text-xs font-semibold">
                {t(':type record', { type })}
            </p>
            <CopyField label={t('Name')} value={name} />
            <CopyField label={t('Value')} value={value} />
        </div>
    );

    return (
        <form onSubmit={save} className={card}>
            <div className="flex items-center justify-between gap-2">
                <h2 className="font-semibold">{t('Own domain')}</h2>
                {domain.name && (
                    <span
                        className={cn(
                            'rounded-full px-2 py-0.5 text-xs font-medium',
                            domain.verified
                                ? 'bg-emerald-500/10 text-emerald-700 dark:text-emerald-300'
                                : 'bg-amber-500/10 text-amber-700 dark:text-amber-300',
                        )}
                    >
                        {domain.verified
                            ? t('Verified')
                            : t('Waiting for verification')}
                    </span>
                )}
            </div>

            <div className="space-y-1.5">
                <div className="flex gap-2">
                    <Input
                        value={form.data.domain}
                        onChange={(e) => form.setData('domain', e.target.value)}
                        placeholder="status.example.com"
                        aria-label={t('Own domain')}
                    />
                    <Button type="submit" disabled={form.processing}>
                        {t('Save')}
                    </Button>
                </div>
                <InputError message={form.errors.domain} />
            </div>

            <ol className="list-decimal space-y-1 pl-5 text-sm text-muted-foreground">
                <li>
                    {t(
                        'Enter a subdomain, for example status.example.com. A domain without a subdomain cannot have a CNAME record.',
                    )}
                </li>
                <li>
                    {t(
                        'Add both records below where you manage the DNS of the domain. In Cloudflare set the CNAME to "DNS only".',
                    )}
                </li>
                <li>
                    {t('Click Verify. A change of DNS can take up to an hour.')}
                </li>
                <li>
                    {t(
                        'The HTTPS certificate of your domain has to be set up on the RackAtlas server. Ask its administrator.',
                    )}
                </li>
            </ol>

            {domain.name && domain.txt_name && domain.txt_value && (
                <>
                    {record('CNAME', domain.name, domain.cname_target)}
                    {record('TXT', domain.txt_name, domain.txt_value)}
                    <Button type="button" variant="outline" onClick={verify}>
                        {t('Verify')}
                    </Button>
                </>
            )}
        </form>
    );
}

export default function EditStatusPage({
    page,
    monitors,
}: {
    page: Page;
    monitors: Monitor[];
}) {
    const { t } = useTranslation();
    const form = useForm({
        title: page.title,
        slug: page.slug,
        description: page.description ?? '',
        footer: page.footer ?? '',
        website_url: page.website_url ?? '',
        accent: page.accent,
        theme: page.theme,
        history_days: page.history_days,
        show_uptime: page.show_uptime,
        show_response_time: page.show_response_time,
        is_published: page.is_published,
        logo: null as File | null,
        remove_logo: false,
        monitors: page.monitors.map((entry): Entry => ({
            id: entry.id,
            label: entry.label ?? '',
            section: entry.section ?? '',
        })),
    });
    const { data, setData } = form;
    const errors = form.errors as Record<string, string | undefined>;

    // The chosen file is shown in the preview before it is uploaded.
    const picked = useMemo(
        () => (data.logo ? URL.createObjectURL(data.logo) : null),
        [data.logo],
    );
    useEffect(
        () => () => {
            if (picked) {
                URL.revokeObjectURL(picked);
            }
        },
        [picked],
    );
    const logo = picked ?? (data.remove_logo ? null : page.logo_url);

    const byId = new Map(monitors.map((monitor) => [monitor.id, monitor]));
    // A monitor deleted meanwhile is dropped from the list.
    const chosen = data.monitors.filter((entry) => byId.has(entry.id));

    const rows: StatusRow[] = chosen.map((entry) => {
        const monitor = byId.get(entry.id)!;

        return {
            id: monitor.id,
            name: entry.label || monitor.name,
            section: entry.section || null,
            status: monitor.status,
            uptime: data.show_uptime
                ? data.history_days === 30
                    ? monitor.uptime_30
                    : monitor.uptime
                : null,
            response_ms: data.show_response_time ? monitor.response_ms : null,
            days: monitor.days.slice(-data.history_days),
        };
    });

    const toggle = (id: number) =>
        setData(
            'monitors',
            chosen.some((entry) => entry.id === id)
                ? chosen.filter((entry) => entry.id !== id)
                : [...chosen, { id, label: '', section: '' }],
        );

    const move = (from: number, to: number) => {
        const next = [...chosen];
        next.splice(to, 0, ...next.splice(from, 1));
        setData('monitors', next);
    };

    const change = (id: number, key: 'label' | 'section', value: string) =>
        setData(
            'monitors',
            chosen.map((entry) =>
                entry.id === id ? { ...entry, [key]: value } : entry,
            ),
        );

    const submit = (event: FormEvent) => {
        event.preventDefault();
        // A file can only travel in a POST, Laravel reads the method from the field.
        form.transform((values) => ({
            ...values,
            monitors: values.monitors.filter((entry) => byId.has(entry.id)),
            _method: 'put',
        }));
        form.post(StatusPageController.update.url(page.id), {
            preserveScroll: true,
            forceFormData: true,
            onSuccess: () => {
                setData((values) => ({
                    ...values,
                    logo: null,
                    remove_logo: false,
                }));
            },
        });
    };

    const remove = () => {
        if (
            window.confirm(
                t('Delete the status page :name?', { name: page.title }),
            )
        ) {
            router.delete(StatusPageController.destroy.url(page.id));
        }
    };

    const text = (
        key: 'title' | 'slug' | 'footer' | 'website_url',
        label: string,
        props: ComponentProps<typeof Input> = {},
    ) => (
        <div className="space-y-1.5">
            <Label htmlFor={`status-${key}`}>{label}</Label>
            <Input
                id={`status-${key}`}
                value={data[key]}
                onChange={(e) => setData(key, e.target.value)}
                {...props}
            />
            <InputError message={errors[key]} />
        </div>
    );

    const flag = (
        key: 'is_published' | 'show_uptime' | 'show_response_time',
        label: string,
    ) => (
        <div className="flex items-center justify-between gap-4">
            <Label htmlFor={`status-${key}`}>{label}</Label>
            <Switch
                id={`status-${key}`}
                checked={data[key]}
                onCheckedChange={(value) => setData(key, value)}
            />
        </div>
    );

    return (
        <>
            <Head title={page.title} />

            <div className="@container mx-auto w-full max-w-[100rem] p-4 md:p-6">
                <div className="grid items-start gap-6 @4xl:grid-cols-2">
                    <div className="min-w-0 space-y-4">
                        <form onSubmit={submit} className="space-y-4">
                            <div className={card}>
                                {flag('is_published', t('Published'))}
                                {text('title', t('Name'))}
                                {text('slug', t('Address of the page'))}
                                <p className="text-xs break-all text-muted-foreground">
                                    {page.url}
                                </p>
                                <div className="space-y-1.5">
                                    <Label htmlFor="status-description">
                                        {t('Description')}
                                    </Label>
                                    <textarea
                                        id="status-description"
                                        rows={2}
                                        className={fieldClass}
                                        value={data.description}
                                        onChange={(e) =>
                                            setData(
                                                'description',
                                                e.target.value,
                                            )
                                        }
                                    />
                                    <InputError message={errors.description} />
                                </div>
                                {text('website_url', t('Your website'), {
                                    placeholder: 'https://example.com',
                                })}
                                {text('footer', t('Footer text'))}
                            </div>

                            <div className={card}>
                                <h2 className="font-semibold">
                                    {t('Appearance')}
                                </h2>
                                <div className="space-y-1.5">
                                    <Label htmlFor="status-logo">Logo</Label>
                                    <div className="flex gap-2">
                                        <Input
                                            // A new key empties the picker after saving or removing.
                                            key={`${page.logo_url}-${data.remove_logo}`}
                                            id="status-logo"
                                            type="file"
                                            accept="image/png,image/jpeg,image/webp"
                                            onChange={(e) =>
                                                setData((values) => ({
                                                    ...values,
                                                    logo:
                                                        e.target.files?.[0] ??
                                                        null,
                                                    remove_logo: false,
                                                }))
                                            }
                                        />
                                        {logo && (
                                            <Button
                                                type="button"
                                                variant="outline"
                                                onClick={() =>
                                                    setData((values) => ({
                                                        ...values,
                                                        logo: null,
                                                        remove_logo: true,
                                                    }))
                                                }
                                            >
                                                {t('Remove')}
                                            </Button>
                                        )}
                                    </div>
                                    <InputError message={errors.logo} />
                                </div>
                                <div className="space-y-1.5">
                                    <Label htmlFor="status-accent">
                                        {t('Colour')}
                                    </Label>
                                    <div className="flex flex-wrap items-center gap-2">
                                        {ACCENTS.map((color) => (
                                            <button
                                                key={color}
                                                type="button"
                                                onClick={() =>
                                                    setData('accent', color)
                                                }
                                                aria-label={color}
                                                aria-pressed={
                                                    data.accent === color
                                                }
                                                className={cn(
                                                    'size-7 rounded-full border-2 border-transparent',
                                                    data.accent === color &&
                                                        'border-foreground',
                                                )}
                                                style={{ background: color }}
                                            />
                                        ))}
                                        <input
                                            id="status-accent"
                                            type="color"
                                            value={data.accent}
                                            onChange={(e) =>
                                                setData(
                                                    'accent',
                                                    e.target.value,
                                                )
                                            }
                                            className="h-8 w-12 cursor-pointer bg-transparent"
                                        />
                                    </div>
                                    <InputError message={errors.accent} />
                                </div>
                                <div className="grid grid-cols-2 gap-3">
                                    <div className="space-y-1.5">
                                        <Label htmlFor="status-theme">
                                            {t('Colour mode')}
                                        </Label>
                                        <select
                                            id="status-theme"
                                            className={fieldClass}
                                            value={data.theme}
                                            onChange={(e) =>
                                                setData(
                                                    'theme',
                                                    e.target
                                                        .value as Page['theme'],
                                                )
                                            }
                                        >
                                            <option value="auto">
                                                {t('By the visitor')}
                                            </option>
                                            <option value="light">
                                                {t('Light')}
                                            </option>
                                            <option value="dark">
                                                {t('Dark')}
                                            </option>
                                        </select>
                                    </div>
                                    <div className="space-y-1.5">
                                        <Label htmlFor="status-history">
                                            {t('History')}
                                        </Label>
                                        <select
                                            id="status-history"
                                            className={fieldClass}
                                            value={data.history_days}
                                            onChange={(e) =>
                                                setData(
                                                    'history_days',
                                                    Number(e.target.value),
                                                )
                                            }
                                        >
                                            {[30, 90].map((days) => (
                                                <option key={days} value={days}>
                                                    {t('Last :days days', {
                                                        days,
                                                    })}
                                                </option>
                                            ))}
                                        </select>
                                    </div>
                                </div>
                                {flag('show_uptime', t('Show availability'))}
                                {flag(
                                    'show_response_time',
                                    t('Show response time'),
                                )}
                            </div>

                            <div className={card}>
                                <h2 className="font-semibold">
                                    {t('Monitors')}
                                </h2>
                                {monitors.length === 0 && (
                                    <p className="text-sm text-muted-foreground">
                                        {t('No monitors yet')}
                                    </p>
                                )}
                                <div className="flex flex-wrap gap-2">
                                    {monitors.map((monitor) => {
                                        const on = chosen.some(
                                            (entry) => entry.id === monitor.id,
                                        );

                                        return (
                                            <Button
                                                key={monitor.id}
                                                type="button"
                                                size="sm"
                                                variant={
                                                    on ? 'default' : 'outline'
                                                }
                                                aria-pressed={on}
                                                onClick={() =>
                                                    toggle(monitor.id)
                                                }
                                            >
                                                {monitor.name}
                                            </Button>
                                        );
                                    })}
                                </div>
                                {chosen.length > 0 && (
                                    <p className="text-xs text-muted-foreground">
                                        {t(
                                            'Visitors see the public name and never the address of a monitor.',
                                        )}
                                    </p>
                                )}
                                <ul className="space-y-2">
                                    {chosen.map((entry, position) => (
                                        <li
                                            key={entry.id}
                                            className="flex gap-2"
                                        >
                                            <Input
                                                value={entry.label}
                                                maxLength={100}
                                                placeholder={
                                                    byId.get(entry.id)!.name
                                                }
                                                aria-label={t('Public name')}
                                                onChange={(e) =>
                                                    change(
                                                        entry.id,
                                                        'label',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                            <Input
                                                value={entry.section}
                                                maxLength={60}
                                                placeholder={t('Section')}
                                                aria-label={t('Section')}
                                                onChange={(e) =>
                                                    change(
                                                        entry.id,
                                                        'section',
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                disabled={position === 0}
                                                aria-label={t('Move up')}
                                                onClick={() =>
                                                    move(position, position - 1)
                                                }
                                            >
                                                <ArrowUp className="size-4" />
                                            </Button>
                                            <Button
                                                type="button"
                                                variant="ghost"
                                                size="icon"
                                                disabled={
                                                    position ===
                                                    chosen.length - 1
                                                }
                                                aria-label={t('Move down')}
                                                onClick={() =>
                                                    move(position, position + 1)
                                                }
                                            >
                                                <ArrowDown className="size-4" />
                                            </Button>
                                        </li>
                                    ))}
                                </ul>
                            </div>

                            <div className="flex flex-wrap gap-2">
                                <Button
                                    type="submit"
                                    disabled={form.processing}
                                >
                                    {t('Save')}
                                </Button>
                                {page.is_published && (
                                    <Button variant="outline" asChild>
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
                                <Button
                                    type="button"
                                    variant="ghost"
                                    className="ml-auto text-destructive hover:text-destructive"
                                    onClick={remove}
                                >
                                    <Trash2 className="size-4" />
                                    {t('Delete')}
                                </Button>
                            </div>
                        </form>

                        <CustomDomain
                            // Saving another domain starts the card over.
                            key={page.domain.name ?? ''}
                            pageId={page.id}
                            domain={page.domain}
                        />
                    </div>

                    <div className="min-w-0 space-y-2 @4xl:sticky @4xl:top-4">
                        <p className="text-sm font-medium text-muted-foreground">
                            {t('Preview')}
                        </p>
                        <div className="overflow-hidden rounded-xl border">
                            <StatusView
                                preview
                                page={{ ...data, logo_url: logo }}
                                rows={rows}
                            />
                        </div>
                    </div>
                </div>
            </div>
        </>
    );
}

EditStatusPage.layout = {
    breadcrumbs: [{ title: 'Status pages', href: index() }],
};
