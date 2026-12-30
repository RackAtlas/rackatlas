import { useTranslation } from '@/hooks/use-translation';

const OK = 'var(--l-ok)';
const WARN = 'var(--l-warn)';

function Flow({ d, color }: { d: string; color: string }) {
    return (
        <path
            className="data-flow"
            d={d}
            fill="none"
            stroke={color}
            strokeWidth="3"
            strokeDasharray="4 12"
            strokeLinecap="round"
        />
    );
}

function Node({
    x,
    y,
    width,
    height,
    title,
    text,
    dot,
}: {
    x: number;
    y: number;
    width: number;
    height: number;
    title: string;
    text: string;
    dot?: string;
}) {
    const textX = x + (dot ? 42 : 20);

    return (
        <>
            <rect
                x={x}
                y={y}
                width={width}
                height={height}
                rx="10"
                fill="var(--l-card)"
                stroke="var(--l-strong)"
            />
            {dot && <circle cx={x + 24} cy={y + height / 2} r="7" fill={dot} />}
            <text
                x={textX}
                y={y + height / 2 - 4}
                fontSize="18"
                fontWeight="600"
                fill="var(--l-ink)"
            >
                {title}
            </text>
            <text
                x={textX}
                y={y + height / 2 + 17}
                fontSize="15"
                fill="var(--l-body)"
            >
                {text}
            </text>
        </>
    );
}

function Logo({ x, y, size }: { x: number; y: number; size: number }) {
    return (
        <svg x={x} y={y} width={size} height={size} viewBox="0 0 32 32">
            <rect width="32" height="32" rx="7" fill="var(--l-accent)" />
            <g fill="var(--l-on-accent)">
                <rect x="7" y="7.5" width="18" height="4.3" rx="1.1" />
                <rect
                    x="7"
                    y="13.85"
                    width="18"
                    height="4.3"
                    rx="1.1"
                    opacity=".8"
                />
                <rect
                    x="7"
                    y="20.2"
                    width="18"
                    height="4.3"
                    rx="1.1"
                    opacity=".6"
                />
            </g>
        </svg>
    );
}

/**
 * How RackAtlas works in one picture: servers send data out through the firewall, nothing connects in.
 * Phones get their own upright drawing, because the wide one would shrink to unreadable text.
 */
export default function DataFlowDiagram() {
    const { t } = useTranslation();
    const label = t(
        'Agents on the servers send data out through the firewall to RackAtlas. Nothing connects in.',
    );
    const cpu = (value: number) => `${value} % CPU`;
    const disk = `${t('Disk')} 91 %`;

    const servers = [
        { name: 'web-1', y: 70, color: OK, text: cpu(34) },
        { name: 'db-1', y: 170, color: OK, text: cpu(61) },
        { name: 'backup-1', y: 270, color: WARN, text: disk },
        { name: 'mail-1', y: 370, color: OK, text: cpu(18) },
    ];
    const receivers = [
        { title: t('Phone'), y: 110, text: t('push notification') },
        { title: t('Browser'), y: 220, text: t('server overview') },
        { title: t('Email'), y: 330, text: t('alert message') },
    ];

    return (
        <>
            <svg
                viewBox="0 0 1280 540"
                role="img"
                aria-label={label}
                className="hidden h-auto w-full md:block"
            >
                <text x="40" y="36" fontSize="18" fill="var(--l-body)">
                    {t('Your servers')}
                </text>
                <text x="1040" y="84" fontSize="18" fill="var(--l-body)">
                    {t('You')}
                </text>
                <g stroke="var(--l-ink)" strokeWidth="6">
                    <line x1="560" y1="20" x2="560" y2="196" />
                    <line x1="560" y1="308" x2="560" y2="520" />
                </g>
                {servers.map(({ name, y, color, text }) => (
                    <g key={name}>
                        <Flow
                            d={`M250 ${y + 32} C420 ${y + 32} 470 252 640 252`}
                            color={color}
                        />
                        <Node
                            x={40}
                            y={y}
                            width={210}
                            height={64}
                            title={name}
                            text={text}
                            dot={color}
                        />
                    </g>
                ))}
                <Flow d="M640 252 L790 252" color={OK} />
                {receivers.map(({ title, y, text }) => (
                    <g key={y}>
                        <Flow
                            d={`M910 252 C980 252 980 ${y + 32} 1040 ${y + 32}`}
                            color="var(--l-accent)"
                        />
                        <Node
                            x={1040}
                            y={y}
                            width={200}
                            height={64}
                            title={title}
                            text={text}
                        />
                    </g>
                ))}
                <Logo x={790} y={192} size={120} />
                <text
                    x="850"
                    y="342"
                    fontSize="18"
                    fontWeight="600"
                    textAnchor="middle"
                    fill="var(--l-ink)"
                >
                    RackAtlas
                </text>
                <text x="580" y="38" fontSize="18" fill="var(--l-ink)">
                    {t('Firewall')}
                </text>
                <text x="580" y="222" fontSize="16" fill="var(--l-body)">
                    {t('out over HTTPS')}
                </text>
                <g fill="none" stroke="var(--l-bad)">
                    <path
                        d="M790 440 L584 440 M600 428 L584 440 L600 452"
                        strokeWidth="3"
                    />
                    <path d="M570 428 L570 452" strokeWidth="5" />
                </g>
                <text x="610" y="474" fontSize="16" fill="var(--l-ink)">
                    {t('nothing comes in, 0 open ports')}
                </text>
            </svg>

            <svg
                viewBox="-2 -2 354 494"
                role="img"
                aria-label={label}
                className="mx-auto h-auto w-full max-w-[440px] md:hidden"
            >
                <Flow d="M85 60 C85 130 175 120 175 190" color={OK} />
                <Flow d="M265 60 C265 130 175 120 175 190" color={WARN} />
                <Flow d="M175 190 L175 270" color={OK} />
                <Node
                    x={0}
                    y={0}
                    width={168}
                    height={60}
                    title="web-1"
                    text={cpu(34)}
                    dot={OK}
                />
                <Node
                    x={182}
                    y={0}
                    width={168}
                    height={60}
                    title="backup-1"
                    text={disk}
                    dot={WARN}
                />
                <g stroke="var(--l-ink)" strokeWidth="5">
                    <line x1="0" y1="170" x2="130" y2="170" />
                    <line x1="220" y1="170" x2="350" y2="170" />
                </g>
                <text x="0" y="156" fontSize="15" fill="var(--l-ink)">
                    {t('Firewall')}
                </text>
                <text x="0" y="200" fontSize="14" fill="var(--l-body)">
                    {t('out over HTTPS')}
                </text>
                <path
                    d="M310 262 L310 186 M300 198 L310 186 L320 198"
                    fill="none"
                    stroke="var(--l-bad)"
                    strokeWidth="3"
                />
                <text
                    x="350"
                    y="284"
                    fontSize="14"
                    textAnchor="end"
                    fill="var(--l-ink)"
                >
                    {t('nothing comes in')}
                </text>
                <Logo x={130} y={270} size={90} />
                <Flow
                    d="M175 360 C175 400 84 390 84 430"
                    color="var(--l-accent)"
                />
                <Flow
                    d="M175 360 C175 400 266 390 266 430"
                    color="var(--l-accent)"
                />
                <Node
                    x={0}
                    y={430}
                    width={168}
                    height={60}
                    title={t('Phone')}
                    text={t('push notification')}
                />
                <Node
                    x={182}
                    y={430}
                    width={168}
                    height={60}
                    title={t('Email')}
                    text={t('alert message')}
                />
            </svg>
        </>
    );
}
