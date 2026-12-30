import { Link } from '@inertiajs/react';
import { StatusBadge } from '@/components/documents/meta';
import { useTranslation } from '@/hooks/use-translation';
import { timeAgo } from '@/lib/dashboard';
import { countryName } from '@/lib/countries';
import { serverAddress } from '@/lib/server-address';
import { dotClass } from '@/lib/server-colors';
import { cn } from '@/lib/utils';
import {
    create as createDocument,
    show as showDocument,
} from '@/routes/documents';
import type { DashboardServer, DocumentStatus } from '@/types';

type SystemInfo = {
    hostname?: string;
    os?: string;
    kernel?: string;
    arch?: string;
    cpu_model?: string;
    virtualization?: string;
    updates?: number;
    security_updates?: number;
    reboot_required?: boolean;
};

export type ServerSettings = Omit<DashboardServer, 'metrics'> & {
    system_info: SystemInfo | null;
    in_maintenance: boolean;
    watch_enabled: boolean;
    ssh_key_name: string | null;
    ssh_host_fingerprint: string | null;
    jump_host: string | null;
    jump_port: number | null;
    agent_version: string | null;
    created_at: string | null;
};

export type ServerDocuments = {
    items: { id: number; title: string; status: DocumentStatus }[];
    canCreate: boolean;
} | null;

function Section({
    title,
    children,
}: {
    title: string;
    children: React.ReactNode;
}) {
    return (
        <section aria-label={title} className="space-y-2.5">
            <h2 className="text-base font-semibold">{title}</h2>
            {children}
        </section>
    );
}

function Field({
    label,
    children,
}: {
    label: string;
    children: React.ReactNode;
}) {
    return (
        <div className="flex flex-wrap justify-between gap-x-4 gap-y-0.5 px-4 py-2.5 text-sm">
            <dt className="text-muted-foreground">{label}</dt>
            <dd className="min-w-0 font-medium break-all">{children}</dd>
        </div>
    );
}

export default function ServerDetails({
    server,
    documents,
    generatedAt,
}: {
    server: ServerSettings;
    documents: ServerDocuments;
    generatedAt: string;
}) {
    const { t, locale } = useTranslation();
    const ago = (iso: string) => timeAgo(iso, generatedAt, locale);

    const authLabel = {
        password: t('Password'),
        key: t('SSH key'),
        agent: t('Agent'),
    }[server.auth_type];

    const ignoredLabel: Record<string, string> = {
        cpu: t('CPU'),
        ram: t('Memory'),
        disk: t('Disks'),
        services: t('Failed services'),
        logs: t('Critical log entries'),
    };

    return (
        <div className="space-y-4">
            <div className="grid items-start gap-6 xl:grid-cols-2">
                <Section title={t('Server settings')}>
                    <dl className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                        <Field label={t('Address')}>
                            {serverAddress(server, t('Agent'))}
                        </Field>
                        {(server.provider || server.country) && (
                            <Field label={t('Location')}>
                                {[
                                    server.provider,
                                    server.country
                                        ? countryName(server.country, locale)
                                        : null,
                                ]
                                    .filter(Boolean)
                                    .join(' · ')}
                            </Field>
                        )}
                        <Field label={t('Authentication')}>
                            {authLabel}
                            {server.ssh_key_name && ` · ${server.ssh_key_name}`}
                            {server.auth_type !== 'agent' &&
                                server.uses_agent &&
                                ` · ${t('data from the agent')}`}
                        </Field>
                        {server.jump_host && (
                            <Field label={t('Jump host')}>
                                {server.jump_host}:{server.jump_port}
                            </Field>
                        )}
                        <Field label={t('Category')}>
                            {server.category ? (
                                <span className="inline-flex items-center gap-1.5">
                                    <span
                                        className={cn(
                                            'size-2 rounded-full',
                                            dotClass(server.category.color),
                                        )}
                                    />
                                    {server.category.name}
                                </span>
                            ) : (
                                '–'
                            )}
                        </Field>
                        {server.uses_agent && (
                            <Field label={t('Agent version')}>
                                {server.agent_version ?? '–'}
                            </Field>
                        )}
                        {server.ssh_host_fingerprint && (
                            <Field label={t('Host key')}>
                                <span className="font-mono text-xs">
                                    {server.ssh_host_fingerprint}
                                </span>
                            </Field>
                        )}
                        <Field label={t('Last data')}>
                            {server.last_seen_at
                                ? ago(server.last_seen_at)
                                : server.last_checked_at
                                  ? ago(server.last_checked_at)
                                  : '–'}
                        </Field>
                        <Field label={t('Added')}>
                            {server.created_at ? ago(server.created_at) : '–'}
                        </Field>
                        <Field label={t('Maintenance')}>
                            {server.in_maintenance ? t('On') : t('Off')}
                        </Field>
                        <Field label={t('Watched around the clock')}>
                            {server.watch_enabled ? t('On') : t('Off')}
                        </Field>
                        <Field label={t('Ignore warnings about')}>
                            {server.ignored_alerts.length > 0
                                ? server.ignored_alerts
                                      .map((key) => ignoredLabel[key] ?? key)
                                      .join(', ')
                                : t('None')}
                        </Field>
                    </dl>
                </Section>

                {server.system_info && (
                    <Section title={t('System')}>
                        <dl className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                            {(
                                [
                                    ['Hostname', server.system_info.hostname],
                                    ['Operating system', server.system_info.os],
                                    ['Kernel', server.system_info.kernel],
                                    ['Architecture', server.system_info.arch],
                                    ['Processor', server.system_info.cpu_model],
                                    [
                                        'Virtualization',
                                        server.system_info.virtualization,
                                    ],
                                ] as const
                            )
                                .filter(([, value]) => value)
                                .map(([label, value]) => (
                                    <Field key={label} label={t(label)}>
                                        {value}
                                    </Field>
                                ))}
                            {server.system_info.updates !== undefined && (
                                <Field label={t('Pending updates')}>
                                    {server.system_info.updates}
                                    {server.system_info.security_updates
                                        ? ` (${t(':count security', { count: server.system_info.security_updates })})`
                                        : ''}
                                </Field>
                            )}
                            {server.system_info.reboot_required !==
                                undefined && (
                                <Field label={t('Restart required')}>
                                    {server.system_info.reboot_required
                                        ? t('Yes')
                                        : t('No')}
                                </Field>
                            )}
                        </dl>
                    </Section>
                )}
            </div>

            {documents && (
                <Section title={t('Documentation')}>
                    {documents.items.length === 0 ? (
                        <p className="rounded-xl border border-dashed bg-card p-4 text-sm text-muted-foreground">
                            {t('This server has no documentation yet.')}{' '}
                            {documents.canCreate && (
                                <Link
                                    href={createDocument({
                                        query: {
                                            template: 'server',
                                            server: server.id,
                                        },
                                    })}
                                    className="text-primary underline underline-offset-2"
                                >
                                    {t('Write the server overview')}
                                </Link>
                            )}
                        </p>
                    ) : (
                        <>
                            <ul className="divide-y overflow-hidden rounded-xl border bg-card shadow-xs">
                                {documents.items.map((doc) => (
                                    <li key={doc.id}>
                                        <Link
                                            href={showDocument(doc.id)}
                                            className="flex items-center justify-between gap-3 px-4 py-2.5 text-sm hover:bg-muted/40"
                                        >
                                            <span className="min-w-0 break-words">
                                                {doc.title}
                                            </span>
                                            <StatusBadge status={doc.status} />
                                        </Link>
                                    </li>
                                ))}
                            </ul>
                            {documents.canCreate && (
                                <Link
                                    href={createDocument({
                                        query: { server: server.id },
                                    })}
                                    className="text-sm text-primary underline underline-offset-2"
                                >
                                    {t('Add a document')}
                                </Link>
                            )}
                        </>
                    )}
                </Section>
            )}
        </div>
    );
}
