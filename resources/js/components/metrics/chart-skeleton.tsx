import { Skeleton } from '@/components/ui/skeleton';
import { useTranslation } from '@/hooks/use-translation';

/** Stands in for the tiles and charts while their data is still being computed. */
export default function ChartSkeleton() {
    const { t } = useTranslation();

    return (
        <div className="space-y-3" role="status">
            <span className="sr-only">{t('Loading…')}</span>
            <Skeleton className="h-24 rounded-xl" />
            <div className="grid gap-3 lg:grid-cols-2">
                {Array.from({ length: 4 }, (_, index) => (
                    <Skeleton key={index} className="h-64 rounded-xl" />
                ))}
            </div>
        </div>
    );
}
