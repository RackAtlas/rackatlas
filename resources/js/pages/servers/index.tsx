import { Head, Link, router, usePoll } from "@inertiajs/react";
import {
    Database,
    KeyRound,
    Lock,
    MemoryStick,
    Pencil,
    Plus,
    Radio,
    Server,
    Tags,
    Trash2,
} from "lucide-react";
import { useState } from "react";
import DatabaseController from "@/actions/App/Http/Controllers/DatabaseController";
import RedisController from "@/actions/App/Http/Controllers/RedisController";
import ServerController from "@/actions/App/Http/Controllers/Servers/ServerController";
import CategoryManager from "@/components/servers/category-manager";
import { Button } from "@/components/ui/button";
import { useTranslation } from "@/hooks/use-translation";
import { serverAddress } from "@/lib/server-address";
import { cn } from "@/lib/utils";
import { dotClass } from "@/lib/server-colors";
import { index as teamsIndex } from "@/routes/teams";
import { index } from "@/routes/servers";
import type { ServerCategory, ServerSummary } from "@/types";

type Props = {
    team: { id: number; name: string } | null;
    canManage: boolean;
    categories: ServerCategory[];
    colors: string[];
    servers: ServerSummary[];
};

const ALL = "all";
const NONE = "none";

const statusDot: Record<string, string> = {
    online: "bg-emerald-500",
    offline: "bg-red-500",
    unknown: "bg-zinc-400",
};

function usageClass(percent: number): string {
    if (percent >= 90) {
        return "text-red-600 dark:text-red-400";
    }

    if (percent >= 75) {
        return "text-amber-600 dark:text-amber-400";
    }

    return "text-foreground";
}

/** The column widths shared by the header and every row. */
const columns =
    "md:grid md:grid-cols-[minmax(0,1fr)_3rem_3rem_3rem_4.5rem] md:items-center md:gap-3 xl:grid-cols-[minmax(0,1fr)_3.5rem_3.5rem_3.5rem_8rem_8rem_4.5rem]";

function Usage({ label, percent }: { label: string; percent?: number }) {
    return (
        <span className="font-mono text-xs md:text-right md:text-sm">
            <span className="mr-1 text-muted-foreground md:hidden">
                {label}
            </span>
            {percent === undefined ? (
                <span className="text-muted-foreground">–</span>
            ) : (
                <span className={usageClass(percent)}>
                    {Math.round(percent)}%
                </span>
            )}
        </span>
    );
}

function ServerRow({
    server,
    canManage,
}: {
    server: ServerSummary;
    canManage: boolean;
}) {
    const { t } = useTranslation();

    const isMysql = server.type === "mysql";
    const isRedis = server.type === "redis";
    const Icon = isMysql ? Database : isRedis ? MemoryStick : Server;
    const AccessIcon =
        isMysql || isRedis
            ? Icon
            : server.uses_agent
              ? Radio
              : server.auth_type === "key"
                ? KeyRound
                : Lock;
    const access = isMysql
        ? "MySQL"
        : isRedis
          ? "Redis"
          : server.uses_agent
            ? server.agent_version
                ? t("Agent :version", { version: server.agent_version })
                : t("Agent")
            : server.auth_type === "key"
              ? server.ssh_key_name
              : t("Password");

    const statusLabel = {
        online: t("Online"),
        offline: t("Offline"),
        unknown: t("Not checked yet"),
    }[server.status];

    return (
        <li
            className={cn(
                "flex flex-wrap items-center gap-x-3 gap-y-1 px-4 py-2.5 transition-colors hover:bg-muted/40",
                columns,
            )}
        >
            <div className="flex w-full min-w-0 items-center gap-3">
                <span
                    title={statusLabel}
                    className={cn(
                        "size-2.5 shrink-0 rounded-full",
                        statusDot[server.status],
                    )}
                >
                    <span className="sr-only">{statusLabel}</span>
                </span>
                <Icon className="size-4 shrink-0 text-muted-foreground" />
                <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">
                        <Link
                            href={
                                isMysql
                                    ? DatabaseController.show(server.id)
                                    : isRedis
                                      ? RedisController.index()
                                      : ServerController.show(server.id)
                            }
                            className="hover:underline"
                        >
                            {server.name}
                        </Link>
                    </p>
                    <p className="truncate font-mono text-xs text-muted-foreground">
                        {isMysql || isRedis
                            ? `${server.username ? `${server.username}@` : ""}${server.host}:${server.port}`
                            : serverAddress(server, t("Agent"))}
                    </p>
                </div>
            </div>
            <Usage label="CPU" percent={server.metrics?.cpu_percent} />
            <Usage label="RAM" percent={server.metrics?.memory_percent} />
            <Usage label={t("Disk")} percent={server.metrics?.disk_percent} />
            <span className="flex min-w-0 items-center gap-1.5 text-xs text-muted-foreground md:hidden xl:flex">
                <AccessIcon className="size-3.5 shrink-0" />
                <span className="truncate">{access}</span>
            </span>
            <span className="truncate text-xs text-muted-foreground md:hidden xl:block">
                {server.metrics?.collected ??
                    server.last_checked ??
                    t("Waiting for the first check…")}
            </span>
            <span className="ml-auto flex justify-end gap-1 md:ml-0">
                {canManage && (
                    <>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-8"
                            asChild
                        >
                            <Link
                                href={ServerController.edit(server.id)}
                                aria-label={t("Edit :name", {
                                    name: server.name,
                                })}
                            >
                                <Pencil className="size-4" />
                            </Link>
                        </Button>
                        <Button
                            variant="ghost"
                            size="icon"
                            className="size-8 text-muted-foreground hover:text-destructive"
                            aria-label={t("Delete :name", {
                                name: server.name,
                            })}
                            onClick={() => {
                                if (
                                    window.confirm(
                                        t("Delete the server :name?", {
                                            name: server.name,
                                        }),
                                    )
                                ) {
                                    router.delete(
                                        ServerController.destroy.url(server.id),
                                    );
                                }
                            }}
                        >
                            <Trash2 className="size-4" />
                        </Button>
                    </>
                )}
            </span>
        </li>
    );
}

export default function Servers({
    team,
    canManage,
    categories,
    colors,
    servers,
}: Props) {
    const { t } = useTranslation();
    const [filter, setFilter] = useState<string>(ALL);

    usePoll(30000, { only: ["servers"] });

    if (!team) {
        return (
            <>
                <Head title={t("Servers")} />
                <div className="mx-auto max-w-md space-y-4 p-8 text-center">
                    <div className="mx-auto flex size-14 items-center justify-center rounded-2xl bg-muted">
                        <Server className="size-7 text-muted-foreground" />
                    </div>
                    <h1 className="text-xl font-semibold">
                        {t("Create a team first")}
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        {t(
                            "Servers belong to a team, so you need one before you can add servers.",
                        )}
                    </p>
                    <Button asChild>
                        <Link href={teamsIndex()}>{t("Create team")}</Link>
                    </Button>
                </div>
            </>
        );
    }

    const groups = [
        ...categories.map((category) => ({
            key: String(category.id),
            category,
            items: servers.filter((s) => s.server_category_id === category.id),
        })),
        {
            key: NONE,
            category: null,
            items: servers.filter((s) => s.server_category_id === null),
        },
    ].filter(
        (group) =>
            group.items.length > 0 && (filter === ALL || filter === group.key),
    );

    return (
        <>
            <Head title={t("Servers")} />

            <div className="mx-auto w-full max-w-[100rem] space-y-4 p-4 md:p-6">
                <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                        <h1 className="text-2xl font-semibold">
                            {t("Servers")}
                        </h1>
                        <p className="text-sm text-muted-foreground">
                            {t("Servers of the team :team", {
                                team: team.name,
                            })}
                        </p>
                    </div>
                    {canManage && (
                        <div className="flex flex-wrap gap-2">
                            <CategoryManager
                                categories={categories}
                                colors={colors}
                                trigger={
                                    <Button variant="outline">
                                        <Tags className="size-4" />
                                        {t("Categories")}
                                    </Button>
                                }
                            />
                            <Button asChild data-test="add-server-button">
                                <Link href={ServerController.create()}>
                                    <Plus className="size-4" />
                                    {t("Add server")}
                                </Link>
                            </Button>
                        </div>
                    )}
                </div>

                {servers.length === 0 ? (
                    <div className="rounded-xl border border-dashed bg-card p-10 text-center">
                        <div className="mx-auto mb-4 flex size-14 items-center justify-center rounded-2xl bg-muted">
                            <Server className="size-7 text-muted-foreground" />
                        </div>
                        <p className="font-medium">{t("No servers yet")}</p>
                        <p className="mx-auto mt-1 max-w-sm text-sm text-muted-foreground">
                            {t(
                                "Add your first server. It takes less than a minute.",
                            )}
                        </p>
                        {canManage && (
                            <Button asChild className="mt-4">
                                <Link href={ServerController.create()}>
                                    <Plus className="size-4" />
                                    {t("Add server")}
                                </Link>
                            </Button>
                        )}
                    </div>
                ) : (
                    <>
                        {categories.length > 0 && (
                            <div className="flex flex-wrap gap-2">
                                {[
                                    { key: ALL, label: t("All"), color: null },
                                    ...categories.map((c) => ({
                                        key: String(c.id),
                                        label: c.name,
                                        color: c.color,
                                    })),
                                    {
                                        key: NONE,
                                        label: t("No category"),
                                        color: null,
                                    },
                                ].map((chip) => (
                                    <button
                                        key={chip.key}
                                        type="button"
                                        onClick={() => setFilter(chip.key)}
                                        className={cn(
                                            "inline-flex items-center gap-2 rounded-full border px-3 py-1 text-sm transition-colors",
                                            filter === chip.key
                                                ? "border-primary bg-primary/10 font-medium"
                                                : "text-muted-foreground hover:bg-muted",
                                        )}
                                    >
                                        {chip.color && (
                                            <span
                                                className={cn(
                                                    "size-2 rounded-full",
                                                    dotClass(chip.color),
                                                )}
                                            />
                                        )}
                                        {chip.label}
                                    </button>
                                ))}
                            </div>
                        )}

                        <div className="overflow-hidden rounded-xl border bg-card shadow-xs">
                            <div
                                className={cn(
                                    "hidden border-b px-4 py-2 text-xs font-medium text-muted-foreground",
                                    columns,
                                )}
                                aria-hidden
                            >
                                <span>{t("Server")}</span>
                                <span className="text-right">CPU</span>
                                <span className="text-right">RAM</span>
                                <span className="text-right">{t("Disk")}</span>
                                <span className="hidden xl:block">
                                    {t("Access")}
                                </span>
                                <span className="hidden xl:block">
                                    {t("Last report")}
                                </span>
                                <span />
                            </div>
                            {groups.map((group) => (
                                <section key={group.key}>
                                    <h2 className="flex items-center gap-2 border-y bg-muted px-4 py-2 text-sm font-semibold first:border-t-0">
                                        <span
                                            className={cn(
                                                "size-2.5 rounded-sm",
                                                group.category
                                                    ? dotClass(
                                                          group.category.color,
                                                      )
                                                    : "bg-zinc-400",
                                            )}
                                        />
                                        {group.category?.name ??
                                            t("No category")}
                                        <span className="text-xs font-normal text-muted-foreground">
                                            {group.items.length}
                                        </span>
                                    </h2>
                                    <ul className="divide-y">
                                        {group.items.map((server) => (
                                            <ServerRow
                                                key={server.id}
                                                server={server}
                                                canManage={canManage}
                                            />
                                        ))}
                                    </ul>
                                </section>
                            ))}
                        </div>
                    </>
                )}
            </div>
        </>
    );
}

Servers.layout = {
    breadcrumbs: [{ title: "Servers", href: index() }],
};
