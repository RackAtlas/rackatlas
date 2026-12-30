import { useTranslation } from '@/hooks/use-translation';
import { cn } from '@/lib/utils';
import type { MetricsRange } from '@/types';

export default function RangePicker({
    range,
    ranges,
    onChange,
}: {
    range: MetricsRange;
    ranges: MetricsRange[];
    onChange: (range: MetricsRange) => void;
}) {
    const { t } = useTranslation();

    return (
        <div
            className="flex gap-1 overflow-x-auto rounded-lg bg-muted p-1"
            role="group"
            aria-label={t('Time range')}
        >
            {ranges.map((item) => (
                <button
                    key={item}
                    type="button"
                    onClick={() => onChange(item)}
                    aria-pressed={item === range}
                    className={cn(
                        'flex-1 rounded-md px-3 py-1 text-sm whitespace-nowrap transition-colors',
                        item === range
                            ? 'bg-background font-medium shadow-sm'
                            : 'text-muted-foreground hover:text-foreground',
                    )}
                >
                    {item}
                </button>
            ))}
        </div>
    );
}
