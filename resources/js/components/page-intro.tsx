import { useCurrentServer } from '@/lib/server-nav';
import { cn } from '@/lib/utils';

/**
 * The title and a line about what a tool does. Inside a server the server header already says
 * where you are, so the intro steps aside and the tool gets the room.
 */
export function PageIntro({
    title,
    description,
    className,
}: {
    title: string;
    description: string;
    className?: string;
}) {
    if (useCurrentServer() !== null) {
        return null;
    }

    return (
        <div className={cn('space-y-1', className)}>
            <h1 className="text-2xl font-semibold">{title}</h1>
            <p className="text-sm text-muted-foreground">{description}</p>
        </div>
    );
}
