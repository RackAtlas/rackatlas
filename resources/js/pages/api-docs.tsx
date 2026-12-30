import { Head, Link } from '@inertiajs/react';
import { Check, Copy, Plus } from 'lucide-react';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import {
    CodePanel,
    PublicTable,
    publicButton,
    publicWrap,
} from '@/components/public-site';
import { useClipboard } from '@/hooks/use-clipboard';
import { cn } from '@/lib/utils';
import { login } from '@/routes';

type Props = {
    baseUrl: string;
    scopes: string[];
    intervals: number[];
    maxRangeDays: number;
    maxPoints: number;
};

type Param = { name: string; type: string; description: string };

type Endpoint = {
    id: string;
    path: string;
    scope: string | null;
    title: string;
    description: string;
    params?: Param[];
    request: string;
    response: string;
};

const NAV: { title: string; items: { id: string; label: string }[] }[] = [
    {
        title: 'Getting started',
        items: [
            { id: 'introduction', label: 'Introduction' },
            { id: 'authentication', label: 'Authentication' },
            { id: 'scopes', label: 'Scopes' },
            { id: 'conventions', label: 'Conventions' },
            { id: 'errors', label: 'Errors' },
            { id: 'limits', label: 'Rate limits' },
        ],
    },
    {
        title: 'Endpoints',
        items: [
            { id: 'me', label: 'Who am I' },
            { id: 'servers', label: 'List servers' },
            { id: 'server', label: 'Get a server' },
            { id: 'metrics', label: 'Metrics history' },
            { id: 'disks', label: 'Disk history' },
            { id: 'applications', label: 'Applications' },
            { id: 'backups', label: 'Backups' },
            { id: 'alerts', label: 'Alerts' },
        ],
    },
    {
        title: 'Guides',
        items: [{ id: 'grafana', label: 'Grafana' }],
    },
];

const SCOPE_TEXTS: [string, string][] = [
    ['servers:read', 'List and read servers with their latest sample'],
    ['metrics:read', 'Metrics and disk history of a server'],
    ['applications:read', 'Systemd services of the servers'],
    ['backups:read', 'Backups and the result of their last run'],
    ['alerts:read', 'Open and resolved alerts'],
];

const ERROR_TEXTS: [string, string][] = [
    ['401', 'The key is missing, wrong, revoked or expired.'],
    ['403', 'The key lacks the scope of the endpoint.'],
    ['404', 'No such endpoint, or the server does not belong to your team.'],
    ['405', 'Only GET is supported.'],
    ['406', 'The client does not accept application/json.'],
    ['415', 'The request body is not application/json.'],
    ['422', 'A parameter is invalid.'],
    ['429', 'Too many requests, see Retry-After.'],
];

const GRAFANA_PANEL = `Type           JSON
Parser         Backend
Format         Time series
Rows / root    data
Columns        time (Timestamp)
               cpu_percent_avg (Number)
               memory_percent_avg (Number)`;

const textLink = 'text-[var(--l-ink)] underline underline-offset-4';

const ALL_IDS = NAV.flatMap((group) => group.items.map((item) => item.id));

function endpoints(baseUrl: string): Endpoint[] {
    const curl = (path: string) =>
        `curl ${baseUrl}${path} \\\n  -H "Authorization: Bearer $RACKATLAS_KEY"`;

    return [
        {
            id: 'me',
            path: '/me',
            scope: null,
            title: 'Who am I',
            description:
                'Returns the team the key belongs to and the scopes it has. Needs no scope, so it is the best first call and a good health check for a data source.',
            request: curl('/me'),
            response: `{
  "data": {
    "team": { "id": 3, "name": "Acme" },
    "key": {
      "name": "Grafana",
      "scopes": ["servers:read", "metrics:read"],
      "expires_at": null
    }
  }
}`,
        },
        {
            id: 'servers',
            path: '/servers',
            scope: 'servers:read',
            title: 'List servers',
            description:
                'All servers of the team with their latest sample. Servers that never reported have "current": null.',
            request: curl('/servers'),
            response: `{
  "data": [
    {
      "id": 12,
      "name": "web-1",
      "category": "Production",
      "provider": "Hetzner",
      "country": "DE",
      "host": "203.0.113.10",
      "status": "online",
      "agent_version": "1.6",
      "system_info": { "os": "Debian GNU/Linux 12", "kernel": "6.1.0" },
      "last_seen_at": "2026-11-05T13:41:02+00:00",
      "last_checked_at": "2026-11-05T13:41:02+00:00",
      "current": {
        "collected_at": "2026-11-05T13:41:02+00:00",
        "cpu_percent": 12.4,
        "cpu_cores": 4,
        "load_1": 0.42,
        "load_5": 0.38,
        "load_15": 0.31,
        "memory_total_bytes": 8321486848,
        "memory_used_bytes": 3120562176,
        "memory_percent": 37.5,
        "swap_total_bytes": 0,
        "swap_used_bytes": 0,
        "uptime_seconds": 864000,
        "net_rx_bps": 18200,
        "net_tx_bps": 40100,
        "disks": [
          {
            "mount": "/",
            "device": "/dev/vda1",
            "filesystem": "ext4",
            "total_bytes": 85899345920,
            "used_bytes": 31457280000,
            "used_percent": 36.6
          }
        ]
      }
    }
  ]
}`,
        },
        {
            id: 'server',
            path: '/servers/{id}',
            scope: 'servers:read',
            title: 'Get a server',
            description:
                'One server, in the same shape as an item of the list. A server of another team answers 404.',
            params: [
                {
                    name: 'id',
                    type: 'integer, path',
                    description: 'The id of the server.',
                },
            ],
            request: curl('/servers/12'),
            response: `{ "data": { "id": 12, "name": "web-1", "status": "online", "current": { "...": "..." } } }`,
        },
        {
            id: 'metrics',
            path: '/servers/{id}/metrics',
            scope: 'metrics:read',
            title: 'Metrics history',
            description:
                'CPU, memory, load and network of one server as one flat row per time bucket. Rows are averaged (and maximums kept) inside each bucket. Buckets without samples are left out.',
            params: [
                {
                    name: 'from',
                    type: 'datetime, optional',
                    description:
                        'Start of the range, ISO 8601. Default: a day before "to".',
                },
                {
                    name: 'to',
                    type: 'datetime, optional',
                    description: 'End of the range, ISO 8601. Default: now.',
                },
                {
                    name: 'interval',
                    type: 'integer, optional',
                    description:
                        'Bucket size in seconds. Default: the smallest allowed value that keeps the range readable.',
                },
            ],
            request: curl(
                '/servers/12/metrics?from=2026-11-04T00:00:00Z&interval=300',
            ),
            response: `{
  "data": [
    {
      "time": "2026-11-04T00:00:00+00:00",
      "samples": 5,
      "cpu_percent_avg": 11.8,
      "cpu_percent_max": 24.1,
      "memory_percent_avg": 37.2,
      "memory_percent_max": 37.6,
      "memory_used_bytes_avg": 3095000000,
      "swap_percent_avg": null,
      "load_1": 0.4,
      "load_5": 0.38,
      "load_15": 0.31,
      "net_rx_bps_avg": 17800,
      "net_rx_bps_max": 61000,
      "net_tx_bps_avg": 39500,
      "net_tx_bps_max": 120000
    }
  ],
  "meta": {
    "from": "2026-11-04T00:00:00+00:00",
    "to": "2026-11-05T13:45:00+00:00",
    "interval_seconds": 300
  }
}`,
        },
        {
            id: 'disks',
            path: '/servers/{id}/metrics/disks',
            scope: 'metrics:read',
            title: 'Disk history',
            description:
                'Disk usage of one server in long format: one row per mount point and time bucket. Partition or filter by "mount" in Grafana. Takes the same parameters as the metrics history.',
            request: curl('/servers/12/metrics/disks?interval=3600'),
            response: `{
  "data": [
    {
      "time": "2026-11-05T12:00:00+00:00",
      "mount": "/",
      "used_bytes": 31457280000,
      "total_bytes": 85899345920,
      "used_percent": 36.6
    }
  ],
  "meta": { "from": "...", "to": "...", "interval_seconds": 3600 }
}`,
        },
        {
            id: 'applications',
            path: '/applications',
            scope: 'applications:read',
            title: 'Applications',
            description:
                'The systemd services of the servers that run the agent, with their state as the agent last reported it.',
            params: [
                {
                    name: 'server_id',
                    type: 'integer, optional',
                    description: 'Only the services of this server.',
                },
                {
                    name: 'status',
                    type: 'string, optional',
                    description: 'One of failed, running, stopped or disabled.',
                },
            ],
            request: curl('/applications?status=failed'),
            response: `{
  "data": [
    {
      "id": 481,
      "server_id": 12,
      "server_name": "web-1",
      "unit": "php8.5-fpm.service",
      "description": "The PHP 8.5 FastCGI Process Manager",
      "status": "failed",
      "active_state": "failed",
      "sub_state": "failed",
      "unit_file_state": "enabled"
    }
  ]
}`,
        },
        {
            id: 'backups',
            path: '/backups',
            scope: 'backups:read',
            title: 'Backups',
            description:
                'The backups of the team and how their last run went. "overdue" is true when no run was reported within the expected interval. The secret webhook address of a backup is never part of the answer.',
            request: curl('/backups'),
            response: `{
  "data": [
    {
      "id": 5,
      "name": "Database dump",
      "server_id": 12,
      "server_name": "web-1",
      "is_active": true,
      "expected_interval_hours": 24,
      "last_run_at": "2026-11-05T03:00:11+00:00",
      "last_status": "success",
      "last_message": null,
      "last_size_bytes": 482934112,
      "overdue": false
    }
  ]
}`,
        },
        {
            id: 'alerts',
            path: '/alerts',
            scope: 'alerts:read',
            title: 'Alerts',
            description:
                'Problems RackAtlas detected on the servers of the team, newest first (at most 500).',
            params: [
                {
                    name: 'status',
                    type: 'string, optional',
                    description: 'open (default), resolved or all.',
                },
                {
                    name: 'server_id',
                    type: 'integer, optional',
                    description: 'Only the alerts of this server.',
                },
            ],
            request: curl('/alerts?status=open'),
            response: `{
  "data": [
    {
      "id": 77,
      "server_id": 12,
      "server_name": "web-1",
      "type": "resource",
      "key": "disk:/",
      "context": { "percent": 93.1 },
      "opened_at": "2026-11-05T11:20:00+00:00",
      "resolved_at": null,
      "open": true
    }
  ]
}`,
        },
    ];
}

function CopyButton({ code }: { code: string }) {
    const [copied, copy] = useClipboard();
    const done = copied === code;

    return (
        <button
            type="button"
            onClick={() => copy(code)}
            className="flex min-h-8 cursor-pointer items-center gap-1.5 rounded-md px-2 hover:bg-white/10 hover:text-white"
        >
            {done ? (
                <Check className="size-3.5" aria-hidden="true" />
            ) : (
                <Copy className="size-3.5" aria-hidden="true" />
            )}
            {done ? 'Copied' : 'Copy'}
        </button>
    );
}

function CodeBlock({ code, label }: { code: string; label: string }) {
    return (
        <CodePanel label={label} action={<CopyButton code={code} />}>
            {code}
        </CodePanel>
    );
}

/** Long sample answers stay folded, so the page reads as a list of endpoints. */
function ResponseBlock({ code, open }: { code: string; open: boolean }) {
    return (
        <details
            open={open}
            className="group min-w-0 overflow-hidden rounded-[10px] border border-[#232a27] bg-[#0b0f0e] text-[#d7e0db] scheme-dark"
        >
            <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between px-[18px] text-sm text-[#a7b1ac] hover:text-white [&::-webkit-details-marker]:hidden">
                Response 200
                <Plus
                    className="size-4 transition-transform group-open:rotate-45"
                    aria-hidden="true"
                />
            </summary>
            <pre className="max-h-[420px] overflow-auto border-t border-[#232a27] px-[18px] py-4 font-mono text-sm leading-[1.65]">
                <code>{code}</code>
            </pre>
        </details>
    );
}

function Section({
    id,
    title,
    first = false,
    aside,
    below,
    children,
}: {
    id: string;
    title: string;
    first?: boolean;
    /** Code or a short table shown next to the text. */
    aside?: ReactNode;
    /** A wide table under both columns. */
    below?: ReactNode;
    children: ReactNode;
}) {
    const Heading = first ? 'h1' : 'h2';

    return (
        <section
            id={id}
            className={cn(
                'grid scroll-mt-6 gap-x-12 gap-y-7',
                aside !== undefined && 'xl:grid-cols-[1fr_1.1fr]',
                first ? 'pb-14' : 'border-t border-[var(--l-strong)] py-12',
            )}
        >
            <div className="flex min-w-0 flex-col gap-4 text-[var(--l-body)] *:max-w-[62ch]">
                <Heading
                    className={cn(
                        'text-[var(--l-ink)]',
                        first ? 'text-[clamp(38px,4.6vw,64px)]' : 'text-[30px]',
                    )}
                >
                    {title}
                </Heading>
                {children}
            </div>
            {aside !== undefined && (
                <div className="flex min-w-0 flex-col gap-3.5">{aside}</div>
            )}
            {below !== undefined && (
                <div className="col-span-full min-w-0">{below}</div>
            )}
        </section>
    );
}

function Inline({ children }: { children: ReactNode }) {
    return (
        <code className="font-mono text-[0.9em] [overflow-wrap:anywhere] text-[var(--l-ink)]">
            {children}
        </code>
    );
}

function Strong({ children }: { children: ReactNode }) {
    return (
        <strong className="font-semibold text-[var(--l-ink)]">
            {children}
        </strong>
    );
}

function EndpointSection({
    endpoint,
    open,
}: {
    endpoint: Endpoint;
    open: boolean;
}) {
    return (
        <Section
            id={endpoint.id}
            title={endpoint.title}
            aside={
                <>
                    <CodeBlock code={endpoint.request} label="Request" />
                    <ResponseBlock code={endpoint.response} open={open} />
                </>
            }
            below={
                endpoint.params && (
                    <PublicTable
                        head={['Parameter', 'Type', 'Description']}
                        rows={endpoint.params.map((param) => [
                            param.name,
                            param.type,
                            param.description,
                        ])}
                    />
                )
            }
        >
            <p className="flex flex-wrap items-center gap-x-3.5 gap-y-2.5 font-mono text-[15px]">
                <span className="rounded-[5px] bg-[var(--l-accent)] px-[9px] py-1 leading-tight font-medium text-[var(--l-on-accent)]">
                    GET
                </span>
                <span className="[overflow-wrap:anywhere] text-[var(--l-ink)]">
                    /api/v1{endpoint.path}
                </span>
                <span>{endpoint.scope ?? 'any key'}</span>
            </p>
            <p>{endpoint.description}</p>
        </Section>
    );
}

function DocsNav({
    active,
    onSelect,
}: {
    active: string;
    onSelect?: () => void;
}) {
    return (
        <nav aria-label="API" className="flex flex-col gap-7 text-[15px]">
            {NAV.map((group) => (
                <div key={group.title}>
                    <p className="mb-1.5 font-semibold">{group.title}</p>
                    <ul>
                        {group.items.map((item) => (
                            <li key={item.id}>
                                <a
                                    href={`#${item.id}`}
                                    onClick={onSelect}
                                    aria-current={
                                        active === item.id ? 'true' : undefined
                                    }
                                    className={cn(
                                        'flex min-h-[34px] items-center underline-offset-4 hover:underline',
                                        active === item.id
                                            ? 'font-semibold text-[var(--l-accent)]'
                                            : 'text-[var(--l-body)]',
                                    )}
                                >
                                    {item.label}
                                </a>
                            </li>
                        ))}
                    </ul>
                </div>
            ))}
        </nav>
    );
}

export default function ApiDocs({
    baseUrl,
    scopes,
    intervals,
    maxRangeDays,
    maxPoints,
}: Props) {
    const [active, setActive] = useState(ALL_IDS[0]);
    const [menuOpen, setMenuOpen] = useState(false);
    const list = endpoints(baseUrl);

    useEffect(() => {
        const observer = new IntersectionObserver(
            (entries) => {
                const visible = entries
                    .filter((entry) => entry.isIntersecting)
                    .sort(
                        (a, b) =>
                            a.boundingClientRect.top - b.boundingClientRect.top,
                    );

                if (visible[0]) {
                    setActive(visible[0].target.id);
                }
            },
            { rootMargin: '-80px 0px -65% 0px' },
        );

        ALL_IDS.forEach((id) => {
            const element = document.getElementById(id);

            if (element) {
                observer.observe(element);
            }
        });

        return () => observer.disconnect();
    }, []);

    return (
        <>
            <Head title="API documentation" />
            <div
                lang="en"
                className={cn(
                    publicWrap,
                    'grid gap-x-16 gap-y-10 pt-[clamp(40px,5vw,72px)] pb-10 lg:grid-cols-[180px_minmax(0,1fr)]',
                )}
            >
                <aside className="flex flex-col items-start gap-6 lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:self-start lg:overflow-y-auto">
                    <div className="hidden lg:block">
                        <DocsNav active={active} />
                    </div>
                    <div className="w-full rounded-[10px] border border-[var(--l-strong)] lg:hidden">
                        <button
                            type="button"
                            aria-expanded={menuOpen}
                            aria-controls="api-contents"
                            onClick={() => setMenuOpen((value) => !value)}
                            className="flex min-h-12 w-full cursor-pointer items-center justify-between px-[18px] font-semibold"
                        >
                            Contents
                            <Plus
                                className={cn(
                                    'size-5 transition-transform',
                                    menuOpen && 'rotate-45',
                                )}
                                aria-hidden="true"
                            />
                        </button>
                        {menuOpen && (
                            <div
                                id="api-contents"
                                className="px-[18px] pt-2 pb-5"
                            >
                                <DocsNav
                                    active={active}
                                    onSelect={() => setMenuOpen(false)}
                                />
                            </div>
                        )}
                    </div>
                    <Link href={login()} className={publicButton()}>
                        Get a key
                    </Link>
                </aside>

                <main className="min-w-0">
                    <Section
                        first
                        id="introduction"
                        title="RackAtlas API"
                        aside={
                            <>
                                <CodeBlock code={baseUrl} label="Base URL" />
                                <CodeBlock
                                    label="Quick start"
                                    code={`export RACKATLAS_KEY=rak_xxxxxxxxxxxxxxxx\n\ncurl ${baseUrl}/me \\\n  -H "Authorization: Bearer $RACKATLAS_KEY"`}
                                />
                            </>
                        }
                    >
                        <p>
                            A read-only JSON API for the data RackAtlas collects
                            about your servers: current state, metrics history,
                            systemd services, backups and alerts. It is made for
                            dashboards. Grafana can read it directly, see the{' '}
                            <a href="#grafana" className={textLink}>
                                Grafana guide
                            </a>
                            .
                        </p>
                        <p>
                            Create a key in{' '}
                            <Strong>
                                Settings, Teams, your team, API keys
                            </Strong>
                            . Then try it.
                        </p>
                    </Section>

                    <Section
                        id="authentication"
                        title="Authentication"
                        aside={
                            <CodeBlock
                                label="Header"
                                code="Authorization: Bearer rak_xxxxxxxxxxxxxxxx"
                            />
                        }
                    >
                        <p>
                            Send the key of your team as a bearer token in the{' '}
                            <Inline>Authorization</Inline> header of every
                            request. A key belongs to one team and sees only the
                            data of that team.
                        </p>
                        <p>
                            A key is shown <Strong>once</Strong>, when you
                            create it. RackAtlas keeps only a hash, so a lost
                            key cannot be recovered. Create a new one and revoke
                            the old one.
                        </p>
                        <p>
                            A key can expire (30, 90 or 365 days) or live until
                            you revoke it. A revoked or expired key answers{' '}
                            <Inline>401</Inline>.
                        </p>
                        <p>
                            Use one key per integration, so you can revoke one
                            without breaking the others. The page of the keys
                            shows when each was last used. Keep keys out of
                            dashboards that are shared publicly and out of
                            source control.
                        </p>
                    </Section>

                    <Section
                        id="scopes"
                        title="Scopes"
                        aside={
                            <PublicTable
                                head={['Scope', 'Allows']}
                                rows={SCOPE_TEXTS.filter(([scope]) =>
                                    scopes.includes(scope),
                                )}
                            />
                        }
                    >
                        <p>
                            A key gets only the scopes you tick when you create
                            it. A request to an endpoint whose scope the key
                            lacks answers <Inline>403</Inline>. All scopes are
                            read-only.
                        </p>
                    </Section>

                    <Section id="conventions" title="Conventions">
                        <p>
                            <Strong>JSON only.</Strong> Every response, errors
                            included, is <Inline>application/json</Inline>. A
                            client that accepts only another format gets{' '}
                            <Inline>406</Inline>, and a request body that is not
                            JSON gets <Inline>415</Inline>.
                        </p>
                        <p>
                            <Strong>Read-only.</Strong> Only{' '}
                            <Inline>GET</Inline> is supported. Other methods
                            answer <Inline>405</Inline>.
                        </p>
                        <p>
                            <Strong>Envelope.</Strong> Data is in the{' '}
                            <Inline>data</Inline> key. Time series add a{' '}
                            <Inline>meta</Inline> object with the range and
                            bucket size that was applied.
                        </p>
                        <p>
                            <Strong>Times</Strong> are ISO 8601 with an offset,
                            for example{' '}
                            <Inline>2026-11-05T13:41:02+00:00</Inline>. Sizes
                            are in bytes, rates in bytes per second, percentages
                            are 0 to 100.
                        </p>
                        <p>
                            <Strong>Time series.</Strong> Allowed intervals are{' '}
                            {intervals.map((value, index) => (
                                <span key={value}>
                                    {index > 0 && ', '}
                                    <Inline>{value}</Inline>
                                </span>
                            ))}{' '}
                            seconds. A request may span at most {maxRangeDays}{' '}
                            days and {maxPoints} points. The history is kept for
                            30 days.
                        </p>
                    </Section>

                    <Section
                        id="errors"
                        title="Errors"
                        aside={
                            <CodeBlock
                                label="Response 422"
                                code={`{
  "message": "The selected interval is invalid.",
  "errors": {
    "interval": ["The selected interval is invalid."]
  }
}`}
                            />
                        }
                        below={
                            <PublicTable
                                head={['Status', 'Meaning']}
                                rows={ERROR_TEXTS}
                            />
                        }
                    >
                        <p>
                            Errors carry a <Inline>message</Inline>. Validation
                            errors (<Inline>422</Inline>) also list the invalid
                            fields under <Inline>errors</Inline>.
                        </p>
                    </Section>

                    <Section id="limits" title="Rate limits">
                        <p>
                            A key may send{' '}
                            <Strong>120 requests per minute</Strong>. Wrong keys
                            are limited per IP address: after 20 failed attempts
                            in a minute the address is blocked for the rest of
                            that minute. When a limit is hit you get{' '}
                            <Inline>429</Inline> and a{' '}
                            <Inline>Retry-After</Inline> header with the seconds
                            to wait.
                        </p>
                        <p>
                            Servers report once a minute, so polling more often
                            than that returns the same data. A dashboard refresh
                            of 30 to 60 seconds is plenty.
                        </p>
                    </Section>

                    {list.map((endpoint, index) => (
                        <EndpointSection
                            key={endpoint.id}
                            endpoint={endpoint}
                            open={index === 0}
                        />
                    ))}

                    <Section
                        id="grafana"
                        title="Grafana"
                        aside={
                            <>
                                <CodeBlock
                                    label="CPU panel of one server"
                                    code={GRAFANA_PANEL}
                                />
                                <CodeBlock
                                    label="URL"
                                    code={`${baseUrl}/servers/12/metrics?from=\${__from:date:iso}&to=\${__to:date:iso}`}
                                />
                            </>
                        }
                    >
                        <p>
                            Use the{' '}
                            <a
                                href="https://grafana.com/grafana/plugins/yesoreyeram-infinity-datasource/"
                                target="_blank"
                                rel="noreferrer noopener"
                                className={textLink}
                            >
                                Infinity data source
                            </a>
                            , which reads JSON from any HTTP API. You need no
                            Prometheus or database in between.
                        </p>
                        <ol className="flex list-decimal flex-col gap-3 pl-5">
                            <li>
                                Create a key with the scopes{' '}
                                <Inline>servers:read</Inline> and{' '}
                                <Inline>metrics:read</Inline> (add the others
                                for the panels you want).
                            </li>
                            <li>
                                In Grafana, install the Infinity plugin and add
                                a data source. Under{' '}
                                <Strong>Authentication</Strong> choose{' '}
                                <Strong>Bearer token</Strong> and paste the key.
                            </li>
                            <li>
                                Under <Strong>Allowed hosts</Strong> add{' '}
                                <Inline>{new URL(baseUrl).origin}</Inline>.
                            </li>
                            <li>
                                Press <Strong>Save &amp; test</Strong>. You can
                                set the health check URL to{' '}
                                <Inline>{baseUrl}/me</Inline>.
                            </li>
                        </ol>
                        <p>
                            The <Inline>from</Inline> and <Inline>to</Inline>{' '}
                            variables follow the time picker of the dashboard.
                            Leave <Inline>interval</Inline> out and RackAtlas
                            picks a bucket that suits the range. For tables of
                            servers, services, backups or alerts use the
                            endpoints above with the format{' '}
                            <Strong>Table</Strong>. To draw one line per disk,
                            use the disk history and add the{' '}
                            <Inline>mount</Inline> column to{' '}
                            <Strong>Group by</Strong>.
                        </p>
                    </Section>
                </main>
            </div>
        </>
    );
}
