import { Link, router } from '@inertiajs/react';
import { Cookie } from 'lucide-react';
import { useEffect, useState } from 'react';
import LanguageController from '@/actions/App/Http/Controllers/Settings/LanguageController';
import { publicButton } from '@/components/public-site';
import {
    COOKIE_SETTINGS_EVENT,
    useCookieConsent,
} from '@/hooks/use-privacy-choices';
import { useTranslation } from '@/hooks/use-translation';
import { cn } from '@/lib/utils';
import { localized as privacyLocalized } from '@/routes/privacy';

function Toggle({
    checked,
    disabled,
    label,
    onChange,
}: {
    checked: boolean;
    disabled?: boolean;
    label: string;
    onChange?: (value: boolean) => void;
}) {
    return (
        <button
            type="button"
            role="switch"
            aria-checked={checked}
            aria-label={label}
            disabled={disabled}
            onClick={() => onChange?.(!checked)}
            className={cn(
                'relative my-1.5 h-[30px] w-[52px] shrink-0 cursor-pointer rounded-full transition-colors focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[var(--l-ok)] disabled:cursor-not-allowed',
                checked ? 'bg-[var(--l-accent)]' : 'bg-[#6f7873]',
            )}
        >
            <span
                className={cn(
                    'absolute top-1 left-1 size-[22px] rounded-full bg-white transition-transform',
                    checked && 'translate-x-[22px]',
                )}
            />
        </button>
    );
}

/**
 * GDPR / ePrivacy cookie notice for the public pages. Necessary cookies are always on, everything else
 * is off until the visitor opts in, and "Necessary only" is as easy to pick as "Accept all".
 */
export default function CookieConsent() {
    const { t, locale } = useTranslation();
    const { consent, save } = useCookieConsent();
    const [mounted, setMounted] = useState(false);
    const [reopened, setReopened] = useState(false);
    const [customizing, setCustomizing] = useState(false);
    const [preferences, setPreferences] = useState(false);

    useEffect(() => setMounted(true), []);

    useEffect(() => {
        const open = () => {
            setPreferences(consent?.preferences ?? false);
            setCustomizing(true);
            setReopened(true);
        };

        window.addEventListener(COOKIE_SETTINGS_EVENT, open);

        return () => window.removeEventListener(COOKIE_SETTINGS_EVENT, open);
    }, [consent]);

    if (!mounted) {
        return null;
    }

    if (consent !== null && !reopened) {
        return (
            <button
                type="button"
                onClick={() => {
                    setPreferences(consent.preferences);
                    setCustomizing(true);
                    setReopened(true);
                }}
                aria-label={t('Cookie settings')}
                title={t('Cookie settings')}
                className="landing fixed right-4 bottom-4 z-40 flex size-12 cursor-pointer items-center justify-center rounded-[10px] border border-[var(--l-strong)] bg-[var(--l-card)] text-[var(--l-ink)] transition-colors hover:border-[var(--l-ink)]"
            >
                <Cookie className="size-5" aria-hidden="true" />
            </button>
        );
    }

    const decide = (value: boolean) => {
        const withdrawn = consent?.preferences === true && !value;

        save({ preferences: value });
        setReopened(false);
        setCustomizing(false);

        if (withdrawn) {
            // Turns the stored language cookie into a browser-session cookie.
            router.put(
                LanguageController.update.url(),
                { locale, remember: false, silent: true },
                { preserveScroll: true, preserveState: true },
            );
        }
    };

    return (
        <div
            role="dialog"
            aria-labelledby="privacy-choices-title"
            aria-describedby="privacy-choices-text"
            className="landing fixed inset-x-4 bottom-4 z-50 flex max-h-[calc(100dvh-2rem)] flex-col gap-4 overflow-y-auto rounded-2xl border border-[var(--l-strong)] bg-[var(--l-card)] p-5 text-[var(--l-ink)] sm:right-[clamp(16px,3vw,40px)] sm:bottom-[clamp(16px,3vw,40px)] sm:left-auto sm:w-[520px] sm:p-[26px]"
        >
            <h2 id="privacy-choices-title" className="text-[26px]">
                {t('Cookies')}
            </h2>
            <p
                id="privacy-choices-text"
                className="text-base leading-[1.6] text-[var(--l-body)]"
            >
                {t(
                    'We use the cookies the site needs to work. With your consent we also remember your preferences, such as language. We use no advertising or tracking cookies.',
                )}{' '}
                <Link
                    href={privacyLocalized(locale)}
                    className="text-[var(--l-ink)] underline underline-offset-4"
                >
                    {t('Privacy and cookies')}
                </Link>
            </p>

            {customizing && (
                <ul className="divide-y divide-[var(--l-strong)] border-t border-[var(--l-strong)]">
                    <li className="flex items-center gap-5 py-3.5">
                        <div className="min-w-0 flex-1">
                            <p className="font-semibold">{t('Necessary')}</p>
                            <p className="text-[15px] leading-normal text-[var(--l-body)]">
                                {t(
                                    'Session, form protection and sign-in security. The site cannot work without them.',
                                )}
                            </p>
                        </div>
                        <Toggle checked disabled label={t('Necessary')} />
                    </li>
                    <li className="flex items-center gap-5 py-3.5">
                        <div className="min-w-0 flex-1">
                            <p className="font-semibold">{t('Preferences')}</p>
                            <p className="text-[15px] leading-normal text-[var(--l-body)]">
                                {t(
                                    'Remembers your chosen language between visits.',
                                )}
                            </p>
                        </div>
                        <Toggle
                            checked={preferences}
                            label={t('Preferences')}
                            onChange={setPreferences}
                        />
                    </li>
                </ul>
            )}

            <div className="flex flex-wrap gap-2.5">
                {customizing ? (
                    <>
                        <button
                            type="button"
                            onClick={() => decide(preferences)}
                            className={cn(
                                publicButton({ variant: 'solid' }),
                                'flex-auto',
                            )}
                        >
                            {t('Save choice')}
                        </button>
                        {reopened && (
                            <button
                                type="button"
                                onClick={() => {
                                    setReopened(false);
                                    setCustomizing(false);
                                }}
                                className={cn(
                                    publicButton({ variant: 'outline' }),
                                    'flex-auto',
                                )}
                            >
                                {t('Cancel')}
                            </button>
                        )}
                    </>
                ) : (
                    <>
                        <button
                            type="button"
                            onClick={() => decide(false)}
                            className={cn(
                                publicButton({ variant: 'solid' }),
                                'flex-auto',
                            )}
                        >
                            {t('Necessary only')}
                        </button>
                        <button
                            type="button"
                            onClick={() => decide(true)}
                            className={cn(
                                publicButton({ variant: 'solid' }),
                                'flex-auto',
                            )}
                        >
                            {t('Accept all')}
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                setPreferences(false);
                                setCustomizing(true);
                            }}
                            className={cn(
                                publicButton({ variant: 'outline' }),
                                'flex-auto',
                            )}
                        >
                            {t('Customize')}
                        </button>
                    </>
                )}
            </div>
        </div>
    );
}
