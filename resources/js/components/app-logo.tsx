import { usePage } from '@inertiajs/react';

import AppLogoIcon from '@/components/app-logo-icon';

export default function AppLogo() {
    const { name } = usePage().props;

    return (
        <>
            <div className="flex aspect-square size-8 items-center justify-center rounded-[0.625rem] bg-sidebar-primary text-sidebar-primary-foreground">
                <AppLogoIcon
                    className="size-5 fill-current text-sidebar-primary-foreground"
                    style={
                        {
                            '--logo-dot': 'var(--sidebar-primary)',
                        } as React.CSSProperties
                    }
                />
            </div>
            <div className="ml-1 grid flex-1 text-left text-sm">
                <span className="truncate text-[15px] leading-tight font-semibold">
                    {name}
                </span>
            </div>
        </>
    );
}
