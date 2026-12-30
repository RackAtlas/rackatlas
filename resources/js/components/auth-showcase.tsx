import { Mark } from '@/components/public-site';
import { useTranslation } from '@/hooks/use-translation';

const WIDTH = 480;
const HEIGHT = 64;

/**
 * One period of a CPU chart. Only whole waves fit in, so two copies side by side join without a seam.
 */
function chartPoints(level: number, swing: number, seed: number): string[] {
    return Array.from({ length: 81 }, (_, index) => {
        const angle = (index / 80) * Math.PI * 2;
        const wave =
            Math.sin(angle * 2 + seed) * 0.5 +
            Math.sin(angle * 5 + seed * 2.3) * 0.3 +
            Math.sin(angle * 11 + seed * 4.1) * 0.2;
        const value = Math.min(97, Math.max(3, level + wave * swing));

        return `${(index / 80) * WIDTH} ${(HEIGHT - (value / 100) * HEIGHT).toFixed(1)}`;
    });
}

function LiveChart({
    level,
    swing,
    seed,
    color,
}: {
    level: number;
    swing: number;
    seed: number;
    color: string;
}) {
    const line = `M${chartPoints(level, swing, seed).join(' L')}`;

    return (
        <div className="min-w-0 flex-1 overflow-hidden">
            <div className="live-chart flex w-[960px]">
                {[0, 1].map((copy) => (
                    <svg
                        key={copy}
                        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
                        className="h-16 w-[480px] shrink-0"
                    >
                        <path
                            d={`${line} L${WIDTH} ${HEIGHT} L0 ${HEIGHT} Z`}
                            fill={color}
                            opacity=".12"
                        />
                        <path
                            d={line}
                            fill="none"
                            stroke={color}
                            strokeWidth="2.5"
                            strokeLinejoin="round"
                        />
                    </svg>
                ))}
            </div>
        </div>
    );
}

/** The panel beside the sign-in form: what waits behind it. Purely decorative. */
export default function AuthShowcase() {
    const { t } = useTranslation();
    const ok = 'var(--l-ok)';
    const warn = 'var(--l-warn)';
    const servers = [
        { name: 'web-1', text: 'CPU 34 %', level: 34, swing: 34, color: ok },
        { name: 'db-1', text: 'CPU 61 %', level: 61, swing: 26, color: ok },
        {
            name: 'backup-1',
            text: `${t('Disk')} 91 %`,
            level: 89,
            swing: 5,
            color: warn,
        },
        { name: 'mail-1', text: 'CPU 18 %', level: 18, swing: 24, color: ok },
        { name: 'ci-1', text: 'CPU 47 %', level: 47, swing: 60, color: ok },
    ];

    return (
        <div
            aria-hidden="true"
            className="relative flex h-full flex-col gap-12 overflow-hidden rounded-[28px] bg-[var(--l-panel)] p-[clamp(28px,3vw,48px)] text-white"
        >
            <p className="font-brand text-[clamp(34px,3.6vw,56px)]">
                {t('All your servers.')}
                <br />
                {t('One screen.')}
            </p>

            <div className="relative min-h-0 flex-1">
                <div className="flex h-full flex-col overflow-hidden rounded-[22px] bg-[var(--l-bg)] text-[var(--l-ink)]">
                    {servers.map(({ name, text, ...chart }, index) => (
                        <div
                            key={name}
                            className="flex min-h-[88px] flex-1 items-center gap-5 border-b border-[var(--l-border)] pl-7 last:border-b-0"
                        >
                            <div className="w-[118px] shrink-0">
                                <p className="flex items-center gap-2.5 font-semibold">
                                    <span
                                        className="size-2.5 rounded-full"
                                        style={{ background: chart.color }}
                                    />
                                    {name}
                                </p>
                                <p className="mt-0.5 pl-5 text-[15px] text-[var(--l-body)] tabular-nums">
                                    {text}
                                </p>
                            </div>
                            <LiveChart {...chart} seed={index + 1} />
                        </div>
                    ))}
                </div>

                <div className="absolute -top-7 right-7 flex items-center gap-3.5 rounded-[18px] bg-[var(--l-card)] py-3 pr-6 pl-3 text-[var(--l-ink)] shadow-[0_12px_32px_rgb(0_0_0/0.28)]">
                    <Mark className="size-10" />
                    <div className="leading-snug">
                        <p className="font-semibold">backup-1</p>
                        <p className="text-[15px] text-[var(--l-body)]">
                            {t('Disk')} 91 %
                        </p>
                    </div>
                </div>
            </div>
        </div>
    );
}
