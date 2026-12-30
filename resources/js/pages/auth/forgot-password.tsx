// Components
import { Form, Head } from '@inertiajs/react';
import TextLink from '@/components/text-link';
import {
    AuthField,
    AuthStatus,
    authButton,
    authNote,
} from '@/components/auth-field';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { login } from '@/routes';
import { email } from '@/routes/password';
import { TurnstileField, useTurnstile } from '@/hooks/use-turnstile';
import { useTranslation } from '@/hooks/use-translation';

export default function ForgotPassword({ status }: { status?: string }) {
    const { t } = useTranslation();
    const turnstile = useTurnstile('forgot-password');
    return (
        <>
            <Head title={t('Forgot password')} />

            {status && <AuthStatus>{status}</AuthStatus>}

            <div className="space-y-6">
                <Form {...email.form()} onFinish={turnstile.reset}>
                    {({ processing, errors }) => (
                        <>
                            <AuthField
                                label={t('Email address')}
                                error={errors.email}
                                id="email"
                                type="email"
                                name="email"
                                autoComplete="email"
                            />

                            <TurnstileField
                                turnstile={turnstile}
                                error={errors.turnstile_token}
                            />

                            <div className="mt-5">
                                <Button
                                    className={authButton}
                                    disabled={processing || !turnstile.ready}
                                    data-test="email-password-reset-link-button"
                                >
                                    {processing && <Spinner />}
                                    {t('Email password reset link')}
                                </Button>
                            </div>
                        </>
                    )}
                </Form>

                <div className={authNote}>
                    <TextLink href={login()}>{t('Back to log in')}</TextLink>
                </div>
            </div>
        </>
    );
}

ForgotPassword.layout = {
    title: 'Forgot password',
    description: 'Enter your email to receive a password reset link',
};
