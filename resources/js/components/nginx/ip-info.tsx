import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogHeader,
    DialogTitle,
} from '@/components/ui/dialog';
import { useTranslation } from '@/hooks/use-translation';
import { cn } from '@/lib/utils';
import { ipInfo } from '@/routes';

const OPEN_EVENT = 'rackatlas:ip-info';

/** Ask ipinfo.io about an address and show the answer in the dialog. */
export function showIpInfo(ip: string): void {
    window.dispatchEvent(new CustomEvent(OPEN_EVENT, { detail: ip }));
}

/** An IP address that can be clicked to find out whose it is. */
export function IpAddress({
    ip,
    className,
}: {
    ip: string;
    className?: string;
}) {
    return (
        <button
            type="button"
            onClick={() => showIpInfo(ip)}
            className={cn(
                'cursor-pointer font-mono underline decoration-dotted underline-offset-2 hover:decoration-solid',
                className,
            )}
        >
            {ip}
        </button>
    );
}

const IP_PATTERN =
    /((?<![\w.])(?:\d{1,3}\.){3}\d{1,3}(?![\w]|\.\d)|(?<![\w:])(?:[0-9a-f]{1,4}:){2,7}(?::?[0-9a-f]{1,4}){1,6}(?![\w:]))/i;

/** A line of text, such as an nginx error, with the addresses in it made clickable. */
export function TextWithIps({ text }: { text: string }) {
    // The pattern is a capture group, so the addresses are the odd parts.
    return text
        .split(IP_PATTERN)
        .map((part, index) =>
            index % 2 === 1 ? <IpAddress key={index} ip={part} /> : part,
        );
}

type IpInfo = {
    ip: string;
    bogon: boolean;
    asn?: string;
    as_name?: string;
    as_domain?: string;
    country_code?: string;
    country?: string;
    continent?: string;
};

type Result = { ip: string; info?: IpInfo; error?: string };

/** Mounted once on the page; opens for whatever address was clicked. */
export function IpInfoDialog() {
    const { t, locale } = useTranslation();
    const [ip, setIp] = useState<string | null>(null);
    const [result, setResult] = useState<Result | null>(null);

    useEffect(() => {
        const onOpen = (event: Event) =>
            setIp((event as CustomEvent<string>).detail);

        window.addEventListener(OPEN_EVENT, onOpen);

        return () => window.removeEventListener(OPEN_EVENT, onOpen);
    }, []);

    useEffect(() => {
        if (ip === null) {
            setResult(null);

            return;
        }

        const controller = new AbortController();

        fetch(ipInfo.url({ query: { ip } }), {
            headers: { Accept: 'application/json' },
            signal: controller.signal,
        })
            .then(async (response) => {
                const body = await response.json();

                setResult(
                    response.ok
                        ? { ip, info: body as IpInfo }
                        : { ip, error: body.message },
                );
            })
            .catch(() => {
                if (!controller.signal.aborted) {
                    setResult({ ip, error: '' });
                }
            });

        return () => controller.abort();
    }, [ip]);

    // An answer for the previously clicked address is not shown under the new one.
    const current = result?.ip === ip ? result : null;
    const info = current?.info;
    const rows: [string, ReactNode][] = info
        ? [
              [
                  t('Country'),
                  info.country_code
                      ? `${new Intl.DisplayNames(locale, { type: 'region' }).of(info.country_code) ?? info.country} (${info.country_code})`
                      : info.country,
              ],
              [t('Continent'), info.continent && t(info.continent)],
              [t('Network operator'), info.as_name],
              [t('Autonomous system'), info.asn],
              [t('Operator domain'), info.as_domain],
          ]
        : [];

    return (
        <Dialog open={ip !== null} onOpenChange={(open) => !open && setIp(null)}>
            <DialogContent className="sm:max-w-md">
                <DialogHeader>
                    <DialogTitle className="font-mono break-all">
                        {ip}
                    </DialogTitle>
                    <DialogDescription>
                        {t('Information about the address')}
                    </DialogDescription>
                </DialogHeader>
                {current === null ? (
                    <p className="animate-pulse text-sm text-muted-foreground">
                        {t('Loading…')}
                    </p>
                ) : current.error !== undefined ? (
                    <p className="text-sm text-destructive">
                        {current.error || t('The lookup failed.')}
                    </p>
                ) : info?.bogon ? (
                    <p className="text-sm">
                        {t(
                            'An address of a private or reserved network, there is nothing to look up.',
                        )}
                    </p>
                ) : (
                    <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-2 text-sm">
                        {rows.map(([label, value]) => (
                            <div key={label} className="contents">
                                <dt className="text-muted-foreground">
                                    {label}
                                </dt>
                                <dd className="break-words">{value || '–'}</dd>
                            </div>
                        ))}
                    </dl>
                )}
                <a
                    href="https://ipinfo.io"
                    target="_blank"
                    rel="noreferrer"
                    className="text-xs text-muted-foreground underline"
                >
                    {t('IP address data is powered by IPinfo')}
                </a>
            </DialogContent>
        </Dialog>
    );
}
