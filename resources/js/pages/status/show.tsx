import { Head, usePoll } from '@inertiajs/react';
import { StatusView } from '@/components/status/status-view';
import type { StatusLook, StatusRow } from '@/components/status/status-view';

export default function Status({
    page,
    monitors,
}: {
    page: StatusLook;
    monitors: StatusRow[];
}) {
    usePoll(60_000, { only: ['monitors'] });

    return (
        <>
            <Head title={page.title} />
            <StatusView page={page} rows={monitors} />
        </>
    );
}
