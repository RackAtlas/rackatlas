import { Form, Head } from '@inertiajs/react';
import { AuthField, authButton } from '@/components/auth-field';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { update } from '@/routes/password';
import { TurnstileField, useTurnstile } from '@/hooks/use-turnstile';
import { useTranslation } from '@/hooks/use-translation';

type Props = {
    token: string;
    email: string;
    passwordRules: string;
};

export default function ResetPassword({ token, email, passwordRules }: Props) {
    const { t } = useTranslation();
    const turnstile = useTurnstile('reset-password');
    return (
        <>
            <Head title={t('Reset password')} />

            <Form
                {...update.form()}
                transform={(data) => ({ ...data, token, email })}
                resetOnSuccess={['password', 'password_confirmation']}
                onFinish={turnstile.reset}
            >
                {({ processing, errors }) => (
                    <div className="grid gap-4">
                        <AuthField
                            label={t('Email')}
                            error={errors.email}
                            id="email"
                            type="email"
                            name="email"
                            autoComplete="email"
                            value={email}
                            readOnly
                        />

                        <AuthField
                            label={t('Password')}
                            error={errors.password}
                            id="password"
                            name="password"
                            autoComplete="new-password"
                            passwordrules={passwordRules}
                            type="password"
                        />

                        <AuthField
                            label={t('Confirm password')}
                            error={errors.password_confirmation}
                            id="password_confirmation"
                            name="password_confirmation"
                            autoComplete="new-password"
                            passwordrules={passwordRules}
                            type="password"
                        />

                        <TurnstileField
                            turnstile={turnstile}
                            error={errors.turnstile_token}
                        />

                        <Button
                            type="submit"
                            className={authButton}
                            disabled={processing || !turnstile.ready}
                            data-test="reset-password-button"
                        >
                            {processing && <Spinner />}
                            {t('Reset password')}
                        </Button>
                    </div>
                )}
            </Form>
        </>
    );
}

ResetPassword.layout = {
    title: 'Reset password',
    description: 'Please enter your new password below',
};
