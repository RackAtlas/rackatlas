import { usePage } from "@inertiajs/react";
import { DemoBanner } from "@/components/demo-banner";
import { ImpersonationBanner } from "@/components/impersonation-banner";
import { AppContent } from "@/components/app-content";
import { AppShell } from "@/components/app-shell";
import { AppSidebar } from "@/components/app-sidebar";
import { AppSidebarHeader } from "@/components/app-sidebar-header";
import { BiometricGate } from "@/components/biometric-gate";
import { CommandPalette } from "@/components/command-palette";
import { MobileTabBar } from "@/components/mobile-tab-bar";
import { NativeExtras } from "@/components/native-extras";
import { NativePush } from "@/components/native-push";
import { ServerHeader } from "@/components/server-header";
import { usePermissions } from "@/hooks/use-permissions";
import { activeTab, serverSections, useCurrentServer } from "@/lib/server-nav";
import type { AppLayoutProps, BreadcrumbItem } from "@/types";

export default function AppSidebarLayout({
    children,
    breadcrumbs = [],
}: AppLayoutProps) {
    const server = useCurrentServer();
    const { can } = usePermissions();
    const { url } = usePage();

    // Inside a server the trail is the server and the open tool, whatever the tool page calls itself.
    let trail: BreadcrumbItem[] = breadcrumbs;

    if (server) {
        const sections = serverSections(server, can);
        const active = activeTab(sections, url);
        const home = sections[0]?.tabs[0];

        trail = [
            ...(home ? [{ title: server.name, href: home.href }] : []),
            ...(active && active.tab.id !== "overview"
                ? [{ title: active.tab.title, href: active.tab.href }]
                : []),
        ];
    }

    return (
        <AppShell variant="sidebar">
            <AppSidebar />
            <AppContent
                variant="sidebar"
                className="min-w-0 overflow-x-clip pb-[calc(3.5rem+env(safe-area-inset-bottom))] native:pb-[calc(6rem+env(safe-area-inset-bottom))] md:pb-0"
            >
                <DemoBanner />
                <ImpersonationBanner />
                <AppSidebarHeader breadcrumbs={trail} />
                {server && <ServerHeader key={server.id} server={server} />}
                {children}
            </AppContent>
            <CommandPalette />
            <MobileTabBar />
            <BiometricGate />
            <NativePush />
            <NativeExtras />
        </AppShell>
    );
}
