import { Head, Link, router, usePoll } from '@inertiajs/react';
import { Network as NetworkIcon } from 'lucide-react';
import ChartSkeleton from '@/components/metrics/chart-skeleton';
import RangePicker from '@/components/metrics/range-picker';
import FleetOverview from '@/components/network/fleet-overview';
import type { MetricsRange, NetworkFleetReport } from '@/types';
import { Button } from '@/components/ui/button';
import { useTranslation } from '@/hooks/use-translation';
import { index } from '@/routes/network';
import { show as serverShow } from '@/routes/servers';
import { index as teamsIndex } from '@/routes/teams';

type Props = {
    team: { id: number; name: string } | null;
    servers?: { id: number; name: string }[];
    range?: MetricsRange;
    ranges?: MetricsRange[];
    fleet?: NetworkFleetReport | null;
};

/** All servers side by side; one server opens on its own page. */
export default function Network({
    team,
    servers = [],
    range = '24h',
    ranges = [],
    fleet = null,
}: Props) {
    const { t } = useTranslation();
    usePoll(60000, { only: ['fleet'] });

    if (!team) {
        return (
            <>
                <Head title={t('Network')} />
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
                <Head title={t('Network')} />
                <div className="mx-auto max-w-md space-y-4 p-8 text-center">
                    <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-muted">
                        <NetworkIcon className="size-7 text-muted-foreground" />
                    </div>
                    <h1 className="text-xl font-semibold">
                        {t('No servers yet')}
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        {t(
                            'Add a server with the RackAtlas agent and its network appears here within a minute.',
                        )}
                    </p>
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
            <Head title={t('Network')} />

            <div className="mx-auto w-full max-w-[100rem] min-w-0 space-y-6 p-4 md:p-6">
                <div className="flex flex-wrap items-end justify-between gap-3">
                    <div>
                        <h1 className="text-2xl font-semibold">
                            {t('Network')}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {t(
                                'Traffic and health of all servers of the team :team side by side',
                                { team: team.name },
                            )}
                        </p>
                    </div>
                    <RangePicker range={range} ranges={ranges} onChange={go} />
                </div>

                {fleet ? (
                    <FleetOverview fleet={fleet} onOpen={open} />
                ) : (
                    <ChartSkeleton />
                )}
            </div>
        </>
    );
}

Network.layout = {
    breadcrumbs: [{ title: 'Network', href: index() }],
};
