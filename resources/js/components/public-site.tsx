import { Link, usePage } from '@inertiajs/react';
import { cva } from 'class-variance-authority';
import { Check, ChevronDown, Globe } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { openCookieSettings } from '@/hooks/use-privacy-choices';
import { useTranslation } from '@/hooks/use-translation';
import { cn } from '@/lib/utils';
import { apiDocs, dashboard, login } from '@/routes';
import { localized as homeLocalized } from '@/routes/home';
import { localized as privacyLocalized } from '@/routes/privacy';

export const GITHUB_URL = 'https://github.com/RackAtlas/rackatlas';

/** The width and side padding shared by every band of the public pages. */
export const publicWrap = 'mx-auto w-full max-w-[1320px] px-5 sm:px-8 lg:px-14';

export const publicButton = cva(
    'inline-flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-[10px] border px-[22px] py-2.5 text-center text-base leading-tight font-semibold transition-colors focus-visible:outline-3 focus-visible:outline-offset-3 focus-visible:outline-[var(--l-ok)] disabled:cursor-not-allowed disabled:opacity-60',
    {
        variants: {
            variant: {
                primary:
                    'border-transparent bg-[var(--l-accent)] text-[var(--l-on-accent)] hover:bg-[color-mix(in_oklab,var(--l-accent)_88%,var(--l-ink))]',
                solid: 'border-transparent bg-[var(--l-ink)] text-[var(--l-bg)] hover:bg-[color-mix(in_oklab,var(--l-ink)_86%,var(--l-bg))]',
                outline:
                    'border-[var(--l-strong)] text-[var(--l-ink)] hover:border-[var(--l-ink)]',
                onAccent:
                    'border-transparent bg-[var(--l-on-accent)] text-[var(--l-accent)] hover:opacity-90',
                onAccentOutline:
                    'border-[var(--l-on-accent)] text-[var(--l-on-accent)] hover:bg-[var(--l-on-accent)]/10',
            },
        },
        defaultVariants: { variant: 'primary' },
    },
);

export function Mark({ className }: { className?: string }) {
    return (
        <svg viewBox="0 0 32 32" className={className} aria-hidden="true">
            <rect width="32" height="32" rx="7" fill="var(--l-accent)" />
            <g fill="var(--l-on-accent)">
                <rect x="6" y="7" width="20" height="4.5" rx="1.25" />
                <rect
                    x="6"
                    y="13.75"
                    width="20"
                    height="4.5"
                    rx="1.25"
                    opacity=".8"
                />
                <rect
                    x="6"
                    y="20.5"
                    width="20"
                    height="4.5"
                    rx="1.25"
                    opacity=".6"
                />
            </g>
        </svg>
    );
}

export function Brand({ className }: { className?: string }) {
    const { locale } = useTranslation();

    return (
        <Link
            href={homeLocalized(locale)}
            className={cn(
                'font-brand inline-flex min-h-11 items-center gap-[11px] text-xl tracking-[-0.01em]',
                className,
            )}
        >
            <Mark className="size-[30px] shrink-0" />
            RackAtlas
        </Link>
    );
}

type SiteLink = { label: string; href: string; kind: 'page' | 'external' };

function useSite() {
    const { t, locale } = useTranslation();
    const { component, props } = usePage<{
        canRegister?: boolean;
        auth: { user: unknown };
    }>();
    const home = homeLocalized.url(locale);

    return {
        t,
        locale,
        signedIn: Boolean(props.auth.user),
        canRegister: props.canRegister === true,
        /** An anchor of the home page, also from the other public pages. */
        anchor: (id: string) =>
            component === 'welcome' ? `#${id}` : `${home}#${id}`,
    };
}

function NavLink({
    link,
    className,
    onClick,
}: {
    link: SiteLink;
    className?: string;
    onClick?: () => void;
}) {
    if (link.kind === 'external') {
        return (
            <a
                href={link.href}
                target="_blank"
                rel="noopener noreferrer"
                className={className}
                onClick={onClick}
            >
                {link.label}
            </a>
        );
    }

    if (link.href.startsWith('#')) {
        return (
            <a href={link.href} className={className} onClick={onClick}>
                {link.label}
            </a>
        );
    }

    return (
        <Link href={link.href} className={className} onClick={onClick}>
            {link.label}
        </Link>
    );
}

/** Every language with the address of this page in it. */
function useLanguages() {
    const { locale } = useTranslation();
    const { component, props } = usePage<{ locales: Record<string, string> }>();
    // The API documentation has one URL for all languages, so its switch leads to the home page.
    const localizedPage =
        component === 'privacy' ? privacyLocalized : homeLocalized;

    return Object.entries(props.locales).map(([code, name]) => ({
        code,
        name,
        href: localizedPage(code),
        active: code === locale,
    }));
}

function LanguageMenu() {
    const { t, locale } = useTranslation();
    const languages = useLanguages();
    const current = languages.find(({ active }) => active)?.name ?? locale;

    return (
        <DropdownMenu modal={false}>
            <DropdownMenuTrigger
                aria-label={`${t('Language')}: ${current}`}
                data-test="language-menu"
                className="group inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-full px-3 text-[15px] font-medium transition-colors hover:bg-[var(--l-border)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--l-ok)] data-[state=open]:bg-[var(--l-border)]"
            >
                <Globe className="size-[18px]" aria-hidden="true" />
                <span className="uppercase">{locale}</span>
                <ChevronDown
                    className="size-4 text-[var(--l-body)] transition-transform group-data-[state=open]:rotate-180 motion-reduce:transition-none"
                    aria-hidden="true"
                />
            </DropdownMenuTrigger>
            {/* The menu is drawn outside the page, so it brings the colours of the public pages along. */}
            <DropdownMenuContent
                align="end"
                sideOffset={8}
                className="landing min-w-[200px] rounded-2xl border-[var(--l-border)] bg-[var(--l-card)] p-1.5 text-[var(--l-ink)] shadow-[0_16px_40px_rgb(0_0_0/0.18)]"
            >
                {languages.map(({ code, name, href, active }) => (
                    <DropdownMenuItem
                        key={code}
                        asChild
                        className={cn(
                            'min-h-11 cursor-pointer gap-3 rounded-[10px] px-3 text-[15px]',
                            active && 'font-semibold',
                        )}
                    >
                        <Link
                            href={href}
                            hrefLang={code}
                            lang={code}
                            aria-current={active ? 'true' : undefined}
                            preserveScroll
                        >
                            <span className="w-6 text-[13px] text-[var(--l-body)] uppercase">
                                {code}
                            </span>
                            {name}
                            {active && (
                                <Check
                                    className="ml-auto size-[18px] text-[var(--l-accent)]"
                                    aria-hidden="true"
                                />
                            )}
                        </Link>
                    </DropdownMenuItem>
                ))}
            </DropdownMenuContent>
        </DropdownMenu>
    );
}

export function PublicHeader() {
    const { t, signedIn, canRegister, anchor } = useSite();
    const [open, setOpen] = useState(false);

    const links: SiteLink[] = [
        { label: t('Features'), href: anchor('features'), kind: 'page' },
        { label: t("What's new"), href: anchor('new'), kind: 'page' },
        { label: t('How it works'), href: anchor('how'), kind: 'page' },
        { label: t('FAQ'), href: anchor('faq'), kind: 'page' },
        { label: t('API'), href: apiDocs.url(), kind: 'page' },
        { label: 'GitHub', href: GITHUB_URL, kind: 'external' },
    ];

    return (
        <header className="relative z-30 border-b border-[var(--l-border)] bg-[var(--l-bg)]">
            <div
                className={cn(
                    publicWrap,
                    'flex items-center justify-between gap-x-7 py-3.5',
                )}
            >
                <Brand />
                <nav
                    className="hidden gap-x-6 text-[15px] whitespace-nowrap xl:flex"
                    aria-label={t('Main navigation')}
                >
                    {links.map((link) => (
                        <NavLink
                            key={link.label}
                            link={link}
                            className="inline-flex min-h-11 items-center underline-offset-[6px] hover:underline"
                        />
                    ))}
                </nav>
                <div className="flex items-center gap-2 xl:gap-[18px]">
                    <LanguageMenu />
                    <div className="hidden items-center gap-[18px] whitespace-nowrap xl:flex">
                        {signedIn ? (
                            <Link
                                href={dashboard()}
                                className={cn(publicButton(), 'min-h-11 py-2')}
                            >
                                {t('Dashboard')}
                            </Link>
                        ) : (
                            <>
                                <Link
                                    href={login()}
                                    className="inline-flex min-h-11 items-center underline underline-offset-4"
                                >
                                    {t('Log in')}
                                </Link>
                                {canRegister && (
                                    <Link
                                        href="/register"
                                        className={cn(
                                            publicButton(),
                                            'min-h-11 py-2',
                                        )}
                                    >
                                        {t('Create account')}
                                    </Link>
                                )}
                            </>
                        )}
                    </div>
                    <button
                        type="button"
                        aria-expanded={open}
                        aria-controls="public-menu"
                        onClick={() => setOpen((value) => !value)}
                        className={cn(
                            publicButton({ variant: 'outline' }),
                            'min-h-11 px-4 py-2 xl:hidden',
                        )}
                    >
                        {t('Menu')}
                    </button>
                </div>
            </div>
            {open && (
                <nav
                    id="public-menu"
                    aria-label={t('Main navigation')}
                    className="absolute inset-x-0 top-full border-b border-[var(--l-strong)] bg-[var(--l-bg)] px-5 pt-4 pb-6 sm:px-8 xl:hidden"
                >
                    {links.map((link) => (
                        <NavLink
                            key={link.label}
                            link={link}
                            onClick={() => setOpen(false)}
                            className="flex min-h-12 items-center text-lg"
                        />
                    ))}
                    <div className="flex flex-wrap gap-3 pt-3.5">
                        {signedIn ? (
                            <Link href={dashboard()} className={publicButton()}>
                                {t('Dashboard')}
                            </Link>
                        ) : (
                            <>
                                {canRegister && (
                                    <Link
                                        href="/register"
                                        className={publicButton()}
                                    >
                                        {t('Create account')}
                                    </Link>
                                )}
                                <Link
                                    href={login()}
                                    className={publicButton({
                                        variant: 'outline',
                                    })}
                                >
                                    {t('Log in')}
                                </Link>
                            </>
                        )}
                    </div>
                </nav>
            )}
        </header>
    );
}

const footerLink =
    'inline-flex min-h-8 cursor-pointer items-center text-left underline-offset-4 hover:text-[var(--l-ink)] hover:underline';

function FooterGroup({
    title,
    children,
}: {
    title: string;
    children: ReactNode;
}) {
    return (
        <div className="flex flex-col items-start gap-1">
            <p className="mb-1.5 font-semibold text-[var(--l-ink)]">{title}</p>
            {children}
        </div>
    );
}

export function PublicFooter() {
    const { t, locale, signedIn, canRegister, anchor } = useSite();
    const languages = useLanguages();

    return (
        <footer className="border-t border-[var(--l-border)] text-[15px] text-[var(--l-body)]">
            <div className={cn(publicWrap, 'flex flex-col gap-12 pt-14 pb-8')}>
                <div className="grid gap-9 sm:grid-cols-2 lg:grid-cols-5">
                    <div className="flex flex-col items-start gap-2">
                        <Brand className="text-[var(--l-ink)]" />
                        <p>
                            {t('Server monitoring')} {t('without open ports.')}
                        </p>
                    </div>
                    <FooterGroup title={t('Product')}>
                        {[
                            [t('Features'), anchor('features')],
                            [t('How it works'), anchor('how')],
                            [t('Frequently asked questions'), anchor('faq')],
                            [t('API documentation'), apiDocs.url()],
                        ].map(([label, href]) => (
                            <NavLink
                                key={href}
                                link={{ label, href, kind: 'page' }}
                                className={footerLink}
                            />
                        ))}
                    </FooterGroup>
                    <FooterGroup title={t('Account')}>
                        {signedIn ? (
                            <Link href={dashboard()} className={footerLink}>
                                {t('Dashboard')}
                            </Link>
                        ) : (
                            <>
                                <Link href={login()} className={footerLink}>
                                    {t('Log in')}
                                </Link>
                                {canRegister && (
                                    <Link
                                        href="/register"
                                        className={footerLink}
                                    >
                                        {t('Create account')}
                                    </Link>
                                )}
                            </>
                        )}
                    </FooterGroup>
                    <FooterGroup title={t('Open source')}>
                        <NavLink
                            link={{
                                label: 'GitHub',
                                href: GITHUB_URL,
                                kind: 'external',
                            }}
                            className={footerLink}
                        />
                        <NavLink
                            link={{
                                label: t('Report an issue'),
                                href: `${GITHUB_URL}/issues`,
                                kind: 'external',
                            }}
                            className={footerLink}
                        />
                        <NavLink
                            link={{
                                label: t('Share your opinion'),
                                href: anchor('feedback'),
                                kind: 'page',
                            }}
                            className={footerLink}
                        />
                    </FooterGroup>
                    <FooterGroup title={t('Legal')}>
                        <Link
                            href={privacyLocalized(locale)}
                            className={footerLink}
                        >
                            {t('Privacy and cookies')}
                        </Link>
                        <button
                            type="button"
                            onClick={openCookieSettings}
                            className={footerLink}
                        >
                            {t('Cookie settings')}
                        </button>
                    </FooterGroup>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-4">
                    <span>© {new Date().getFullYear()} RackAtlas</span>
                    <nav
                        className="-mx-2 flex gap-1 text-sm"
                        aria-label={t('Language')}
                    >
                        {languages.map(({ code, name, href, active }) => (
                            <Link
                                key={code}
                                href={href}
                                hrefLang={code}
                                lang={code}
                                aria-current={active ? 'true' : undefined}
                                preserveScroll
                                className={cn(
                                    'inline-flex min-h-11 items-center px-2 underline-offset-[5px] hover:underline',
                                    active && 'underline',
                                )}
                            >
                                {name}
                            </Link>
                        ))}
                    </nav>
                </div>
            </div>
        </footer>
    );
}

/** The dark code panel. It looks the same in both looks of the site. */
export function CodePanel({
    label,
    action,
    children,
}: {
    label?: string;
    action?: ReactNode;
    children: ReactNode;
}) {
    return (
        <div className="min-w-0 overflow-hidden rounded-[10px] border border-[#232a27] bg-[#0b0f0e] text-[#d7e0db] scheme-dark">
            {(label !== undefined || action) && (
                <div className="flex min-h-11 items-center justify-between gap-3 border-b border-[#232a27] px-[18px] py-1.5 text-sm text-[#a7b1ac]">
                    <span>{label}</span>
                    {action}
                </div>
            )}
            <pre className="overflow-x-auto px-[18px] py-4 font-mono text-sm leading-[1.65]">
                <code>{children}</code>
            </pre>
        </div>
    );
}

export function PublicTable({
    head,
    rows,
}: {
    head: string[];
    rows: ReactNode[][];
}) {
    return (
        <div className="overflow-x-auto">
            <table className="w-full min-w-[560px] border-collapse text-left text-[15px] leading-normal">
                <thead>
                    <tr>
                        {head.map((cell) => (
                            <th
                                key={cell}
                                className="border-b-2 border-[var(--l-ink)] py-2.5 pr-4 font-semibold text-[var(--l-ink)]"
                            >
                                {cell}
                            </th>
                        ))}
                    </tr>
                </thead>
                <tbody>
                    {rows.map((row, index) => (
                        <tr key={index}>
                            {row.map((cell, cellIndex) => (
                                <td
                                    key={cellIndex}
                                    className={cn(
                                        'border-b border-[var(--l-border)] py-3 pr-4 align-top',
                                        cellIndex === 0
                                            ? 'font-mono text-sm text-[var(--l-ink)]'
                                            : 'text-[var(--l-body)]',
                                    )}
                                >
                                    {cell}
                                </td>
                            ))}
                        </tr>
                    ))}
                </tbody>
            </table>
        </div>
    );
}
