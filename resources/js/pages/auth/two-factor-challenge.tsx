import { Form, Head, setLayoutProps } from '@inertiajs/react';
import { useMemo, useState } from 'react';
import InputError from '@/components/input-error';
import { authButton, authNote } from '@/components/auth-field';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { OTP_MAX_LENGTH } from '@/hooks/use-two-factor-auth';
import { store } from '@/routes/two-factor/login';
import { TurnstileField, useTurnstile } from '@/hooks/use-turnstile';
import { cn } from '@/lib/utils';
import { useTranslation } from '@/hooks/use-translation';

/** The digits typed so far, one per box. The real field lies invisible on top, so pasting and autofill still work. */
function CodeBoxes({ code, invalid }: { code: string; invalid: boolean }) {
    return (
        <div aria-hidden="true" className="grid grid-cols-6 gap-2 sm:gap-2.5">
            {Array.from({ length: OTP_MAX_LENGTH }, (_, index) => (
                <span
                    key={index}
                    className={cn(
                        'flex h-16 items-center justify-center rounded-[14px] border bg-card text-[28px] font-semibold tabular-nums transition-shadow dark:bg-input/30',
                        invalid && 'border-destructive',
                        index === Math.min(code.length, OTP_MAX_LENGTH - 1) &&
                            'group-focus-within/code:border-ring group-focus-within/code:ring-[3px] group-focus-within/code:ring-ring/50',
                    )}
                >
                    {code[index]}
                </span>
            ))}
        </div>
    );
}

export default function TwoFactorChallenge() {
    const { t } = useTranslation();
    const turnstile = useTurnstile('two-factor-challenge');
    const [showRecoveryInput, setShowRecoveryInput] = useState<boolean>(false);
    const [code, setCode] = useState<string>('');

    const changeCode = (value: string, form: HTMLFormElement | null): void => {
        const digits = value.replace(/\D/g, '').slice(0, OTP_MAX_LENGTH);
        setCode(digits);

        if (digits.length === OTP_MAX_LENGTH && turnstile.ready) {
            requestAnimationFrame(() => form?.requestSubmit());
        }
    };

    const authConfigContent = useMemo<{
        title: string;
        description: string;
        toggleText: string;
    }>(() => {
        if (showRecoveryInput) {
            return {
                title: 'Recovery code',
                description:
                    'Please confirm access to your account by entering one of your emergency recovery codes.',
                toggleText: 'login using an authentication code',
            };
        }

        return {
            title: 'Authentication code',
            description:
                'Enter the authentication code provided by your authenticator application.',
            toggleText: 'login using a recovery code',
        };
    }, [showRecoveryInput]);

    setLayoutProps({
        title: authConfigContent.title,
        description: authConfigContent.description,
    });

    const toggleRecoveryMode = (clearErrors: () => void): void => {
        setShowRecoveryInput(!showRecoveryInput);
        clearErrors();
        setCode('');
    };

    return (
        <>
            <Head title={t('Two-factor authentication')} />

            <div className="space-y-6">
                <Form
                    {...store.form()}
                    className="space-y-5"
                    resetOnError
                    onFinish={turnstile.reset}
                    resetOnSuccess={!showRecoveryInput}
                >
                    {({ errors, processing, clearErrors }) => (
                        <>
                            {showRecoveryInput ? (
                                <div className="space-y-2">
                                    <Input
                                        name="recovery_code"
                                        type="text"
                                        autoComplete="off"
                                        autoCapitalize="none"
                                        autoCorrect="off"
                                        spellCheck={false}
                                        autoFocus
                                        className="h-[62px] rounded-[14px] px-[18px] font-mono text-base shadow-none md:text-base"
                                        placeholder={t('Enter recovery code')}
                                        required
                                    />
                                    <InputError
                                        message={errors.recovery_code}
                                    />
                                </div>
                            ) : (
                                <div className="space-y-2">
                                    <div className="group/code relative">
                                        <Input
                                            name="code"
                                            type="text"
                                            inputMode="numeric"
                                            pattern="[0-9]*"
                                            autoComplete="one-time-code"
                                            autoFocus
                                            required
                                            maxLength={OTP_MAX_LENGTH * 2}
                                            value={code}
                                            onChange={(event) =>
                                                changeCode(
                                                    event.target.value,
                                                    event.target.form,
                                                )
                                            }
                                            disabled={processing}
                                            aria-label={t(
                                                'Authentication code',
                                            )}
                                            aria-invalid={
                                                errors.code ? true : undefined
                                            }
                                            className="absolute inset-0 z-10 h-full border-0 bg-transparent text-transparent caret-transparent opacity-0"
                                        />
                                        <CodeBoxes
                                            code={code}
                                            invalid={Boolean(errors.code)}
                                        />
                                    </div>
                                    <InputError message={errors.code} />
                                </div>
                            )}

                            <TurnstileField
                                turnstile={turnstile}
                                error={errors.turnstile_token}
                            />

                            <Button
                                type="submit"
                                className={authButton}
                                disabled={processing || !turnstile.ready}
                            >
                                {t('Continue')}
                            </Button>

                            <div className={authNote}>
                                <span>{t('or you can')} </span>
                                <button
                                    type="button"
                                    className="cursor-pointer text-foreground underline decoration-neutral-300 underline-offset-4 transition-colors duration-300 ease-out hover:decoration-current! dark:decoration-neutral-500"
                                    onClick={() =>
                                        toggleRecoveryMode(clearErrors)
                                    }
                                >
                                    {t(authConfigContent.toggleText)}
                                </button>
                            </div>
                        </>
                    )}
                </Form>
            </div>
        </>
    );
}
