import { Head, Link, router, usePoll } from '@inertiajs/react';
import { Activity } from 'lucide-react';
import ChartSkeleton from '@/components/metrics/chart-skeleton';
import RangePicker from '@/components/metrics/range-picker';
import FleetView from '@/components/metrics/fleet-view';
import type { DashboardThresholds, FleetReport, MetricsRange } from '@/types';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/hooks/use-translation';
import { index } from '@/routes/metrics';
import { show as serverShow, index as serversIndex } from '@/routes/servers';
import { index as teamsIndex } from '@/routes/teams';

type Props = {
    team: { id: number; name: string } | null;
    servers?: { id: number; name: string }[];
    range?: MetricsRange;
    ranges?: MetricsRange[];
    thresholds?: DashboardThresholds;
    fleet?: FleetReport | null;
};

/** All servers side by side; one server opens on its own page. */
export default function Metrics({
    team,
    servers = [],
    range = '24h',
    ranges = [],
    thresholds,
    fleet = null,
}: Props) {
    const { t } = useTranslation();
    usePoll(60000, { only: ['fleet'] });

    if (!team) {
        return (
            <>
                <Head title={t('Metrics')} />
                <div className="mx-auto max-w-md space-y-4 p-8 text-center">
                    <h1 className="text-xl font-semibold">
                        {t('Create a team first')}
                    </h1>
                    <Button asChild>
                        <Link href={teamsIndex()}>{t('Create team')}</Link>
                    </Button>
                </div>
            </>
        );
    }

    if (servers.length === 0) {
        return (
            <>
                <Head title={t('Metrics')} />
                <div className="mx-auto max-w-md space-y-4 p-8 text-center">
                    <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-muted">
                        <Activity className="size-7 text-muted-foreground" />
                    </div>
                    <h1 className="text-xl font-semibold">
                        {t('No servers yet')}
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        {t(
                            'Add a server and its metrics appear here within a minute.',
                        )}
                    </p>
                    <Button asChild>
                        <Link href={serversIndex()}>{t('Servers')}</Link>
                    </Button>
                </div>
            </>
        );
    }

    const go = (next: MetricsRange) =>
        router.get(
            index(),
            { range: next },
            { preserveState: true, preserveScroll: true, replace: true },
        );
    const open = (id: number) =>
        router.visit(serverShow(id, { query: { range } }));

    return (
        <>
            <Head title={t('Metrics')} />

            <div className="mx-auto w-full max-w-[100rem] min-w-0 space-y-6 p-4 md:p-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold">
                            {t('Metrics')}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {t('All servers of the team :team side by side', {
                                team: team.name,
                            })}
                        </p>
                    </div>
                    <RangePicker range={range} ranges={ranges} onChange={go} />
                </div>

                {fleet && thresholds ? (
                    <FleetView
                        fleet={fleet}
                        thresholds={thresholds}
                        onOpen={open}
                    />
                ) : (
                    <ChartSkeleton />
                )}
            </div>
        </>
    );
}

Metrics.layout = {
    breadcrumbs: [{ title: 'Metrics', href: index() }],
};
