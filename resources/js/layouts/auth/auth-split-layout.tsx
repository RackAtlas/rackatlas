import { Link, router, usePage } from '@inertiajs/react';
import LanguageController from '@/actions/App/Http/Controllers/Settings/LanguageController';
import AuthShowcase from '@/components/auth-showcase';
import { Brand } from '@/components/public-site';
import { preferencesAllowed } from '@/hooks/use-privacy-choices';
import { useTranslation } from '@/hooks/use-translation';
import { cn } from '@/lib/utils';
import { localized as privacyLocalized } from '@/routes/privacy';
import type { AuthLayoutProps } from '@/types';

function LanguageLinks() {
    const { t, locale } = useTranslation();
    const { locales } = usePage<{ locales: Record<string, string> }>().props;

    return (
        <div
            className="-mr-2 flex items-center gap-1 text-sm"
            role="group"
            aria-label={t('Language')}
        >
            {Object.entries(locales).map(([code, name]) => (
                <button
                    key={code}
                    type="button"
                    lang={code}
                    aria-label={name}
                    aria-pressed={code === locale}
                    onClick={() =>
                        router.put(
                            LanguageController.update.url(),
                            {
                                locale: code,
                                remember: preferencesAllowed(),
                                silent: true,
                            },
                            { preserveScroll: true },
                        )
                    }
                    className={cn(
                        'min-h-11 cursor-pointer px-2 underline-offset-[5px] hover:underline',
                        code === locale
                            ? 'underline'
                            : 'text-[var(--l-body)] hover:text-[var(--l-ink)]',
                    )}
                >
                    <span className="hidden sm:inline">{name}</span>
                    <span className="uppercase sm:hidden">{code}</span>
                </button>
            ))}
        </div>
    );
}

/** Sign-in pages: the form in the middle of its half, a live look into the app beside it. */
export default function AuthSplitLayout({
    children,
    title,
    description,
}: AuthLayoutProps) {
    const { t, locale } = useTranslation();

    return (
        <div className="landing grid min-h-dvh bg-[var(--l-bg)] text-[var(--l-ink)] lg:grid-cols-2">
            <div className="flex min-w-0 flex-col gap-10 px-5 pt-5 pb-4 sm:px-8 native:pt-[calc(env(safe-area-inset-top)+1rem)] native:pb-[calc(env(safe-area-inset-bottom)+0.5rem)]">
                <Brand className="self-start native:pointer-events-none" />
                <main className="flex flex-1 items-center justify-center">
                    <div className="flex w-full max-w-[420px] flex-col gap-7">
                        <div className="flex flex-col gap-3">
                            <h1 className="text-[clamp(34px,3.4vw,46px)]">
                                {t(title)}
                            </h1>
                            {description && (
                                <p className="text-[17px] text-pretty text-[var(--l-body)]">
                                    {t(description)}
                                </p>
                            )}
                        </div>
                        {children}
                    </div>
                </main>
                <footer className="flex flex-wrap items-center justify-between gap-x-4 text-sm">
                    <Link
                        href={privacyLocalized(locale)}
                        className="inline-flex min-h-11 items-center text-[var(--l-body)] underline-offset-[5px] hover:text-[var(--l-ink)] hover:underline native:invisible"
                    >
                        {t('Privacy and cookies')}
                    </Link>
                    <LanguageLinks />
                </footer>
            </div>

            <div className="sticky top-0 hidden h-dvh p-3 pl-0 lg:block">
                <AuthShowcase />
            </div>
        </div>
    );
}
