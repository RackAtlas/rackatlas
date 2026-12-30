import { Form, Head } from '@inertiajs/react';
import TextLink from '@/components/text-link';
import { AuthField, authButton, authNote } from '@/components/auth-field';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { login, privacy } from '@/routes';
import { TurnstileField, useTurnstile } from '@/hooks/use-turnstile';
import { useTranslation } from '@/hooks/use-translation';

type Props = {
    passwordRules: string;
};

export default function Register({ passwordRules }: Props) {
    const { t } = useTranslation();
    const turnstile = useTurnstile('register');
    return (
        <>
            <Head title={t('Register')} />
            <Form
                action="/register"
                method="post"
                resetOnSuccess={['password', 'password_confirmation']}
                disableWhileProcessing
                onFinish={turnstile.reset}
                className="flex flex-col gap-5"
            >
                {({ processing, errors }) => (
                    <>
                        <div className="grid gap-4">
                            <AuthField
                                label={t('Name')}
                                error={errors.name}
                                id="name"
                                type="text"
                                required
                                tabIndex={1}
                                autoComplete="name"
                                name="name"
                            />

                            <AuthField
                                label={t('Email address')}
                                error={errors.email}
                                id="email"
                                type="email"
                                required
                                tabIndex={2}
                                autoComplete="email"
                                name="email"
                            />

                            <AuthField
                                label={t('Password')}
                                error={errors.password}
                                id="password"
                                required
                                tabIndex={3}
                                autoComplete="new-password"
                                name="password"
                                passwordrules={passwordRules}
                                type="password"
                            />

                            <AuthField
                                label={t('Confirm password')}
                                error={errors.password_confirmation}
                                id="password_confirmation"
                                required
                                tabIndex={4}
                                autoComplete="new-password"
                                name="password_confirmation"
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
                                tabIndex={5}
                                disabled={!turnstile.ready}
                                data-test="register-user-button"
                            >
                                {processing && <Spinner />}
                                {t('Create account')}
                            </Button>
                        </div>

                        <p className="text-center text-sm text-pretty text-muted-foreground">
                            {t('By registering you acknowledge our')}{' '}
                            <TextLink href={privacy()} tabIndex={7}>
                                {t('privacy policy')}
                            </TextLink>
                            .
                        </p>

                        <div className={authNote}>
                            {t('Already have an account?')}{' '}
                            <TextLink href={login()} tabIndex={6}>
                                {t('Log in')}
                            </TextLink>
                        </div>
                    </>
                )}
            </Form>
        </>
    );
}

Register.layout = {
    title: 'Create an account',
};
