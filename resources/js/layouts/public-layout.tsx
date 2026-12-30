import type { ReactNode } from 'react';
import { useEffect } from 'react';
import CookieConsent from '@/components/privacy-choices';
import { PublicFooter, PublicHeader } from '@/components/public-site';
import { useDocumentLocale } from '@/hooks/use-translation';

/**
 * Pages for visitors that are not signed in: no sidebar, only the header and the footer of the site.
 */
export default function PublicLayout({ children }: { children: ReactNode }) {
    useDocumentLocale();

    useEffect(() => {
        document.documentElement.classList.add('smooth-anchors');

        return () =>
            document.documentElement.classList.remove('smooth-anchors');
    }, []);

    return (
        <>
            <div className="landing min-h-dvh overflow-x-clip bg-[var(--l-bg)] text-[17px] leading-[1.6] text-[var(--l-ink)]">
                <PublicHeader />
                {children}
                <PublicFooter />
            </div>
            <CookieConsent />
        </>
    );
}
