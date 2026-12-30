// Components
import { Form, Head } from '@inertiajs/react';
import TextLink from '@/components/text-link';
import { AuthStatus, authButton } from '@/components/auth-field';
import { Button } from '@/components/ui/button';
import { Spinner } from '@/components/ui/spinner';
import { logout } from '@/routes';
import { send } from '@/routes/verification';
import { useTranslation } from '@/hooks/use-translation';

export default function VerifyEmail({ status }: { status?: string }) {
    const { t } = useTranslation();
    return (
        <>
            <Head title={t('Email verification')} />

            {status === 'verification-link-sent' && (
                <AuthStatus>
                    {t(
                        'A new verification link has been sent to the email address you provided during registration.',
                    )}
                </AuthStatus>
            )}

            <Form {...send.form()} className="space-y-6">
                {({ processing }) => (
                    <>
                        <Button disabled={processing} className={authButton}>
                            {processing && <Spinner />}
                            {t('Resend verification email')}
                        </Button>

                        <TextLink
                            href={logout()}
                            className="mx-auto block w-fit text-[15px]"
                        >
                            {t('Log out')}
                        </TextLink>
                    </>
                )}
            </Form>
        </>
    );
}

VerifyEmail.layout = {
    title: 'Email verification',
    description:
        'Please verify your email address by clicking on the link we just emailed to you.',
};
