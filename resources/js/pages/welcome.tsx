import { Form, Head, Link, usePage } from '@inertiajs/react';
import { Play } from 'lucide-react';
import { useState } from 'react';
import type { ReactNode } from 'react';
import DataFlowDiagram from '@/components/data-flow-diagram';
import InputError from '@/components/input-error';
import {
    CodePanel,
    GITHUB_URL,
    Mark,
    publicButton,
    publicWrap,
} from '@/components/public-site';
import { TurnstileField, useTurnstile } from '@/hooks/use-turnstile';
import { useTranslation } from '@/hooks/use-translation';
import { cn } from '@/lib/utils';
import { dashboard, demo } from '@/routes';
import { store as feedbackStore } from '@/routes/feedback';

type Props = {
    canRegister: boolean;
    faq: [string, string][];
};

const band = 'py-[clamp(64px,8vw,120px)]';
const heading = 'text-[clamp(34px,4.4vw,60px)]';
const lead = 'max-w-[62ch] text-[19px] text-pretty text-[var(--l-body)]';
const text = 'max-w-[62ch] text-pretty text-[var(--l-body)]';

const tones = {
    ok: 'bg-[var(--l-ok)]',
    warn: 'bg-[var(--l-warn)]',
    bad: 'bg-[var(--l-bad)]',
} as const;

type Tone = keyof typeof tones;

function Dot({ tone }: { tone: Tone }) {
    return (
        <span
            aria-hidden="true"
            className={cn('size-2.5 shrink-0 rounded-full', tones[tone])}
        />
    );
}

function SampleServer({
    name,
    tone,
    meters = [],
    children,
}: {
    name: string;
    tone: Tone;
    meters?: [string, number][];
    children?: ReactNode;
}) {
    return (
        <div
            className={cn(
                'flex min-w-0 flex-col gap-2.5 rounded-[10px] border p-[18px]',
                tone === 'ok' && 'border-[var(--l-strong)]',
                tone === 'warn' && 'border-[var(--l-warn)]',
                tone === 'bad' && 'border-[var(--l-bad)]',
            )}
        >
            <p className="flex items-center gap-2.5 font-semibold">
                <Dot tone={tone} />
                {name}
            </p>
            {meters.map(([label, value]) => (
                <div
                    key={label}
                    className="flex items-center gap-2.5 text-sm text-[var(--l-body)]"
                >
                    <span className="w-9">{label}</span>
                    <span className="h-1.5 flex-1 rounded-[3px] bg-[var(--l-border)]">
                        <span
                            className={cn(
                                'block h-1.5 rounded-[3px]',
                                value > 90
                                    ? 'bg-[var(--l-warn)]'
                                    : 'bg-[var(--l-accent)]',
                            )}
                            style={{ width: `${value}%` }}
                        />
                    </span>
                    <span className="w-10 text-right whitespace-nowrap text-[var(--l-ink)]">
                        {value} %
                    </span>
                </div>
            ))}
            {children}
        </div>
    );
}

/** A still picture of the dashboard, drawn with the same sample servers as the diagram above it. */
function SampleDashboard() {
    const { t } = useTranslation();
    const meters = (
        cpu: number,
        ram: number,
        disk: number,
    ): [string, number][] => [
        ['CPU', cpu],
        ['RAM', ram],
        [t('Disk'), disk],
    ];
    const totals: [string, number, Tone?][] = [
        [t('Servers'), 5],
        [t('Healthy'), 3, 'ok'],
        [t('Warnings'), 1, 'warn'],
        [t('Critical'), 1, 'bad'],
    ];

    return (
        <div
            role="img"
            aria-label={t('Sample dashboard with five servers')}
            className="flex overflow-hidden rounded-2xl border border-[var(--l-strong)] bg-[var(--l-card)]"
        >
            <div className="hidden w-[210px] shrink-0 flex-col gap-1 border-r border-[var(--l-border)] px-4 py-6 text-[15px] md:flex">
                {[
                    t('Dashboard'),
                    t('Servers'),
                    t('Metrics'),
                    t('Logs'),
                    t('SSH keys'),
                ].map((item, index) => (
                    <span
                        key={item}
                        className={cn(
                            'rounded-lg px-3 py-2',
                            index === 0
                                ? 'bg-[var(--l-border)] font-semibold'
                                : 'text-[var(--l-body)]',
                        )}
                    >
                        {item}
                    </span>
                ))}
            </div>
            <div className="flex min-w-0 flex-1 flex-col gap-7 p-[clamp(18px,3vw,36px)]">
                <div className="grid grid-cols-2 gap-5 sm:grid-cols-4">
                    {totals.map(([label, value, tone]) => (
                        <div key={label}>
                            <p className="text-[15px] text-[var(--l-body)]">
                                {label}
                            </p>
                            <p className="font-brand mt-0.5 flex items-center gap-2.5 text-[34px]">
                                {value}
                                {tone && <Dot tone={tone} />}
                            </p>
                        </div>
                    ))}
                </div>
                <div className="grid gap-3.5 sm:grid-cols-2 xl:grid-cols-3">
                    <SampleServer
                        name="web-1"
                        tone="ok"
                        meters={meters(34, 52, 46)}
                    />
                    <SampleServer
                        name="db-1"
                        tone="ok"
                        meters={meters(61, 78, 63)}
                    />
                    <SampleServer
                        name="backup-1"
                        tone="warn"
                        meters={meters(12, 41, 91)}
                    />
                    <SampleServer
                        name="mail-1"
                        tone="ok"
                        meters={meters(18, 36, 29)}
                    />
                    <SampleServer name="ci-1" tone="bad">
                        <p className="text-[15px] leading-normal">
                            {t('Offline. No data for 5 min.')}
                            <span className="block first-letter:uppercase">
                                {t('last report :time', { time: '18:37' })}
                            </span>
                        </p>
                    </SampleServer>
                </div>
            </div>
        </div>
    );
}

function Preview() {
    const { t } = useTranslation();
    const [watching, setWatching] = useState(false);

    return (
        <section
            id="preview"
            className={cn(
                publicWrap,
                'flex scroll-mt-6 flex-col gap-10 pt-[clamp(64px,8vw,120px)]',
            )}
        >
            <div className="flex flex-wrap items-end justify-between gap-x-[72px] gap-y-6">
                <div className="flex flex-col gap-4">
                    <h2 className={heading}>
                        {t('All your servers.')}
                        <br />
                        {t('One screen.')}
                    </h2>
                    <p className={lead}>
                        {t(
                            'In 5 seconds you know whether everything is fine, without logging in to individual servers.',
                        )}
                    </p>
                </div>
                <button
                    type="button"
                    onClick={() => setWatching((value) => !value)}
                    data-test="demo-video-play"
                    className={cn(
                        publicButton({ variant: 'outline' }),
                        'min-h-14 gap-3.5 text-[17px]',
                        !watching && 'pl-2.5',
                    )}
                >
                    {!watching && (
                        <span className="flex size-10 items-center justify-center rounded-lg bg-[var(--l-accent)] text-[var(--l-on-accent)]">
                            <Play
                                className="size-[18px] fill-current"
                                aria-hidden="true"
                            />
                        </span>
                    )}
                    {watching ? t('Close the video') : t('Watch the demo')}
                </button>
            </div>
            {watching ? (
                <video
                    src="/assets/rackatlas_demo_video.webm"
                    aria-label={t('Video demo of RackAtlas')}
                    className="block aspect-video w-full rounded-2xl bg-black"
                    controls
                    autoPlay
                    playsInline
                />
            ) : (
                <SampleDashboard />
            )}
        </section>
    );
}

function Feature({
    title,
    description,
    children,
}: {
    title: string;
    description: string;
    children: ReactNode;
}) {
    return (
        <div className="grid items-center gap-x-20 gap-y-7 border-t border-[var(--l-strong)] py-[clamp(32px,4vw,56px)] lg:grid-cols-[1fr_1.4fr]">
            <div className="flex flex-col gap-3">
                <h3 className="font-brand text-[clamp(24px,2.6vw,34px)]">
                    {title}
                </h3>
                <p className={cn(text, 'text-lg')}>{description}</p>
            </div>
            <div className="min-w-0">{children}</div>
        </div>
    );
}

function DiskForecast() {
    const { t } = useTranslation();

    return (
        <svg
            viewBox="0 0 560 250"
            role="img"
            aria-label={t('Disk growth with a forecast')}
            className="block h-auto w-full"
        >
            <path d="M0 90H560M0 150H560M0 210H560" stroke="var(--l-border)" />
            <line
                x1="0"
                y1="34"
                x2="560"
                y2="34"
                stroke="var(--l-bad)"
                strokeWidth="2"
                strokeDasharray="6 6"
            />
            <g fill="none" stroke="var(--l-accent)" strokeLinecap="round">
                <path
                    d="M0 196 C80 190 130 176 190 168 S290 148 340 134"
                    strokeWidth="4"
                />
                <path
                    d="M340 134 C420 110 470 84 536 36"
                    strokeWidth="4"
                    strokeDasharray="3 10"
                />
            </g>
            <circle cx="340" cy="134" r="8" fill="var(--l-accent)" />
            <circle
                cx="538"
                cy="34"
                r="8"
                fill="var(--l-bg)"
                stroke="var(--l-bad)"
                strokeWidth="4"
            />
            <g fontSize="16" fill="var(--l-ink)">
                <text x="0" y="22">
                    100 %
                </text>
                <text x="340" y="170" textAnchor="middle">
                    {t('now')}
                </text>
                <text x="556" y="236" textAnchor="end">
                    {t('full in about :days days', { days: 27 })}
                </text>
            </g>
        </svg>
    );
}

function Features() {
    const { t } = useTranslation();

    return (
        <section id="features" className={cn(publicWrap, band, 'scroll-mt-6')}>
            <div className="flex flex-col gap-4 pb-14">
                <h2 className={cn(heading, 'max-w-[20ch]')}>
                    {t(
                        'Everything that matters for server health. Nothing else.',
                    )}
                </h2>
                <p className={lead}>
                    {t(
                        'RackAtlas answers one question first: is everything fine? The details are one click away.',
                    )}
                </p>
            </div>
            <Feature
                title={t('Know when a disk will fill up')}
                description={t(
                    'RackAtlas warns you before a disk runs out of space.',
                )}
            >
                <DiskForecast />
            </Feature>
            <Feature
                title={t('Push notifications on your phone')}
                description={t(
                    'The alert arrives as soon as something goes wrong.',
                )}
            >
                <div className="flex items-start gap-3.5 rounded-2xl bg-[var(--l-border)] px-[18px] py-4">
                    <Mark className="size-[38px] shrink-0" />
                    <div className="min-w-0">
                        <p className="text-base font-semibold">
                            {t(':server: high CPU usage', { server: 'web-1' })}
                        </p>
                        <p className="text-[15px] text-[var(--l-body)]">
                            {t('CPU usage is :value% (limit :limit%).', {
                                value: 98,
                                limit: 95,
                            })}
                        </p>
                    </div>
                </div>
            </Feature>
            <Feature
                title={t('Easy to install')}
                description={t(
                    'One command on a Linux or Windows server and the data starts flowing. Updates are just as simple.',
                )}
            >
                <div className="flex flex-col gap-2.5">
                    <CodePanel label="Linux">
                        sudo apt install rackatlas-agent
                    </CodePanel>
                    <CodePanel label="Windows">
                        irm https://…/agent/install.ps1 | iex
                    </CodePanel>
                </div>
            </Feature>
            <Feature
                title={t('A separate layout per device')}
                description={t('Each device shows what you need on it.')}
            >
                <div aria-hidden="true" className="flex items-end gap-[18px]">
                    <div className="grid max-w-[340px] flex-1 grid-cols-3 gap-2 rounded-[10px] border-2 border-[var(--l-ink)] p-3 *:h-[34px] *:rounded">
                        <span className="bg-[var(--l-ok)]" />
                        <span className="bg-[var(--l-ok)]" />
                        <span className="bg-[var(--l-warn)]" />
                        <span className="col-span-3 h-[82px]! bg-[var(--l-strong)]" />
                    </div>
                    <div className="flex w-[74px] flex-col gap-[7px] rounded-xl border-2 border-[var(--l-ink)] p-[9px] *:h-[26px] *:rounded">
                        <span className="h-[34px]! bg-[var(--l-warn)]" />
                        <span className="bg-[var(--l-strong)]" />
                        <span className="bg-[var(--l-strong)]" />
                    </div>
                </div>
            </Feature>
            <Feature
                title={t('Only what needs attention')}
                description={t(
                    'Problems you have dealt with disappear on their own.',
                )}
            >
                <ul className="text-[15px]">
                    {(
                        [
                            ['bad', 'kernel', 'Out of memory'],
                            ['ok', 'nginx.service', t('resolved')],
                        ] as [Tone, string, string][]
                    ).map(([tone, source, state]) => (
                        <li
                            key={source}
                            className="flex items-center gap-3 border-t border-[var(--l-border)] py-3"
                        >
                            <Dot tone={tone} />
                            <span className="font-mono">{source}</span>
                            <span className="ml-auto text-[var(--l-body)]">
                                {state}
                            </span>
                        </li>
                    ))}
                </ul>
            </Feature>
        </section>
    );
}

function News() {
    const { t } = useTranslation();
    const items: { title: string; description: string; isNew?: boolean }[] = [
        {
            title: t('Windows servers'),
            description: t(
                'Windows 10/11 and Windows Server too: CPU, memory, disks, services and Event Log errors. One PowerShell command, and the agent updates itself.',
            ),
            isNew: true,
        },
        {
            title: t('MySQL and Redis'),
            description: t(
                'Connections, queries, memory and replication. Stop a runaway MySQL query straight from the browser.',
            ),
            isNew: true,
        },
        {
            title: t('AI analysis of logs'),
            description: t(
                'Not sure what a log entry means? Get a plain explanation and a suggested fix in one click.',
            ),
            isNew: true,
        },
        {
            title: t('Services and their journal'),
            description: t(
                'See which services run on each server and read their journal without logging in over SSH.',
            ),
            isNew: true,
        },
        {
            title: t('Server documentation'),
            description: t(
                'Keep notes, access details and runbooks next to the server, and see which servers still have none.',
            ),
            isNew: true,
        },
        {
            title: t('Backups'),
            description: t(
                'See whether your backups ran on time. A script reports to a URL and you get a notification when one is missing.',
            ),
        },
        {
            title: t('Files on the server'),
            description: t(
                'Browse, edit, upload and download files on your server right in the browser.',
            ),
        },
        {
            title: t('Maps and teams'),
            description: t(
                'Place servers on a map and share them with your team, each with their own notifications.',
            ),
        },
        {
            title: t('Passkeys and two-factor'),
            description: t(
                'Sign in with a passkey or an authenticator app and keep your account safe.',
            ),
        },
    ];

    return (
        <section
            id="new"
            className="landing-invert bg-[var(--l-bg)] text-[var(--l-ink)]"
        >
            <div
                className={cn(
                    publicWrap,
                    band,
                    'grid gap-x-20 gap-y-10 lg:grid-cols-[1fr_2.2fr]',
                )}
            >
                <div className="flex flex-col gap-4">
                    <h2 className={heading}>{t('More than monitoring')}</h2>
                    <p className={cn(text, 'text-lg')}>
                        {t(
                            'RackAtlas keeps growing. These are the newest things you can use today.',
                        )}
                    </p>
                </div>
                <dl>
                    {items.map(({ title, description, isNew }) => (
                        <div
                            key={title}
                            className="grid gap-x-8 gap-y-1.5 border-t border-[var(--l-strong)] py-[22px] sm:grid-cols-[1fr_1.8fr]"
                        >
                            <dt className="text-xl leading-snug font-semibold">
                                {title}
                                {isNew && (
                                    <span className="mt-1 block text-[15px] text-[var(--l-accent)]">
                                        {t('New')}
                                    </span>
                                )}
                            </dt>
                            <dd className={text}>{description}</dd>
                        </div>
                    ))}
                </dl>
            </div>
        </section>
    );
}

function Steps() {
    const { t } = useTranslation();
    const steps = [
        {
            title: t('You add a server'),
            description: t('Pick a name and copy the command.'),
        },
        {
            title: t('Run it on the server'),
            description: t('Paste it into the terminal on your server.'),
        },
        {
            title: t('See the data'),
            description: t(
                'The server appears on the dashboard within a minute.',
            ),
        },
    ];

    return (
        <section
            id="how"
            className={cn(publicWrap, band, 'flex scroll-mt-6 flex-col gap-14')}
        >
            <h2 className={cn(heading, 'max-w-[20ch]')}>
                {t('From sign-up to the first data in minutes')}
            </h2>
            <ol className="grid gap-y-10 md:grid-cols-3">
                {steps.map(({ title, description }, index) => {
                    const last = index === steps.length - 1;

                    return (
                        <li key={title} className="flex flex-col gap-3.5">
                            <span
                                aria-hidden="true"
                                className="flex items-center"
                            >
                                <span
                                    className={cn(
                                        'flex size-11 shrink-0 items-center justify-center rounded-full border-[3px] border-[var(--l-accent)] text-lg font-semibold',
                                        last &&
                                            'bg-[var(--l-accent)] text-[var(--l-on-accent)]',
                                    )}
                                >
                                    {index + 1}
                                </span>
                                {!last && (
                                    <span className="flex-1 border-t-[3px] border-dotted border-[var(--l-accent)]" />
                                )}
                            </span>
                            <h3 className="text-[23px] leading-tight">
                                {title}
                            </h3>
                            <p className={cn(text, 'pr-8')}>{description}</p>
                        </li>
                    );
                })}
            </ol>
        </section>
    );
}

const field =
    'min-h-[50px] w-full rounded-[10px] border border-[var(--l-strong)] bg-[var(--l-card)] px-3.5 py-3 text-base text-[var(--l-ink)] outline-none transition-[border-color,box-shadow] placeholder:text-[var(--l-body)] focus:border-[var(--l-accent)] focus:ring-3 focus:ring-[var(--l-accent)]/30';

function FeedbackField({
    id,
    label,
    optional = false,
    error,
    children,
}: {
    id: string;
    label: string;
    optional?: boolean;
    error?: string;
    children: ReactNode;
}) {
    const { t } = useTranslation();

    return (
        <div className="flex min-w-0 flex-col gap-2">
            <label htmlFor={id} className="text-[15px] font-semibold">
                {label}
                {optional && (
                    <span className="font-normal text-[var(--l-body)]">
                        {' '}
                        ({t('optional')})
                    </span>
                )}
            </label>
            {children}
            <InputError message={error} />
        </div>
    );
}

function FeedbackForm() {
    const { t } = useTranslation();
    const turnstile = useTurnstile('feedback');

    return (
        <Form
            {...feedbackStore.form()}
            options={{ preserveScroll: true }}
            resetOnSuccess
            onFinish={turnstile.reset}
        >
            {({ processing, errors, wasSuccessful, recentlySuccessful }) =>
                wasSuccessful && recentlySuccessful ? (
                    <div
                        className="flex min-h-[320px] flex-col justify-center gap-2 border-t border-[var(--l-strong)]"
                        role="status"
                    >
                        <p className="text-[23px] font-semibold">
                            {t('Thank you for your opinion!')}
                        </p>
                        <p className={text}>
                            {t('Every message is read by a real person.')}
                        </p>
                    </div>
                ) : (
                    <div className="flex flex-col gap-5">
                        <div className="grid gap-5 sm:grid-cols-2">
                            <FeedbackField
                                id="feedback-name"
                                label={t('Name')}
                                optional
                                error={errors.name}
                            >
                                <input
                                    id="feedback-name"
                                    name="name"
                                    maxLength={80}
                                    autoComplete="name"
                                    className={field}
                                />
                            </FeedbackField>
                            <FeedbackField
                                id="feedback-email"
                                label={t('Email')}
                                optional
                                error={errors.email}
                            >
                                <input
                                    id="feedback-email"
                                    name="email"
                                    type="email"
                                    autoComplete="email"
                                    className={field}
                                />
                            </FeedbackField>
                        </div>
                        <FeedbackField
                            id="feedback-message"
                            label={t('Your opinion')}
                            error={errors.message}
                        >
                            <textarea
                                id="feedback-message"
                                name="message"
                                rows={5}
                                required
                                minLength={10}
                                maxLength={2000}
                                placeholder={t(
                                    'What do you like, what is missing or what annoys you?',
                                )}
                                className={cn(field, 'resize-y')}
                            />
                        </FeedbackField>
                        <div
                            className="absolute -left-[9999px] h-0 w-0 overflow-hidden"
                            aria-hidden="true"
                        >
                            <input
                                name="website"
                                tabIndex={-1}
                                autoComplete="off"
                            />
                        </div>
                        <TurnstileField
                            turnstile={turnstile}
                            error={errors.turnstile_token}
                        />
                        <button
                            type="submit"
                            disabled={processing || !turnstile.ready}
                            className={publicButton()}
                        >
                            {t('Send opinion')}
                        </button>
                    </div>
                )
            }
        </Form>
    );
}

export default function Welcome({ canRegister, faq }: Props) {
    const { t } = useTranslation();
    const { auth } = usePage<{ auth: { user: unknown } }>().props;
    const signedIn = Boolean(auth.user);

    return (
        <>
            <Head title={t('Server monitoring without open ports')} />

            <main>
                <section
                    id="top"
                    className={cn(
                        publicWrap,
                        'flex flex-col gap-10 pt-[clamp(40px,5vw,72px)] pb-10',
                    )}
                >
                    <div className="grid items-end gap-x-[72px] gap-y-7 lg:grid-cols-[1.7fr_1fr]">
                        <h1 className="text-[clamp(42px,4.9vw,70px)]">
                            {t('Server monitoring without open ports')}
                        </h1>
                        <div className="flex flex-col gap-6">
                            <p className={lead}>
                                {t(
                                    'You hear about a problem before your customers do. One calm overview of all your servers, and an alert the moment something goes wrong.',
                                )}
                            </p>
                            <div className="flex flex-wrap gap-3">
                                {signedIn ? (
                                    <Link
                                        href={dashboard()}
                                        className={publicButton()}
                                    >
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
                                        <a
                                            href={demo.url()}
                                            data-test="demo-link-hero"
                                            className={publicButton({
                                                variant: canRegister
                                                    ? 'outline'
                                                    : 'primary',
                                            })}
                                        >
                                            {t('Try the demo')}
                                        </a>
                                    </>
                                )}
                            </div>
                        </div>
                    </div>
                    <DataFlowDiagram />
                </section>

                <div className="border-y border-[var(--l-border)]">
                    <div
                        className={cn(
                            publicWrap,
                            'flex flex-wrap items-center justify-between gap-x-10 gap-y-3.5 py-[22px]',
                        )}
                    >
                        <p className="text-[var(--l-body)]">
                            {t(
                                'Debian, Ubuntu, Windows and Windows Server. The agent runs without root rights.',
                            )}
                        </p>
                        <code className="font-mono text-[15px] whitespace-nowrap text-[var(--l-accent)]">
                            sudo apt install rackatlas-agent
                        </code>
                    </div>
                </div>

                <Preview />
                <Features />
                <News />
                <Steps />

                <section id="faq" className="border-t border-[var(--l-border)]">
                    <div
                        className={cn(publicWrap, band, 'flex flex-col gap-10')}
                    >
                        <h2 className={heading}>
                            {t('Frequently asked questions')}
                        </h2>
                        <dl>
                            {faq.map(([question, answer]) => (
                                <div
                                    key={question}
                                    className="grid gap-x-20 gap-y-2 border-t border-[var(--l-strong)] py-[26px] lg:grid-cols-[1fr_1.6fr]"
                                >
                                    <dt className="text-[21px] leading-snug font-semibold">
                                        {question}
                                    </dt>
                                    <dd className={cn(text, 'text-lg')}>
                                        {answer}
                                    </dd>
                                </div>
                            ))}
                        </dl>
                    </div>
                </section>

                <section
                    id="open-source"
                    className="border-y border-[var(--l-border)] bg-[var(--l-card)]"
                >
                    <div
                        className={cn(
                            publicWrap,
                            band,
                            'grid gap-x-20 gap-y-10 lg:grid-cols-[1.2fr_1fr]',
                        )}
                    >
                        <div className="flex flex-col items-start gap-[22px]">
                            <h2 className={heading}>
                                {t('Open source and self-hosted')}
                            </h2>
                            <p className={cn(text, 'text-lg')}>
                                {t(
                                    'The code is public on GitHub. Run it on your own server.',
                                )}
                            </p>
                            <div className="flex flex-wrap gap-3">
                                <a
                                    href={GITHUB_URL}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={publicButton({
                                        variant: 'solid',
                                    })}
                                >
                                    {t('View on GitHub')}
                                </a>
                                <a
                                    href={`${GITHUB_URL}/issues`}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className={publicButton({
                                        variant: 'outline',
                                    })}
                                >
                                    {t('Report an issue')}
                                </a>
                            </div>
                        </div>
                        <ul className="text-lg">
                            {[
                                t('Free to use and to modify'),
                                t('Your data stays on your own infrastructure'),
                                t('Web app and Android app, both open'),
                                t('Licensed under AGPL-3.0'),
                            ].map((item) => (
                                <li
                                    key={item}
                                    className="border-b border-[var(--l-strong)] py-[17px]"
                                >
                                    {item}
                                </li>
                            ))}
                        </ul>
                    </div>
                </section>

                <section
                    id="feedback"
                    className={cn(
                        publicWrap,
                        band,
                        'grid gap-x-20 gap-y-10 lg:grid-cols-[1fr_1.3fr]',
                    )}
                >
                    <div className="flex flex-col gap-[18px]">
                        <h2 className={heading}>
                            {t('Tell us what you think')}
                        </h2>
                        <p className={cn(text, 'text-lg')}>
                            {t(
                                'RackAtlas grows with your ideas. Share what works, what is missing or what you would change.',
                            )}
                        </p>
                    </div>
                    <FeedbackForm />
                </section>

                <section
                    id="start"
                    className="bg-[var(--l-accent)] text-[var(--l-on-accent)]"
                >
                    <div
                        className={cn(
                            publicWrap,
                            'flex flex-wrap items-center justify-between gap-x-12 gap-y-7 py-[clamp(48px,6vw,88px)]',
                        )}
                    >
                        <div className="flex flex-col gap-3">
                            <h2 className="text-[clamp(36px,5vw,70px)]">
                                {t('Start with one server')}
                            </h2>
                            {canRegister && (
                                <p className="text-[19px]">
                                    {t(
                                        'Registration is open and setup takes a few minutes.',
                                    )}
                                </p>
                            )}
                        </div>
                        <div className="flex flex-wrap gap-3">
                            {signedIn ? (
                                <Link
                                    href={dashboard()}
                                    className={publicButton({
                                        variant: 'onAccent',
                                    })}
                                >
                                    {t('Dashboard')}
                                </Link>
                            ) : (
                                <>
                                    {canRegister && (
                                        <Link
                                            href="/register"
                                            className={publicButton({
                                                variant: 'onAccent',
                                            })}
                                        >
                                            {t('Create account')}
                                        </Link>
                                    )}
                                    <a
                                        href={demo.url()}
                                        data-test="demo-link-footer"
                                        className={publicButton({
                                            variant: canRegister
                                                ? 'onAccentOutline'
                                                : 'onAccent',
                                        })}
                                    >
                                        {t('Try the demo')}
                                    </a>
                                </>
                            )}
                        </div>
                    </div>
                </section>
            </main>
        </>
    );
}
