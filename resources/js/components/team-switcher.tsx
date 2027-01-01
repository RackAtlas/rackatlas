import { Link, usePage } from '@inertiajs/react';
import { useEffect } from 'react';
import { Check, ChevronsUpDown, Plus, Settings2, Users } from 'lucide-react';
import { Button } from '@/components/ui/button';
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { index } from '@/routes/teams';
import type { SharedTeam } from '@/types';
import { useTranslation } from '@/hooks/use-translation';
import { readStoredTeamId, selectTeam, storeTeamId } from '@/lib/team';

export function TeamSwitcher() {
    const { t } = useTranslation();
    const { teams, currentTeam } = usePage<{
        teams: SharedTeam[];
        currentTeam: SharedTeam | null;
    }>().props;

    // Restore the team remembered in this browser and keep the server session in sync.
    useEffect(() => {
        const storedId = readStoredTeamId();
        const stored = teams.find((team) => team.id === storedId);

        if (stored && stored.id !== currentTeam?.id) {
            selectTeam(stored.id);
        } else if (currentTeam) {
            storeTeamId(currentTeam.id);
        }
        // Only on first load of the app shell.
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    if (teams.length === 0) {
        return (
            <Button variant="outline" size="sm" asChild>
                <Link href={index()}>
                    <Plus className="size-4" />
                    {t('Create team')}
                </Link>
            </Button>
        );
    }

    const switchTeam = (team: SharedTeam) => {
        if (team.id === currentTeam?.id) {
            return;
        }

        selectTeam(team.id);
    };

    return (
        <DropdownMenu>
            <DropdownMenuTrigger asChild>
                <Button
                    variant="outline"
                    size="sm"
                    className="max-w-[60vw] gap-2 sm:max-w-96"
                    data-test="team-switcher"
                >
                    <Users className="size-4 shrink-0" />
                    <span className="truncate">{currentTeam?.name}</span>
                    <ChevronsUpDown className="size-4 shrink-0 opacity-50" />
                </Button>
            </DropdownMenuTrigger>
            <DropdownMenuContent
                align="end"
                className="w-72 max-w-[calc(100vw-2rem)]"
            >
                <DropdownMenuLabel className="text-xs text-muted-foreground">
                    {t('Teams')}
                </DropdownMenuLabel>
                {teams.map((team) => (
                    <DropdownMenuItem
                        key={team.id}
                        onSelect={() => switchTeam(team)}
                        className="items-start gap-2"
                    >
                        <span className="flex-1 break-words">{team.name}</span>
                        {team.id === currentTeam?.id && (
                            <Check className="mt-0.5 size-4 shrink-0" />
                        )}
                    </DropdownMenuItem>
                ))}
                <DropdownMenuSeparator />
                <DropdownMenuItem asChild>
                    <Link href={index()} className="gap-2">
                        <Settings2 className="size-4" />
                        {t('Manage teams')}
                    </Link>
                </DropdownMenuItem>
            </DropdownMenuContent>
        </DropdownMenu>
    );
}
