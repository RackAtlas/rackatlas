import { Head, usePage } from '@inertiajs/react';
import { ArrowLeftRight, Check, Server, X } from 'lucide-react';
import { useState } from 'react';
import AppLogoIcon from '@/components/app-logo-icon';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { useTranslation } from '@/hooks/use-translation';

type Props = {
    client: { name: string; redirect: string | null };
    user: { name: string; email: string };
    teams: { name: string; role: string; servers_count: number }[];
    authToken: string;
    csrfToken: string;
    authorizeUrl: string;
};

function Point({ allowed, children }: { allowed: boolean; children: string }) {
    const Icon = allowed ? Check : X;

    return (
        <li className="flex items-start gap-2.5">
            <span
                className={
                    allowed
                        ? 'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-600 dark:text-emerald-400'
                        : 'mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-muted-foreground'
                }
            >
                <Icon className="size-3.5" />
            </span>
            <span>{children}</span>
        </li>
    );
}

/**
 * The OAuth consent screen: an AI assistant asks to read RackAtlas as the signed-in user.
 * The answer is a plain form post, because Passport answers with a redirect to the client.
 */
export default function OAuthAuthorize({
    client,
    user,
    teams,
    authToken,
    csrfToken,
    authorizeUrl,
}: Props) {
    const { t } = useTranslation();
    const { name: appName } = usePage<{ name: string }>().props;
    const [answer, setAnswer] = useState<'allow' | 'deny' | null>(null);
    const initial = client.name.trim().charAt(0).toUpperCase() || '?';

    return (
        <>
            <Head title={t('Allow access')} />

            <div className="flex items-center justify-center gap-4">
                <span className="flex size-14 items-center justify-center rounded-2xl border bg-card text-xl font-semibold shadow-xs">
                    {initial}
                </span>
                <span className="flex items-center gap-1 text-muted-foreground">
                    <span className="h-px w-4 bg-border" />
                    <ArrowLeftRight className="size-4" />
                    <span className="h-px w-4 bg-border" />
                </span>
                <span className="flex size-14 items-center justify-center rounded-2xl bg-primary shadow-xs">
                    <AppLogoIcon
                        className="size-7 fill-primary-foreground"
                        style={
                            {
                                '--logo-dot': 'var(--primary)',
                            } as React.CSSProperties
                        }
                    />
                </span>
            </div>

            <div className="space-y-1 text-center">
                <p className="text-lg leading-snug">
                    <span className="font-semibold">{client.name}</span>{' '}
                    {t('wants to access your :app account.', {
                        app: appName,
                    })}
                </p>
                <p className="text-sm text-muted-foreground">
                    {t('Signed in as :name', { name: user.name })}{' '}
                    <span className="text-foreground">({user.email})</span>
                </p>
            </div>

            <div className="space-y-4 rounded-xl border bg-card shadow-xs p-5 text-sm">
                <div className="space-y-2.5">
                    <p className="font-medium">{t('It will be able to')}</p>
                    <ul className="space-y-2">
                        <Point allowed>
                            {t(
                                'Read your servers, metrics, alerts, logs, applications, containers, backups and documentation.',
                            )}
                        </Point>
                    </ul>
                </div>
                <div className="space-y-2.5 border-t pt-4">
                    <p className="font-medium">{t('It will not be able to')}</p>
                    <ul className="space-y-2 text-muted-foreground">
                        <Point allowed={false}>
                            {t(
                                'Change anything in the app or on your servers.',
                            )}
                        </Point>
                        <Point allowed={false}>
                            {t(
                                'Connect to your servers: it reads only what the app has already collected, never over SSH.',
                            )}
                        </Point>
                        <Point allowed={false}>
                            {t(
                                'See more than you see: teams you are not in and parts you have no permission for stay hidden.',
                            )}
                        </Point>
                    </ul>
                </div>
                {teams.length > 0 && (
                    <div className="space-y-2.5 border-t pt-4">
                        <p className="font-medium">{t('Your teams')}</p>
                        <ul className="flex flex-wrap gap-2">
                            {teams.map((team) => (
                                <li
                                    key={team.name}
                                    className="flex items-center gap-1.5 rounded-md border bg-muted/40 px-2 py-1 text-xs"
                                >
                                    <Server className="size-3 text-muted-foreground" />
                                    <span className="font-medium">
                                        {team.name}
                                    </span>
                                    <span className="text-muted-foreground">
                                        {t(':count servers', {
                                            count: team.servers_count,
                                        })}
                                    </span>
                                </li>
                            ))}
                        </ul>
                    </div>
                )}
            </div>

            <form
                id="oauth-approve"
                method="post"
                action={authorizeUrl}
                onSubmit={() => setAnswer('allow')}
                hidden
            >
                <input type="hidden" name="_token" value={csrfToken} />
                <input type="hidden" name="auth_token" value={authToken} />
            </form>
            <form
                id="oauth-deny"
                method="post"
                action={authorizeUrl}
                onSubmit={() => setAnswer('deny')}
                hidden
            >
                <input type="hidden" name="_method" value="DELETE" />
                <input type="hidden" name="_token" value={csrfToken} />
                <input type="hidden" name="auth_token" value={authToken} />
            </form>

            <div className="space-y-3">
                <div className="grid grid-cols-2 gap-3">
                    <Button
                        type="submit"
                        form="oauth-deny"
                        variant="outline"
                        size="lg"
                        disabled={answer !== null}
                        data-test="oauth-deny"
                    >
                        {answer === 'deny' && <Spinner />}
                        {t('Decline')}
                    </Button>
                    <Button
                        type="submit"
                        form="oauth-approve"
                        size="lg"
                        disabled={answer !== null}
                        data-test="oauth-approve"
                    >
                        {answer === 'allow' && <Spinner />}
                        {t('Allow')}
                    </Button>
                </div>
                {client.redirect && (
                    <p className="text-center text-xs text-muted-foreground">
                        {t('After you answer you return to :target.', {
                            target: client.redirect,
                        })}{' '}
                        {t('You can disconnect it any time in Settings → MCP.')}
                    </p>
                )}
            </div>
        </>
    );
}

OAuthAuthorize.layout = {
    title: 'Allow access',
    description: 'An AI assistant asks to read your data.',
};
