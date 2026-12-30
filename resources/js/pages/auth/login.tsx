import { Form, Head } from '@inertiajs/react';
import TextLink from '@/components/text-link';
import {
    AuthField,
    AuthStatus,
    authButton,
    authNote,
} from '@/components/auth-field';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { store } from '@/routes/login';
import { request } from '@/routes/password';
import PasskeyVerify from '@/components/passkey-verify';
import { TurnstileField, useTurnstile } from '@/hooks/use-turnstile';
import { useTranslation } from '@/hooks/use-translation';

type Props = {
    status?: string;
    canResetPassword: boolean;
    canRegister: boolean;
};

export default function Login({
    status,
    canResetPassword,
    canRegister,
}: Props) {
    const { t } = useTranslation();
    const turnstile = useTurnstile('login');
    return (
        <>
            <Head title={t('Log in')} />

            {status && <AuthStatus>{status}</AuthStatus>}

            <Form
                {...store.form()}
                resetOnSuccess={['password']}
                onFinish={turnstile.reset}
                className="flex flex-col gap-5"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-4">
                            <AuthField
                                label={t('Email address')}
                                error={errors.email}
                                id="email"
                                type="email"
                                name="email"
                                required
                                tabIndex={1}
                                autoComplete="username"
                            />

                            <AuthField
                                label={t('Password')}
                                error={errors.password}
                                id="password"
                                name="password"
                                required
                                tabIndex={2}
                                autoComplete="current-password"
                                type="password"
                            />

                            <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4">
                                <div className="flex items-center gap-3">
                                    <Checkbox
                                        id="remember"
                                        name="remember"
                                        tabIndex={3}
                                    />
                                    <Label
                                        htmlFor="remember"
                                        className="text-[15px] font-normal"
                                    >
                                        {t('Remember me')}
                                    </Label>
                                </div>
                                {canResetPassword && (
                                    <TextLink
                                        href={request()}
                                        className="text-[15px]"
                                        tabIndex={5}
                                    >
                                        {t('Forgot your password?')}
                                    </TextLink>
                                )}
                            </div>

                            <TurnstileField
                                turnstile={turnstile}
                                error={errors.turnstile_token}
                            />

                            <Button
                                type="submit"
                                className={authButton}
                                tabIndex={4}
                                disabled={processing || !turnstile.ready}
                                data-test="login-button"
                            >
                                {processing && <Spinner />}
                                {t('Log in')}
                            </Button>
                        </div>
                    </>
                )}
            </Form>

            <PasskeyVerify below />

            {canRegister && (
                <div className={authNote}>
                    {t("Don't have an account?")}{' '}
                    <TextLink href="/register" tabIndex={5}>
                        {t('Sign up')}
                    </TextLink>
                </div>
            )}
        </>
    );
}

Login.layout = {
    title: 'Log in to your account',
};
