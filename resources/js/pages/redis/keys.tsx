import { Head, Link, router } from "@inertiajs/react";
import {
    ChevronDown,
    Database,
    Keyboard,
    List,
    ListTree,
    Plus,
    RefreshCw,
    Search,
    Server,
    Trash2,
    X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { KeyEditor } from "@/components/redis/key-editor";
import { KeyList } from "@/components/redis/key-list";
import {
    buildTree,
    type KeyDetail,
    type KeyRow,
    type Limits,
    type TreeNode,
} from "@/components/redis/key-types";
import {
    PromptDialog,
    type PromptRequest,
} from "@/components/server-tools/prompt-dialog";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useTranslation } from "@/hooks/use-translation";
import { formatBytes } from "@/lib/dashboard";
import { errorMessage, serverRequest } from "@/lib/server-api";
import { cn } from "@/lib/utils";
import { index as redisIndex, show as redisShow } from "@/routes/redis";
import { destroy as destroyKey, rename as renameKey } from "@/routes/redis/key";
import {
    destroy as destroyKeys,
    index as keysIndex,
} from "@/routes/redis/keys";

type ServerInfo = {
    id: number;
    name: string;
    address: string;
    status: string;
    version: string | null;
    cluster: boolean;
    used_memory: number | null;
};

type ServerChoice = {
    id: number;
    name: string;
    address: string;
    status: string;
    cluster: boolean;
};

type Props = {
    server: ServerInfo;
    servers: ServerChoice[];
    canManage: boolean;
    database: number;
    limits: Limits;
};

type ScanAnswer = {
    keys: KeyRow[];
    cursor: string | null;
    cluster: boolean;
    skipped: number;
    databases: { database: number; keys: number }[];
    total: number | null;
};

const FILTER_TYPES = ["string", "hash", "list", "set", "zset", "stream"];

const WIDTH_STORAGE = "redis.keys.width";
const VIEW_STORAGE = "redis.keys.tree";

function stored(name: string): string | null {
    try {
        return window.localStorage.getItem(name);
    } catch {
        return null;
    }
}

function store(name: string, value: string): void {
    try {
        window.localStorage.setItem(name, value);
    } catch {
        // Private mode: the choice is only kept for this visit.
    }
}

function isTyping(target: EventTarget | null): boolean {
    const element = target as HTMLElement | null;

    return (
        !!element &&
        (element.isContentEditable ||
            ["INPUT", "TEXTAREA", "SELECT"].includes(element.tagName))
    );
}

export default function RedisKeys({
    server,
    servers,
    canManage,
    database: initialDatabase,
    limits,
}: Props) {
    const { t, locale } = useTranslation();

    const [database, setDatabase] = useState(initialDatabase);
    const [search, setSearch] = useState("");
    const [type, setType] = useState("");
    const [rows, setRows] = useState<KeyRow[]>([]);
    const [cursor, setCursor] = useState<string | null>(null);
    const [total, setTotal] = useState<number | null>(null);
    const [databases, setDatabases] = useState<
        { database: number; keys: number }[]
    >([]);
    const [cluster, setCluster] = useState(server.cluster);
    const [skipped, setSkipped] = useState(0);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [tree, setTree] = useState(() => stored(VIEW_STORAGE) === "1");
    const [openFolders, setOpenFolders] = useState<Set<string>>(new Set());
    const [checked, setChecked] = useState<Set<string>>(new Set());
    const [anchor, setAnchor] = useState<string | null>(null);

    /** The open key; null with `creating` for a new one. */
    const [active, setActive] = useState<string | null>(null);
    const [creating, setCreating] = useState(false);
    const [dirty, setDirty] = useState(false);
    const [prompt, setPrompt] = useState<PromptRequest | null>(null);
    const [width, setWidth] = useState(
        () => Number(stored(WIDTH_STORAGE)) || 440,
    );

    const requestId = useRef(0);
    const searchInput = useRef<HTMLInputElement>(null);
    const firstSearch = useRef(true);

    const load = useCallback(
        async (next: string | null) => {
            const id = ++requestId.current;

            setLoading(true);
            setError(null);

            const query: Record<string, string | number> = {};

            if (search.trim() !== "") {
                query.search = search.trim();
            }

            if (type !== "") {
                query.type = type;
            }

            if (next !== null) {
                query.cursor = next;
            }

            if (database !== 0) {
                query.database = database;
            }

            try {
                const answer = await serverRequest<ScanAnswer>(
                    keysIndex(server.id, { query }),
                );

                if (id !== requestId.current) {
                    return;
                }

                setRows((current) => {
                    if (next === null) {
                        return answer.keys;
                    }

                    const known = new Set(current.map((row) => row.key));

                    return [
                        ...current,
                        ...answer.keys.filter((row) => !known.has(row.key)),
                    ];
                });
                setCursor(answer.cursor);
                setCluster(answer.cluster);
                setSkipped(
                    (value) => (next === null ? 0 : value) + answer.skipped,
                );

                if (answer.total !== null) {
                    setTotal(answer.total);
                }

                if (answer.databases.length > 0) {
                    setDatabases(answer.databases);
                }
            } catch (caught) {
                if (id === requestId.current) {
                    setError(errorMessage(caught));
                }
            } finally {
                if (id === requestId.current) {
                    setLoading(false);
                }
            }
        },
        [server.id, search, type, database],
    );

    const reload = useCallback(() => {
        setChecked(new Set());
        void load(null);
    }, [load]);

    // Type and database apply at once, the search text after a short pause in typing.
    useEffect(() => {
        if (firstSearch.current) {
            firstSearch.current = false;
            reload();

            return;
        }

        const timer = window.setTimeout(reload, 300);

        return () => window.clearTimeout(timer);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [search]);

    useEffect(() => {
        if (!firstSearch.current) {
            reload();
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [type, database]);

    const loadMore = useCallback(() => {
        if (cursor !== null && !loading) {
            void load(cursor);
        }
    }, [cursor, loading, load]);

    const nodes: TreeNode[] = useMemo(() => {
        if (tree) {
            return buildTree(rows, openFolders);
        }

        return rows.map((row) => ({
            id: row.key,
            label: row.key,
            depth: 0,
            folder: false,
            count: 1,
            row,
        }));
    }, [rows, tree, openFolders]);

    const visibleKeys = useMemo(
        () => nodes.filter((node) => !node.folder).map((node) => node.id),
        [nodes],
    );

    const leave = useCallback(
        () => !dirty || window.confirm(t("Discard the unsaved changes?")),
        [dirty, t],
    );

    const openKey = useCallback(
        (key: string) => {
            if (key === active && !creating) {
                return;
            }

            if (!leave()) {
                return;
            }

            setCreating(false);
            setActive(key);
            setAnchor(key);
        },
        [active, creating, leave],
    );

    const startNew = useCallback(() => {
        if (!canManage || !leave()) {
            return;
        }

        setActive(null);
        setCreating(true);
    }, [canManage, leave]);

    const check = useCallback(
        (key: string, value: boolean, range: boolean) => {
            setChecked((current) => {
                const next = new Set(current);
                const keys =
                    range && anchor !== null && visibleKeys.includes(anchor)
                        ? visibleKeys.slice(
                              Math.min(
                                  visibleKeys.indexOf(anchor),
                                  visibleKeys.indexOf(key),
                              ),
                              Math.max(
                                  visibleKeys.indexOf(anchor),
                                  visibleKeys.indexOf(key),
                              ) + 1,
                          )
                        : [key];

                keys.forEach((item) =>
                    value ? next.add(item) : next.delete(item),
                );

                return next;
            });
            setAnchor(key);
        },
        [anchor, visibleKeys],
    );

    const deleteKeys = useCallback(
        async (keys: string[]) => {
            if (keys.length === 0) {
                return;
            }

            const question =
                keys.length === 1
                    ? t("Delete the key :key? This cannot be undone.", {
                          key: keys[0],
                      })
                    : t("Delete :count keys? This cannot be undone.", {
                          count: keys.length,
                      });

            if (!window.confirm(question)) {
                return;
            }

            try {
                if (keys.length === 1) {
                    await serverRequest(destroyKey(server.id), {
                        key: keys[0],
                        database,
                    });
                } else {
                    for (let i = 0; i < keys.length; i += limits.bulk) {
                        await serverRequest(destroyKeys(server.id), {
                            keys: keys.slice(i, i + limits.bulk),
                            database,
                        });
                    }
                }

                const gone = new Set(keys);

                setRows((current) =>
                    current.filter((row) => !gone.has(row.key)),
                );
                setChecked(
                    (current) =>
                        new Set([...current].filter((key) => !gone.has(key))),
                );
                setTotal((value) =>
                    value === null ? value : Math.max(0, value - keys.length),
                );

                if (active !== null && gone.has(active)) {
                    setDirty(false);
                    setActive(null);
                }

                toast.success(
                    keys.length === 1
                        ? t("Key deleted.")
                        : t(":count keys deleted.", { count: keys.length }),
                );
            } catch (caught) {
                toast.error(errorMessage(caught));
            }
        },
        [server.id, database, limits.bulk, active, t],
    );

    const askRename = useCallback(
        (key: string) => {
            setPrompt({
                title: t("Rename key"),
                description: cluster
                    ? t(
                          "In a cluster a key that moves to another slot is copied there and removed here.",
                      )
                    : undefined,
                label: t("New name"),
                value: key,
                confirm: t("Rename"),
                onSubmit: async (newKey) => {
                    if (newKey === key) {
                        return true;
                    }

                    try {
                        const answer = await serverRequest<{ key: KeyDetail }>(
                            renameKey(server.id),
                            { key, new_key: newKey, database },
                        );

                        setRows((current) =>
                            current.map((row) =>
                                row.key === key
                                    ? {
                                          key: answer.key.key,
                                          type: answer.key.type,
                                          ttl: answer.key.ttl,
                                      }
                                    : row,
                            ),
                        );
                        setDirty(false);
                        setActive(answer.key.key);
                        toast.success(t("Key renamed."));

                        return true;
                    } catch (caught) {
                        toast.error(errorMessage(caught));

                        return false;
                    }
                },
            });
        },
        [server.id, database, cluster, t],
    );

    const onSaved = useCallback((detail: KeyDetail, created: boolean) => {
        const row = { key: detail.key, type: detail.type, ttl: detail.ttl };

        setRows((current) =>
            current.some((item) => item.key === detail.key)
                ? current.map((item) => (item.key === detail.key ? row : item))
                : [row, ...current],
        );

        if (created) {
            setTotal((value) => (value === null ? value : value + 1));
            setDirty(false);
            setCreating(false);
            setActive(detail.key);
        }
    }, []);

    const onMissing = useCallback(
        (key: string) => {
            setRows((current) => current.filter((row) => row.key !== key));
            toast.error(t("The key no longer exists."));
        },
        [t],
    );

    // Keyboard: / search, ↑↓ move, n new key, r refresh, Delete removes, Esc clears the selection.
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (
                prompt !== null ||
                event.metaKey ||
                event.ctrlKey ||
                event.altKey
            ) {
                return;
            }

            if (isTyping(event.target)) {
                if (
                    event.key === "Escape" &&
                    event.target === searchInput.current
                ) {
                    searchInput.current?.blur();
                }

                if (
                    (event.key === "ArrowDown" || event.key === "Enter") &&
                    event.target === searchInput.current &&
                    visibleKeys.length > 0
                ) {
                    event.preventDefault();
                    searchInput.current?.blur();
                    openKey(visibleKeys[0]);
                }

                return;
            }

            if (document.querySelector('[role="dialog"], [role="menu"]')) {
                return;
            }

            const position = active !== null ? visibleKeys.indexOf(active) : -1;

            switch (event.key) {
                case "/":
                    event.preventDefault();
                    searchInput.current?.focus();
                    searchInput.current?.select();
                    break;
                case "ArrowDown":
                case "j":
                    event.preventDefault();

                    if (position + 1 < visibleKeys.length) {
                        openKey(visibleKeys[position + 1]);
                    } else {
                        loadMore();
                    }

                    break;
                case "ArrowUp":
                case "k":
                    event.preventDefault();

                    if (position > 0) {
                        openKey(visibleKeys[position - 1]);
                    }

                    break;
                case "n":
                    event.preventDefault();
                    startNew();
                    break;
                case "r":
                    event.preventDefault();
                    reload();
                    break;
                case "x":
                    if (active !== null) {
                        check(active, !checked.has(active), false);
                    }

                    break;
                case "Delete":
                case "Backspace":
                    if (canManage) {
                        event.preventDefault();
                        void deleteKeys(
                            checked.size > 0
                                ? [...checked]
                                : active !== null
                                  ? [active]
                                  : [],
                        );
                    }

                    break;
                case "Escape":
                    setChecked(new Set());
                    break;
            }
        };

        window.addEventListener("keydown", onKey);

        return () => window.removeEventListener("keydown", onKey);
    }, [
        prompt,
        visibleKeys,
        active,
        checked,
        canManage,
        openKey,
        startNew,
        reload,
        loadMore,
        check,
        deleteKeys,
    ]);

    // Warn before leaving the page with unsaved changes.
    useEffect(() => {
        if (!dirty) {
            return;
        }

        const onLeave = (event: BeforeUnloadEvent) => event.preventDefault();

        window.addEventListener("beforeunload", onLeave);

        return () => window.removeEventListener("beforeunload", onLeave);
    }, [dirty]);

    const startResize = (event: React.PointerEvent) => {
        event.preventDefault();
        const startX = event.clientX;
        const startWidth = width;
        let latest = startWidth;

        const move = (moveEvent: PointerEvent) => {
            latest = Math.min(
                900,
                Math.max(280, startWidth + moveEvent.clientX - startX),
            );
            setWidth(latest);
        };
        const up = () => {
            window.removeEventListener("pointermove", move);
            window.removeEventListener("pointerup", up);
            store(WIDTH_STORAGE, String(latest));
        };

        window.addEventListener("pointermove", move);
        window.addEventListener("pointerup", up);
    };

    const allChecked =
        visibleKeys.length > 0 && visibleKeys.every((key) => checked.has(key));
    const editorOpen = creating || active !== null;

    return (
        <>
            <Head title={t("Keys of :server", { server: server.name })} />

            <div className="flex w-full min-w-0 flex-col gap-3 p-3 md:p-4 lg:h-[calc(100svh-4rem-var(--server-header-height,0px))] lg:overflow-hidden">
                {/* Toolbar */}
                <div className="flex flex-wrap items-center gap-2">
                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="outline"
                                className="h-10 max-w-full justify-start gap-2 px-3"
                            >
                                <Server className="size-4 shrink-0 text-muted-foreground" />
                                <span className="truncate font-semibold">
                                    {server.name}
                                </span>
                                <span className="hidden truncate font-mono text-xs text-muted-foreground sm:inline">
                                    {server.address}
                                </span>
                                <ChevronDown className="size-4 shrink-0 text-muted-foreground" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent align="start" className="w-80">
                            <DropdownMenuLabel>
                                {t("Redis servers")}
                            </DropdownMenuLabel>
                            {servers.map((item) => (
                                <DropdownMenuItem key={item.id} asChild>
                                    <Link
                                        href={redisShow(item.id)}
                                        className={cn(
                                            item.id === server.id && "bg-muted",
                                        )}
                                    >
                                        <span
                                            className={cn(
                                                "size-2 shrink-0 rounded-full",
                                                item.status === "online"
                                                    ? "bg-emerald-500"
                                                    : item.status === "offline"
                                                      ? "bg-red-500"
                                                      : "bg-zinc-400",
                                            )}
                                        />
                                        <span className="min-w-0 flex-1 truncate">
                                            {item.name}
                                        </span>
                                        {item.cluster && (
                                            <span className="rounded-full bg-muted px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                                                cluster
                                            </span>
                                        )}
                                        <span className="font-mono text-xs text-muted-foreground">
                                            {item.address}
                                        </span>
                                    </Link>
                                </DropdownMenuItem>
                            ))}
                            <DropdownMenuSeparator />
                            <DropdownMenuItem asChild>
                                <Link href={redisIndex()}>
                                    {t("Back to the Redis overview")}
                                </Link>
                            </DropdownMenuItem>
                        </DropdownMenuContent>
                    </DropdownMenu>

                    {!cluster && (
                        <DropdownMenu>
                            <DropdownMenuTrigger asChild>
                                <Button
                                    variant="outline"
                                    className="h-10 gap-2 px-3 font-mono"
                                    data-test="redis-database"
                                >
                                    <Database className="size-4 text-muted-foreground" />
                                    db{database}
                                    <ChevronDown className="size-4 text-muted-foreground" />
                                </Button>
                            </DropdownMenuTrigger>
                            <DropdownMenuContent align="start" className="w-48">
                                <DropdownMenuLabel>
                                    {t("Database")}
                                </DropdownMenuLabel>
                                {(databases.length > 0
                                    ? databases
                                    : [{ database, keys: total ?? 0 }]
                                ).map((item) => (
                                    <DropdownMenuItem
                                        key={item.database}
                                        className="font-mono"
                                        onSelect={() => {
                                            if (
                                                item.database !== database &&
                                                leave()
                                            ) {
                                                setDirty(false);
                                                setActive(null);
                                                setCreating(false);
                                                setDatabase(item.database);
                                            }
                                        }}
                                    >
                                        <span className="flex-1">
                                            db{item.database}
                                        </span>
                                        <span className="text-xs text-muted-foreground tabular-nums">
                                            {item.keys.toLocaleString(locale)}
                                        </span>
                                    </DropdownMenuItem>
                                ))}
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                    onSelect={() =>
                                        setPrompt({
                                            title: t("Open database"),
                                            label: t("Database number"),
                                            value: String(database),
                                            confirm: t("Open"),
                                            onSubmit: async (value) => {
                                                const number = Number(value);

                                                if (
                                                    !Number.isInteger(number) ||
                                                    number < 0 ||
                                                    number > 255
                                                ) {
                                                    toast.error(
                                                        t(
                                                            "Enter a number from 0 to 255.",
                                                        ),
                                                    );

                                                    return false;
                                                }

                                                if (leave()) {
                                                    setDirty(false);
                                                    setActive(null);
                                                    setDatabase(number);
                                                }

                                                return true;
                                            },
                                        })
                                    }
                                >
                                    {t("Other database…")}
                                </DropdownMenuItem>
                            </DropdownMenuContent>
                        </DropdownMenu>
                    )}

                    <div className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
                        {server.version && (
                            <span className="rounded-md bg-muted px-2 py-1">
                                Redis {server.version}
                            </span>
                        )}
                        {cluster && (
                            <span className="rounded-md bg-violet-500/10 px-2 py-1 text-violet-700 dark:text-violet-300">
                                {t("Redis Cluster")}
                            </span>
                        )}
                        {total !== null && (
                            <span className="rounded-md bg-muted px-2 py-1 tabular-nums">
                                {t(":count keys", {
                                    count: total.toLocaleString(locale),
                                })}
                            </span>
                        )}
                        {server.used_memory !== null && (
                            <span className="rounded-md bg-muted px-2 py-1 tabular-nums">
                                {formatBytes(server.used_memory)}
                            </span>
                        )}
                    </div>

                    <span className="flex-1" />

                    <DropdownMenu>
                        <DropdownMenuTrigger asChild>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="hidden size-10 md:inline-flex"
                                title={t("Keyboard shortcuts")}
                            >
                                <Keyboard className="size-4" />
                            </Button>
                        </DropdownMenuTrigger>
                        <DropdownMenuContent
                            align="end"
                            className="w-72 p-3 text-sm"
                        >
                            <p className="mb-2 font-medium">
                                {t("Keyboard shortcuts")}
                            </p>
                            <dl className="grid grid-cols-[auto_1fr] gap-x-3 gap-y-1.5">
                                {[
                                    ["/", t("Search")],
                                    ["↑ ↓", t("Previous / next key")],
                                    ["n", t("New key")],
                                    ["⌘S", t("Save")],
                                    ["x", t("Select the key")],
                                    ["⇧ click", t("Select a range")],
                                    ["Del", t("Delete")],
                                    ["r", t("Refresh")],
                                    ["Esc", t("Clear the selection")],
                                ].map(([shortcut, label]) => (
                                    <div key={shortcut} className="contents">
                                        <dt>
                                            <kbd className="rounded border bg-muted px-1.5 py-0.5 font-mono text-xs">
                                                {shortcut}
                                            </kbd>
                                        </dt>
                                        <dd className="text-muted-foreground">
                                            {label}
                                        </dd>
                                    </div>
                                ))}
                            </dl>
                        </DropdownMenuContent>
                    </DropdownMenu>
                    <Button
                        variant="outline"
                        className="h-10"
                        onClick={reload}
                        disabled={loading}
                    >
                        <RefreshCw
                            className={cn("size-4", loading && "animate-spin")}
                        />
                        <span className="hidden sm:inline">{t("Refresh")}</span>
                    </Button>
                    {canManage && (
                        <Button className="h-10" onClick={startNew}>
                            <Plus className="size-4" />
                            {t("New key")}
                        </Button>
                    )}
                </div>

                {/* Panes */}
                <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-xl border bg-card shadow-xs lg:flex-row">
                    <section
                        className={cn(
                            "flex min-h-[28rem] min-w-0 flex-col border-b lg:min-h-0 lg:w-[var(--list-width)] lg:shrink-0 lg:border-r lg:border-b-0",
                            editorOpen && "max-lg:hidden",
                        )}
                        style={
                            {
                                "--list-width": `${width}px`,
                            } as React.CSSProperties
                        }
                    >
                        <div className="space-y-2 border-b p-3">
                            <div className="relative">
                                <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" />
                                <Input
                                    ref={searchInput}
                                    value={search}
                                    onChange={(event) =>
                                        setSearch(event.target.value)
                                    }
                                    placeholder={t(
                                        "Search keys: text, or a pattern like user:*:session",
                                    )}
                                    aria-label={t("Search keys")}
                                    className="h-10 pr-16 pl-9 font-mono text-sm"
                                />
                                {search !== "" ? (
                                    <button
                                        type="button"
                                        className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-1 text-muted-foreground hover:bg-muted"
                                        onClick={() => setSearch("")}
                                        aria-label={t("Clear")}
                                    >
                                        <X className="size-4" />
                                    </button>
                                ) : (
                                    <kbd className="pointer-events-none absolute top-1/2 right-3 -translate-y-1/2 rounded border bg-muted px-1.5 font-mono text-[11px] text-muted-foreground">
                                        /
                                    </kbd>
                                )}
                            </div>

                            <div className="flex flex-wrap items-center gap-1">
                                {["", ...FILTER_TYPES].map((item) => (
                                    <button
                                        key={item || "all"}
                                        type="button"
                                        onClick={() => setType(item)}
                                        className={cn(
                                            "rounded-md px-2 py-1 font-mono text-[11px] transition-colors",
                                            type === item
                                                ? "bg-primary text-primary-foreground"
                                                : "text-muted-foreground hover:bg-muted hover:text-foreground",
                                        )}
                                    >
                                        {item === "" ? t("All types") : item}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <div className="flex h-9 items-center gap-2 border-b px-3 text-xs text-muted-foreground">
                            <Checkbox
                                checked={
                                    allChecked
                                        ? true
                                        : checked.size > 0
                                          ? "indeterminate"
                                          : false
                                }
                                onCheckedChange={(value) =>
                                    setChecked(
                                        value === true
                                            ? new Set(visibleKeys)
                                            : new Set(),
                                    )
                                }
                                aria-label={t("Select all loaded keys")}
                                disabled={
                                    !canManage || visibleKeys.length === 0
                                }
                            />
                            <span className="min-w-0 flex-1 truncate tabular-nums">
                                {total !== null && search === "" && type === ""
                                    ? t(":shown of :total loaded", {
                                          shown: rows.length.toLocaleString(
                                              locale,
                                          ),
                                          total: total.toLocaleString(locale),
                                      })
                                    : t(":count found", {
                                          count: rows.length.toLocaleString(
                                              locale,
                                          ),
                                      }) + (cursor !== null ? "+" : "")}
                            </span>
                            {loading && <Spinner className="size-3.5" />}
                            <div className="flex rounded-md border p-0.5">
                                <button
                                    type="button"
                                    className={cn(
                                        "rounded p-1",
                                        !tree && "bg-muted text-foreground",
                                    )}
                                    onClick={() => {
                                        setTree(false);
                                        store(VIEW_STORAGE, "0");
                                    }}
                                    title={t("List")}
                                    aria-pressed={!tree}
                                >
                                    <List className="size-3.5" />
                                </button>
                                <button
                                    type="button"
                                    className={cn(
                                        "rounded p-1",
                                        tree && "bg-muted text-foreground",
                                    )}
                                    onClick={() => {
                                        setTree(true);
                                        store(VIEW_STORAGE, "1");
                                    }}
                                    title={t('Tree by ":"')}
                                    aria-pressed={tree}
                                >
                                    <ListTree className="size-3.5" />
                                </button>
                            </div>
                        </div>

                        {checked.size > 0 && (
                            <div className="flex items-center gap-2 border-b bg-primary/5 px-3 py-1.5 text-sm">
                                <span className="font-medium">
                                    {t(":count selected", {
                                        count: checked.size,
                                    })}
                                </span>
                                <span className="flex-1" />
                                {canManage && (
                                    <Button
                                        variant="destructive"
                                        size="sm"
                                        className="h-7"
                                        onClick={() =>
                                            void deleteKeys([...checked])
                                        }
                                    >
                                        <Trash2 className="size-3.5" />
                                        {t("Delete")}
                                    </Button>
                                )}
                                <Button
                                    variant="ghost"
                                    size="sm"
                                    className="h-7"
                                    onClick={() => setChecked(new Set())}
                                >
                                    <X className="size-3.5" />
                                </Button>
                            </div>
                        )}

                        {error && (
                            <div className="m-3 rounded-lg bg-red-500/10 p-3 text-sm text-red-700 dark:text-red-300">
                                <p>{error}</p>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="mt-2"
                                    onClick={reload}
                                >
                                    {t("Try again")}
                                </Button>
                            </div>
                        )}

                        <KeyList
                            nodes={nodes}
                            tree={tree}
                            search={search}
                            active={creating ? null : active}
                            checked={checked}
                            selecting={checked.size > 0}
                            loading={loading}
                            hasMore={cursor !== null}
                            onOpen={openKey}
                            onToggleFolder={(prefix) =>
                                setOpenFolders((current) => {
                                    const next = new Set(current);

                                    if (next.has(prefix)) {
                                        next.delete(prefix);
                                    } else {
                                        next.add(prefix);
                                    }

                                    return next;
                                })
                            }
                            onFilterFolder={(prefix) => setSearch(prefix + "*")}
                            onCheck={check}
                            onLoadMore={loadMore}
                        />

                        {skipped > 0 && (
                            <p className="border-t px-3 py-1.5 text-xs text-muted-foreground">
                                {t(
                                    ":count keys with binary names are not shown.",
                                    { count: skipped },
                                )}
                            </p>
                        )}
                    </section>

                    <div
                        className="hidden w-1.5 shrink-0 cursor-col-resize bg-transparent transition-colors hover:bg-primary/20 active:bg-primary/30 lg:block"
                        onPointerDown={startResize}
                        onDoubleClick={() => {
                            setWidth(440);
                            store(WIDTH_STORAGE, "440");
                        }}
                        role="separator"
                        aria-orientation="vertical"
                        title={t("Drag to resize")}
                    />

                    <section
                        className={cn(
                            "flex min-h-[32rem] min-w-0 flex-1 flex-col lg:min-h-0",
                            !editorOpen && "max-lg:hidden",
                        )}
                    >
                        {editorOpen && (
                            <button
                                type="button"
                                className="flex items-center gap-1 border-b px-4 py-2 text-left text-sm text-muted-foreground lg:hidden"
                                onClick={() => {
                                    if (leave()) {
                                        setDirty(false);
                                        setActive(null);
                                        setCreating(false);
                                    }
                                }}
                            >
                                ← {t("Back to the keys")}
                            </button>
                        )}
                        {editorOpen ? (
                            <KeyEditor
                                key={`${database}:${creating ? "\u0000new" : active}`}
                                serverId={server.id}
                                database={database}
                                keyName={creating ? null : active}
                                canManage={canManage}
                                limits={limits}
                                onSaved={onSaved}
                                onDelete={(key) => void deleteKeys([key])}
                                onRename={askRename}
                                onDirtyChange={setDirty}
                                onMissing={onMissing}
                            />
                        ) : (
                            <div className="flex flex-1 flex-col items-center justify-center gap-3 p-8 text-center text-sm text-muted-foreground">
                                <div className="flex size-14 items-center justify-center rounded-2xl bg-muted">
                                    <Search className="size-6" />
                                </div>
                                <p className="font-medium text-foreground">
                                    {t("Choose a key to see its value.")}
                                </p>
                                <p className="max-w-sm">
                                    {t(
                                        "Use ↑ and ↓ to move between keys, / to search and n for a new key.",
                                    )}
                                </p>
                            </div>
                        )}
                    </section>
                </div>
            </div>

            {prompt && (
                <PromptDialog
                    request={prompt}
                    onClose={() => setPrompt(null)}
                />
            )}
        </>
    );
}

RedisKeys.layout = {
    breadcrumbs: [{ title: "Redis", href: redisIndex() }],
};
