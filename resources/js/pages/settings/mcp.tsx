import { Form, Head, router, usePage } from '@inertiajs/react';
import { useState } from 'react';
import {
    Activity,
    Bot,
    Check,
    Copy,
    KeyRound,
    PlugZap,
    ShieldCheck,
    Trash2,
    Unplug,
} from 'lucide-react';
import McpController from '@/actions/App/Http/Controllers/Settings/McpController';
import InputError from '@/components/input-error';
import { McpActivityDialog } from '@/components/settings/mcp-activity-dialog';
import { SettingsSection } from '@/components/settings/section';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { useClipboard } from '@/hooks/use-clipboard';
import { useTranslation } from '@/hooks/use-translation';
import { edit } from '@/routes/mcp';

type Connection = {
    client_id: string;
    name: string;
    connected_at: string | null;
    last_active_at: string | null;
    expires_at: string | null;
    calls: number;
};

type Token = {
    id: string;
    name: string;
    created_at: string | null;
    expires_at: string | null;
    calls: number;
};

type NewToken = { name: string; token: string };

type Props = {
    serverUrl: string;
    connections: Connection[];
    tokens: Token[];
};

function CopyField({ value, label }: { value: string; label: string }) {
    const { t } = useTranslation();
    const [copied, copy] = useClipboard();

    return (
        <div className="flex items-center gap-2">
            <code
                aria-label={label}
                className="min-w-0 flex-1 rounded-md border bg-muted/50 px-3 py-2 font-mono text-xs break-all"
            >
                {value}
            </code>
            <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label={t('Copy')}
                onClick={() => copy(value)}
            >
                {copied === value ? (
                    <Check className="size-4" />
                ) : (
                    <Copy className="size-4" />
                )}
            </Button>
        </div>
    );
}

function Step({
    index,
    children,
}: {
    index: number;
    children: React.ReactNode;
}) {
    return (
        <li className="flex gap-3">
            <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-semibold text-primary">
                {index}
            </span>
            <span className="min-w-0 pt-0.5">{children}</span>
        </li>
    );
}

export default function Mcp({ serverUrl, connections, tokens }: Props) {
    const { t, locale } = useTranslation();
    const { flash } = usePage<{ flash?: { mcp_token?: NewToken } }>();
    const created = (flash as { mcp_token?: NewToken } | undefined)?.mcp_token;

    const [activity, setActivity] = useState<{
        name: string;
        url: string;
    } | null>(null);

    const formatDate = (value: string | null) =>
        value ? new Date(value).toLocaleDateString(locale) : '—';

    const editorConfig = JSON.stringify(
        { mcpServers: { rackatlas: { url: serverUrl } } },
        null,
        2,
    );

    const disconnect = (connection: Connection) => {
        if (
            window.confirm(
                t('Disconnect :name? It loses access to RackAtlas.', {
                    name: connection.name,
                }),
            )
        ) {
            router.delete(
                McpController.destroyConnection.url(connection.client_id),
                { preserveScroll: true },
            );
        }
    };

    const revoke = (token: Token) => {
        if (
            window.confirm(
                t('Revoke :name? Anything using it stops working.', {
                    name: token.name,
                }),
            )
        ) {
            router.delete(McpController.destroyToken.url(token.id), {
                preserveScroll: true,
            });
        }
    };

    return (
        <>
            <Head title={t('MCP')} />

            <SettingsSection
                title={t('Connect an AI assistant')}
                description={t(
                    'Let Claude, Cursor or another MCP client read your servers, alerts, logs and documentation.',
                )}
            >
                <div className="flex items-start gap-3 rounded-lg border border-emerald-300 bg-emerald-50 p-4 text-sm dark:border-emerald-500/30 dark:bg-emerald-500/10">
                    <ShieldCheck className="mt-0.5 size-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                    <p>
                        {t(
                            'Read only. The assistant sees exactly what you see in the app: your teams, and in each only the parts you have a permission for. It cannot change anything and never connects to your servers.',
                        )}
                    </p>
                </div>

                <div className="grid gap-2">
                    <Label>{t('MCP server URL')}</Label>
                    <CopyField value={serverUrl} label={t('MCP server URL')} />
                </div>

                <div className="grid gap-6 xl:grid-cols-2">
                    <div className="space-y-3 rounded-lg border p-4">
                        <p className="flex items-center gap-2 font-medium">
                            <Bot className="size-4 text-primary" />
                            Claude
                        </p>
                        <ol className="space-y-2 text-sm text-muted-foreground">
                            <Step index={1}>
                                {t(
                                    'Open Settings → Connectors and choose "Add custom connector".',
                                )}
                            </Step>
                            <Step index={2}>
                                {t('Paste the URL above and confirm.')}
                            </Step>
                            <Step index={3}>
                                {t(
                                    'Sign in to RackAtlas in the window that opens and allow the access.',
                                )}
                            </Step>
                        </ol>
                    </div>
                    <div className="space-y-3 rounded-lg border p-4">
                        <p className="flex items-center gap-2 font-medium">
                            <PlugZap className="size-4 text-primary" />
                            {t('Cursor, VS Code and others')}
                        </p>
                        <p className="text-sm text-muted-foreground">
                            {t(
                                'Add the server to the MCP configuration of the editor. It asks you to sign in on the first use.',
                            )}
                        </p>
                        <pre className="overflow-x-auto rounded-md border bg-muted/50 p-3 font-mono text-xs">
                            {editorConfig}
                        </pre>
                    </div>
                </div>
            </SettingsSection>

            <SettingsSection
                title={t('Connected applications')}
                description={t(
                    'Assistants you allowed with OAuth. A connection that is not used for 90 days ends on its own.',
                )}
                flush={connections.length > 0}
            >
                {connections.length === 0 ? (
                    <p className="py-4 text-center text-sm text-muted-foreground">
                        {t('No application is connected yet.')}
                    </p>
                ) : (
                    <ul className="divide-y">
                        {connections.map((connection) => (
                            <li
                                key={connection.client_id}
                                className="flex items-center gap-4 px-4 py-4 sm:px-6"
                            >
                                <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                                    <Bot className="size-5" />
                                </span>
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium">
                                        {connection.name}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {t('Connected :date', {
                                            date: formatDate(
                                                connection.connected_at,
                                            ),
                                        })}
                                        {' · '}
                                        {t('Last active :date', {
                                            date: formatDate(
                                                connection.last_active_at,
                                            ),
                                        })}
                                        {' · '}
                                        {t(':count calls', {
                                            count: connection.calls,
                                        })}
                                    </p>
                                </div>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                        setActivity({
                                            name: connection.name,
                                            url: McpController.connectionActivity.url(
                                                connection.client_id,
                                            ),
                                        })
                                    }
                                >
                                    <Activity className="size-4" />
                                    <span className="max-sm:sr-only">
                                        {t('Activity')}
                                    </span>
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="text-destructive hover:text-destructive"
                                    onClick={() => disconnect(connection)}
                                >
                                    <Unplug className="size-4" />
                                    <span className="max-sm:sr-only">
                                        {t('Disconnect')}
                                    </span>
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}
            </SettingsSection>

            <SettingsSection
                title={t('Personal tokens')}
                description={t(
                    'For clients that cannot sign in with OAuth. Send the token in the header "Authorization: Bearer <token>". It is valid for one year.',
                )}
            >
                {created && (
                    <div className="space-y-2 rounded-lg border border-emerald-300 bg-emerald-50 p-4 dark:border-emerald-500/30 dark:bg-emerald-500/10">
                        <p className="text-sm font-medium">
                            {t('Copy the token now. It is shown only once.')}
                        </p>
                        <CopyField value={created.token} label={created.name} />
                    </div>
                )}

                {tokens.length > 0 && (
                    <ul className="divide-y rounded-lg border bg-card">
                        {tokens.map((token) => (
                            <li
                                key={token.id}
                                className="flex items-center gap-4 p-4"
                            >
                                <KeyRound className="size-4 shrink-0 text-muted-foreground" />
                                <div className="min-w-0 flex-1">
                                    <p className="truncate font-medium">
                                        {token.name}
                                    </p>
                                    <p className="text-xs text-muted-foreground">
                                        {t('Created :date', {
                                            date: formatDate(token.created_at),
                                        })}
                                        {' · '}
                                        {t('expires :date', {
                                            date: formatDate(token.expires_at),
                                        })}
                                        {' · '}
                                        {t(':count calls', {
                                            count: token.calls,
                                        })}
                                    </p>
                                </div>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    onClick={() =>
                                        setActivity({
                                            name: token.name,
                                            url: McpController.tokenActivity.url(
                                                token.id,
                                            ),
                                        })
                                    }
                                >
                                    <Activity className="size-4" />
                                    <span className="max-sm:sr-only">
                                        {t('Activity')}
                                    </span>
                                </Button>
                                <Button
                                    variant="ghost"
                                    size="icon"
                                    aria-label={t('Revoke :name', {
                                        name: token.name,
                                    })}
                                    onClick={() => revoke(token)}
                                >
                                    <Trash2 className="size-4" />
                                </Button>
                            </li>
                        ))}
                    </ul>
                )}

                <Form
                    {...McpController.store.form()}
                    options={{ preserveScroll: true }}
                    resetOnSuccess
                    className="flex flex-col gap-2 sm:flex-row sm:items-end"
                >
                    {({ processing, errors }) => (
                        <>
                            <div className="grid flex-1 gap-2">
                                <Label htmlFor="mcp-token-name">
                                    {t('Name')}
                                </Label>
                                <Input
                                    id="mcp-token-name"
                                    name="name"
                                    required
                                    maxLength={100}
                                    placeholder={t('My script')}
                                />
                                <InputError message={errors.name} />
                            </div>
                            <Button disabled={processing}>
                                {processing && <Spinner />}
                                {t('Create token')}
                            </Button>
                        </>
                    )}
                </Form>
            </SettingsSection>
            <McpActivityDialog
                name={activity?.name ?? ''}
                url={activity?.url ?? null}
                onClose={() => setActivity(null)}
            />
        </>
    );
}

Mcp.layout = {
    breadcrumbs: [{ title: 'MCP', href: edit() }],
};
