import {
    AlertTriangle,
    Braces,
    Check,
    Clock,
    Copy,
    Minimize2,
    Pencil,
    Plus,
    RefreshCw,
    RotateCcw,
    Save,
    Search,
    Trash2,
    WrapText,
    X,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";
import { useTranslation } from "@/hooks/use-translation";
import { formatBytes } from "@/lib/dashboard";
import { errorMessage, serverRequest } from "@/lib/server-api";
import { cn } from "@/lib/utils";
import {
    show as showKey,
    store as storeKey,
    ttl as ttlRoute,
    update as updateKey,
} from "@/routes/redis/key";
import {
    countdown,
    draftOf,
    emptyDraft,
    KEY_TYPES,
    newRow,
    parseJson,
    sameDraft,
    typeTone,
    valueOf,
    type Draft,
    type KeyDetail,
    type KeyType,
    type Limits,
    type Row,
} from "./key-types";

export function TypeBadge({
    type,
    className,
}: {
    type: string;
    className?: string;
}) {
    return (
        <span
            className={cn(
                "inline-flex w-12 shrink-0 justify-center rounded px-1 py-0.5 font-mono text-[10px] font-semibold uppercase ring-1 ring-inset",
                typeTone[type] ?? "bg-muted text-muted-foreground ring-border",
                className,
            )}
        >
            {type}
        </span>
    );
}

type Props = {
    serverId: number;
    database: number;
    /** The key that is open, or null for a new key. */
    keyName: string | null;
    canManage: boolean;
    limits: Limits;
    onSaved: (detail: KeyDetail, created: boolean) => void;
    onDelete: (key: string) => void;
    onRename: (key: string) => void;
    onDirtyChange: (dirty: boolean) => void;
    onMissing: (key: string) => void;
};

const TTL_PRESETS: [string, number][] = [
    ["1 min", 60],
    ["10 min", 600],
    ["1 h", 3600],
    ["1 d", 86400],
    ["7 d", 604800],
    ["30 d", 2592000],
];

const textAreaClass =
    "w-full resize-none rounded-md border border-input bg-transparent font-mono text-[13px] leading-relaxed outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 read-only:bg-muted/30";

export function KeyEditor({
    serverId,
    database,
    keyName,
    canManage,
    limits,
    onSaved,
    onDelete,
    onRename,
    onDirtyChange,
    onMissing,
}: Props) {
    const { t, locale } = useTranslation();
    const isNew = keyName === null;

    const [detail, setDetail] = useState<KeyDetail | null>(null);
    const [original, setOriginal] = useState<Draft | null>(null);
    const [draft, setDraft] = useState<Draft | null>(
        isNew ? emptyDraft() : null,
    );
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [saving, setSaving] = useState(false);
    const [wrap, setWrap] = useState(true);
    const [filter, setFilter] = useState("");
    const [loadedAt, setLoadedAt] = useState(() => Date.now());
    const [now, setNow] = useState(() => Date.now());
    const [ttlOpen, setTtlOpen] = useState(false);
    const [ttlInput, setTtlInput] = useState("");
    const requestId = useRef(0);
    const nameInput = useRef<HTMLInputElement>(null);

    const editable = canManage && (isNew || (detail?.editable ?? false));
    const dirty = isNew
        ? draft !== null &&
          (draft.key !== "" || !sameDraft(draft, emptyDraft(draft.type)))
        : !sameDraft(draft, original);

    useEffect(() => onDirtyChange(dirty), [dirty, onDirtyChange]);

    const load = useCallback(async () => {
        if (keyName === null) {
            return;
        }

        const id = ++requestId.current;

        setLoading(true);
        setError(null);

        try {
            const answer = await serverRequest<{ key: KeyDetail }>(
                showKey(serverId, { query: { key: keyName, database } }),
            );

            if (id !== requestId.current) {
                return;
            }

            const prepared = draftOf(answer.key);

            setDetail(answer.key);
            setOriginal(prepared);
            setDraft(prepared);
            setLoadedAt(Date.now());
        } catch (caught) {
            if (id !== requestId.current) {
                return;
            }

            if ((caught as { status?: number }).status === 404) {
                onMissing(keyName);
            }

            setError(errorMessage(caught));
        } finally {
            if (id === requestId.current) {
                setLoading(false);
            }
        }
    }, [keyName, serverId, database, onMissing]);

    useEffect(() => {
        setFilter("");
        setTtlOpen(false);

        if (keyName === null) {
            requestId.current++;
            setDetail(null);
            setOriginal(null);
            setDraft(emptyDraft());
            setError(null);
            setLoading(false);
            setTimeout(() => nameInput.current?.focus(), 0);

            return;
        }

        void load();
    }, [keyName, load]);

    // A ticking clock for the time to live.
    useEffect(() => {
        if (detail?.ttl === null || detail === null) {
            return;
        }

        const timer = window.setInterval(() => setNow(Date.now()), 1000);

        return () => window.clearInterval(timer);
    }, [detail]);

    const ttlLeft =
        detail?.ttl != null
            ? Math.max(0, detail.ttl - Math.floor((now - loadedAt) / 1000))
            : null;

    const save = useCallback(async () => {
        if (!draft || !editable || saving || (!dirty && !isNew)) {
            return;
        }

        if (draft.key === "") {
            nameInput.current?.focus();

            return;
        }

        setSaving(true);

        try {
            const payload = {
                key: draft.key,
                type: draft.type,
                // An existing key keeps its time to live, counted down, unless it was changed here.
                ttl:
                    draft.ttl.trim() === ""
                        ? null
                        : draft.ttl.trim() === original?.ttl.trim() &&
                            ttlLeft !== null
                          ? Math.max(1, ttlLeft)
                          : Number(draft.ttl),
                value: valueOf(draft),
                database,
            };
            const answer = await serverRequest<{ key: KeyDetail }>(
                isNew ? storeKey(serverId) : updateKey(serverId),
                payload,
            );
            const prepared = draftOf(answer.key);

            setDetail(answer.key);
            setOriginal(prepared);
            setDraft(prepared);
            setLoadedAt(Date.now());
            toast.success(
                isNew
                    ? t("Key :key created.", { key: answer.key.key })
                    : t("Saved."),
            );
            onSaved(answer.key, isNew);
        } catch (caught) {
            toast.error(errorMessage(caught));
        } finally {
            setSaving(false);
        }
    }, [
        draft,
        editable,
        saving,
        dirty,
        isNew,
        original,
        ttlLeft,
        database,
        serverId,
        t,
        onSaved,
    ]);

    // Cmd/Ctrl+S saves from anywhere on the page.
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => {
            if (
                (event.metaKey || event.ctrlKey) &&
                event.key.toLowerCase() === "s"
            ) {
                event.preventDefault();
                void save();
            }
        };

        window.addEventListener("keydown", onKey);

        return () => window.removeEventListener("keydown", onKey);
    }, [save]);

    const changeTtl = async (ttl: number | null) => {
        if (!detail) {
            return;
        }

        try {
            const answer = await serverRequest<{ key: KeyDetail }>(
                ttlRoute(serverId),
                { key: detail.key, ttl, database },
            );

            setDetail(answer.key);
            setLoadedAt(Date.now());
            const ttlText =
                answer.key.ttl === null ? "" : String(answer.key.ttl);

            setOriginal((current) =>
                current ? { ...current, ttl: ttlText } : current,
            );
            setDraft((current) =>
                current ? { ...current, ttl: ttlText } : current,
            );
            setTtlOpen(false);
            onSaved(answer.key, false);
            toast.success(
                ttl === null
                    ? t("The key no longer expires.")
                    : t("Expiry changed."),
            );
        } catch (caught) {
            toast.error(errorMessage(caught));
        }
    };

    const copy = async (text: string, what: string) => {
        try {
            await navigator.clipboard.writeText(text);
            toast.success(t(":what copied.", { what }));
        } catch {
            toast.error(t("Could not copy."));
        }
    };

    const setRows = (rows: Row[]) =>
        setDraft((current) => (current ? { ...current, rows } : current));

    if (!isNew && loading && !detail) {
        return (
            <div className="flex h-full items-center justify-center gap-2 text-sm text-muted-foreground">
                <Spinner className="size-4" />
                {t("Loading…")}
            </div>
        );
    }

    if (!isNew && error && !detail) {
        return (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center text-sm">
                <AlertTriangle className="size-6 text-amber-500" />
                <p className="max-w-md text-muted-foreground">{error}</p>
                <Button variant="outline" size="sm" onClick={() => void load()}>
                    <RefreshCw className="size-3.5" />
                    {t("Try again")}
                </Button>
            </div>
        );
    }

    if (!draft) {
        return null;
    }

    const type = isNew ? draft.type : ((detail?.type ?? draft.type) as string);
    const collection =
        type !== "string" && (KEY_TYPES as string[]).includes(type);
    const json = type === "string" ? parseJson(draft.text) : null;
    const bytes =
        type === "string" ? new TextEncoder().encode(draft.text).length : 0;

    return (
        <div className="flex h-full min-h-0 flex-col">
            {/* Title */}
            <div className="space-y-3 border-b p-4">
                {isNew ? (
                    <div className="space-y-3">
                        <h2 className="text-base font-semibold">
                            {t("New key")}
                        </h2>
                        <Input
                            ref={nameInput}
                            value={draft.key}
                            onChange={(event) =>
                                setDraft({ ...draft, key: event.target.value })
                            }
                            placeholder={t("Key name, e.g. user:42:profile")}
                            aria-label={t("Key name")}
                            className="h-10 font-mono"
                        />
                        <div
                            className="flex flex-wrap gap-1.5"
                            role="radiogroup"
                            aria-label={t("Type")}
                        >
                            {KEY_TYPES.map((item) => (
                                <button
                                    key={item}
                                    type="button"
                                    role="radio"
                                    aria-checked={draft.type === item}
                                    onClick={() =>
                                        setDraft({
                                            ...draft,
                                            type: item,
                                            rows:
                                                draft.rows.length > 0
                                                    ? draft.rows
                                                    : [newRow()],
                                        })
                                    }
                                    className={cn(
                                        "rounded-md border px-3 py-1.5 font-mono text-xs transition-colors",
                                        draft.type === item
                                            ? "border-primary bg-primary text-primary-foreground"
                                            : "hover:bg-muted",
                                    )}
                                >
                                    {item}
                                </button>
                            ))}
                        </div>
                    </div>
                ) : (
                    detail && (
                        <>
                            <div className="flex items-start gap-3">
                                <TypeBadge
                                    type={detail.type}
                                    className="mt-1"
                                />
                                <h2 className="min-w-0 flex-1 font-mono text-base font-semibold break-all">
                                    {detail.key}
                                </h2>
                                <div className="flex shrink-0 items-center gap-1">
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="size-8"
                                        title={t("Copy name")}
                                        onClick={() =>
                                            void copy(detail.key, t("Name"))
                                        }
                                    >
                                        <Copy className="size-4" />
                                    </Button>
                                    {canManage && (
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="size-8"
                                            title={t("Rename")}
                                            onClick={() => onRename(detail.key)}
                                        >
                                            <Pencil className="size-4" />
                                        </Button>
                                    )}
                                    <Button
                                        variant="ghost"
                                        size="icon"
                                        className="size-8"
                                        title={t("Reload")}
                                        onClick={() => {
                                            if (
                                                !dirty ||
                                                window.confirm(
                                                    t(
                                                        "Discard the unsaved changes?",
                                                    ),
                                                )
                                            ) {
                                                void load();
                                            }
                                        }}
                                        disabled={loading}
                                    >
                                        <RefreshCw
                                            className={cn(
                                                "size-4",
                                                loading && "animate-spin",
                                            )}
                                        />
                                    </Button>
                                    {canManage && (
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="size-8 text-red-600 hover:bg-red-500/10 hover:text-red-600"
                                            title={t("Delete")}
                                            onClick={() => onDelete(detail.key)}
                                        >
                                            <Trash2 className="size-4" />
                                        </Button>
                                    )}
                                </div>
                            </div>

                            <div className="flex flex-wrap items-center gap-2 text-xs">
                                <DropdownMenu
                                    open={ttlOpen}
                                    onOpenChange={setTtlOpen}
                                >
                                    <DropdownMenuTrigger
                                        asChild
                                        disabled={!canManage}
                                    >
                                        <button
                                            type="button"
                                            className={cn(
                                                "inline-flex items-center gap-1.5 rounded-md border px-2 py-1 tabular-nums",
                                                canManage && "hover:bg-muted",
                                                ttlLeft !== null &&
                                                    ttlLeft < 60 &&
                                                    "border-amber-500/50 text-amber-700 dark:text-amber-300",
                                            )}
                                        >
                                            <Clock className="size-3.5" />
                                            {ttlLeft === null
                                                ? t("No expiry")
                                                : t("Expires in :time", {
                                                      time: countdown(ttlLeft),
                                                  })}
                                        </button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent
                                        align="start"
                                        className="w-64 p-2"
                                    >
                                        <form
                                            className="flex gap-1.5"
                                            onSubmit={(event) => {
                                                event.preventDefault();
                                                const seconds =
                                                    Number(ttlInput);

                                                if (
                                                    Number.isInteger(seconds) &&
                                                    seconds > 0
                                                ) {
                                                    void changeTtl(seconds);
                                                }
                                            }}
                                        >
                                            <Input
                                                type="number"
                                                min={1}
                                                value={ttlInput}
                                                onChange={(event) =>
                                                    setTtlInput(
                                                        event.target.value,
                                                    )
                                                }
                                                onKeyDown={(event) =>
                                                    event.stopPropagation()
                                                }
                                                placeholder={t("Seconds")}
                                                className="h-8"
                                                autoFocus
                                            />
                                            <Button
                                                type="submit"
                                                size="sm"
                                                className="h-8"
                                            >
                                                {t("Set")}
                                            </Button>
                                        </form>
                                        <div className="mt-2 grid grid-cols-3 gap-1">
                                            {TTL_PRESETS.map(
                                                ([label, seconds]) => (
                                                    <Button
                                                        key={seconds}
                                                        type="button"
                                                        variant="outline"
                                                        size="sm"
                                                        className="h-7 text-xs"
                                                        onClick={() =>
                                                            void changeTtl(
                                                                seconds,
                                                            )
                                                        }
                                                    >
                                                        {label}
                                                    </Button>
                                                ),
                                            )}
                                        </div>
                                        {ttlLeft !== null && (
                                            <>
                                                <DropdownMenuSeparator />
                                                <DropdownMenuItem
                                                    onSelect={() =>
                                                        void changeTtl(null)
                                                    }
                                                >
                                                    {t("Remove expiry")}
                                                </DropdownMenuItem>
                                            </>
                                        )}
                                    </DropdownMenuContent>
                                </DropdownMenu>

                                <span className="rounded-md bg-muted px-2 py-1 tabular-nums">
                                    {detail.type === "string"
                                        ? formatBytes(detail.size)
                                        : t(":count items", {
                                              count: detail.size.toLocaleString(
                                                  locale,
                                              ),
                                          })}
                                </span>
                                {typeof detail.memory === "number" && (
                                    <span
                                        className="rounded-md bg-muted px-2 py-1 tabular-nums"
                                        title={t("Memory used by the key")}
                                    >
                                        {t("Memory :size", {
                                            size: formatBytes(detail.memory),
                                        })}
                                    </span>
                                )}
                                {detail.encoding !== null && (
                                    <span className="rounded-md bg-muted px-2 py-1 font-mono">
                                        {String(detail.encoding)}
                                    </span>
                                )}
                            </div>

                            {(detail.truncated ||
                                detail.binary ||
                                !detail.editable) && (
                                <p className="flex items-start gap-2 rounded-md bg-amber-500/10 p-2 text-xs text-amber-800 dark:text-amber-200">
                                    <AlertTriangle className="mt-0.5 size-3.5 shrink-0" />
                                    {detail.binary
                                        ? t(
                                              "The value is binary and cannot be shown.",
                                          )
                                        : detail.truncated
                                          ? detail.type === "string"
                                              ? t(
                                                    "Only the first :size are shown. The value is too big to be edited here.",
                                                    {
                                                        size: formatBytes(
                                                            limits.string_bytes,
                                                        ),
                                                    },
                                                )
                                              : t(
                                                    "Only the first :count of :total items are shown. The value is too big to be edited here.",
                                                    {
                                                        count: limits.items,
                                                        total: detail.size.toLocaleString(
                                                            locale,
                                                        ),
                                                    },
                                                )
                                          : t(
                                                "This type of key cannot be edited here.",
                                            )}
                                </p>
                            )}
                        </>
                    )
                )}
            </div>

            {/* Value */}
            {!detail?.binary && (type === "string" || collection) && (
                <div className="flex min-h-0 flex-1 flex-col gap-2 p-4">
                    {type === "string" ? (
                        <>
                            <div className="flex flex-wrap items-center gap-1.5 text-xs">
                                {json?.ok === true && (
                                    <span className="inline-flex items-center gap-1 rounded-md bg-emerald-500/10 px-2 py-1 text-emerald-700 dark:text-emerald-300">
                                        <Check className="size-3.5" />
                                        JSON
                                    </span>
                                )}
                                {json?.ok === false && (
                                    <span
                                        className="inline-flex items-center gap-1 rounded-md bg-red-500/10 px-2 py-1 text-red-700 dark:text-red-300"
                                        title={json.error}
                                    >
                                        <X className="size-3.5" />
                                        {t("Invalid JSON")}
                                    </span>
                                )}
                                {json?.ok === true && editable && (
                                    <>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="h-7 text-xs"
                                            onClick={() =>
                                                setDraft({
                                                    ...draft,
                                                    text: JSON.stringify(
                                                        json.value,
                                                        null,
                                                        2,
                                                    ),
                                                })
                                            }
                                        >
                                            <Braces className="size-3.5" />
                                            {t("Format")}
                                        </Button>
                                        <Button
                                            variant="outline"
                                            size="sm"
                                            className="h-7 text-xs"
                                            onClick={() =>
                                                setDraft({
                                                    ...draft,
                                                    text: JSON.stringify(
                                                        json.value,
                                                    ),
                                                })
                                            }
                                        >
                                            <Minimize2 className="size-3.5" />
                                            {t("Minify")}
                                        </Button>
                                    </>
                                )}
                                <Button
                                    variant={wrap ? "secondary" : "outline"}
                                    size="sm"
                                    className="h-7 text-xs"
                                    onClick={() => setWrap(!wrap)}
                                    aria-pressed={wrap}
                                >
                                    <WrapText className="size-3.5" />
                                    {t("Wrap")}
                                </Button>
                                <Button
                                    variant="outline"
                                    size="sm"
                                    className="h-7 text-xs"
                                    onClick={() =>
                                        void copy(draft.text, t("Value"))
                                    }
                                >
                                    <Copy className="size-3.5" />
                                    {t("Copy")}
                                </Button>
                                <span className="ml-auto text-muted-foreground tabular-nums">
                                    {t(":chars characters · :bytes", {
                                        chars: draft.text.length.toLocaleString(
                                            locale,
                                        ),
                                        bytes: formatBytes(bytes),
                                    })}
                                </span>
                            </div>
                            <textarea
                                value={draft.text}
                                readOnly={!editable}
                                onChange={(event) =>
                                    setDraft({
                                        ...draft,
                                        text: event.target.value,
                                    })
                                }
                                onKeyDown={(event) => {
                                    if (
                                        event.key === "Tab" &&
                                        !event.shiftKey &&
                                        editable
                                    ) {
                                        event.preventDefault();
                                        const target = event.currentTarget;
                                        const { selectionStart, selectionEnd } =
                                            target;
                                        const text =
                                            draft.text.slice(
                                                0,
                                                selectionStart,
                                            ) +
                                            "  " +
                                            draft.text.slice(selectionEnd);

                                        setDraft({ ...draft, text });
                                        requestAnimationFrame(() =>
                                            target.setSelectionRange(
                                                selectionStart + 2,
                                                selectionStart + 2,
                                            ),
                                        );
                                    }
                                }}
                                spellCheck={false}
                                aria-label={t("Value")}
                                className={cn(
                                    textAreaClass,
                                    "min-h-64 flex-1 p-3",
                                    wrap
                                        ? "whitespace-pre-wrap"
                                        : "overflow-x-auto whitespace-pre",
                                )}
                            />
                        </>
                    ) : (
                        <CollectionEditor
                            type={type as KeyType}
                            rows={draft.rows}
                            editable={editable}
                            filter={filter}
                            onFilter={setFilter}
                            onChange={setRows}
                            onCopy={() =>
                                void copy(
                                    JSON.stringify(valueOf(draft), null, 2),
                                    t("Value"),
                                )
                            }
                            maxItems={limits.items}
                        />
                    )}
                </div>
            )}

            {!collection && type !== "string" && <div className="flex-1" />}

            {/* Footer */}
            {editable && (
                <div className="flex flex-wrap items-center gap-2 border-t bg-muted/30 px-4 py-2.5">
                    <label className="flex items-center gap-2 text-sm">
                        <span className="text-muted-foreground">
                            {t("Expires in (seconds)")}
                        </span>
                        <Input
                            type="number"
                            min={1}
                            value={draft.ttl}
                            placeholder={t("never")}
                            onChange={(event) =>
                                setDraft({ ...draft, ttl: event.target.value })
                            }
                            className="h-8 w-28 bg-background"
                        />
                    </label>
                    <span className="flex-1" />
                    {dirty && !isNew && (
                        <>
                            <span className="text-xs text-amber-700 dark:text-amber-300">
                                {t("Unsaved changes")}
                            </span>
                            <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => setDraft(original)}
                            >
                                <RotateCcw className="size-3.5" />
                                {t("Revert")}
                            </Button>
                        </>
                    )}
                    <Button
                        size="sm"
                        onClick={() => void save()}
                        disabled={
                            saving || (!dirty && !isNew) || draft.key === ""
                        }
                    >
                        {saving ? (
                            <Spinner className="size-3.5" />
                        ) : (
                            <Save className="size-3.5" />
                        )}
                        {isNew ? t("Create key") : t("Save")}
                        <kbd className="ml-1 hidden rounded border border-current/30 px-1 font-mono text-[10px] opacity-70 sm:inline">
                            ⌘S
                        </kbd>
                    </Button>
                </div>
            )}
        </div>
    );
}

function CollectionEditor({
    type,
    rows,
    editable,
    filter,
    onFilter,
    onChange,
    onCopy,
    maxItems,
}: {
    type: KeyType;
    rows: Row[];
    editable: boolean;
    filter: string;
    onFilter: (value: string) => void;
    onChange: (rows: Row[]) => void;
    onCopy: () => void;
    maxItems: number;
}) {
    const { t, locale } = useTranslation();
    const pair = type === "hash" || type === "zset";
    const [first, second] =
        type === "hash"
            ? [t("Field"), t("Value")]
            : type === "zset"
              ? [t("Member"), t("Score")]
              : [t("Value"), ""];
    const lastAdded = useRef<number | null>(null);

    const visible = useMemo(() => {
        const needle = filter.trim().toLowerCase();

        return rows
            .map((row, index) => ({ row, index }))
            .filter(
                ({ row }) =>
                    needle === "" ||
                    row.a.toLowerCase().includes(needle) ||
                    row.b.toLowerCase().includes(needle),
            );
    }, [rows, filter]);

    const duplicates = useMemo(() => {
        if (type === "list") {
            return new Set<string>();
        }

        const seen = new Set<string>();
        const repeated = new Set<string>();

        for (const row of rows) {
            if (seen.has(row.a)) {
                repeated.add(row.a);
            }

            seen.add(row.a);
        }

        return repeated;
    }, [rows, type]);

    const update = (id: number, part: Partial<Row>) =>
        onChange(
            rows.map((row) => (row.id === id ? { ...row, ...part } : row)),
        );

    const add = () => {
        const row = newRow("", type === "zset" ? "0" : "");

        lastAdded.current = row.id;
        onFilter("");
        onChange([...rows, row]);
    };

    const sortRows = () => {
        const sorted = [...rows].sort((a, b) =>
            type === "zset"
                ? Number(a.b) - Number(b.b)
                : a.a.localeCompare(b.a, undefined, { numeric: true }),
        );

        onChange(sorted);
    };

    return (
        <>
            <div className="flex flex-wrap items-center gap-1.5">
                <div className="relative min-w-40 flex-1 sm:max-w-xs">
                    <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" />
                    <Input
                        value={filter}
                        onChange={(event) => onFilter(event.target.value)}
                        placeholder={t("Filter items")}
                        className="h-8 pl-8 text-sm"
                    />
                </div>
                <span className="text-xs text-muted-foreground tabular-nums">
                    {filter.trim() !== ""
                        ? t(":shown of :count items", {
                              shown: visible.length,
                              count: rows.length.toLocaleString(locale),
                          })
                        : t(":count items", {
                              count: rows.length.toLocaleString(locale),
                          })}
                </span>
                <span className="flex-1" />
                {editable && type !== "list" && (
                    <Button
                        variant="outline"
                        size="sm"
                        className="h-8 text-xs"
                        onClick={sortRows}
                    >
                        {t("Sort")}
                    </Button>
                )}
                <Button
                    variant="outline"
                    size="sm"
                    className="h-8 text-xs"
                    onClick={onCopy}
                >
                    <Copy className="size-3.5" />
                    {t("Copy as JSON")}
                </Button>
                {editable && (
                    <Button
                        size="sm"
                        className="h-8 text-xs"
                        onClick={add}
                        disabled={rows.length >= maxItems}
                    >
                        <Plus className="size-3.5" />
                        {t("Add")}
                    </Button>
                )}
            </div>

            <div className="min-h-0 flex-1 overflow-auto rounded-md border">
                <table className="w-full table-fixed text-sm">
                    <thead className="sticky top-0 z-10 bg-muted/80 text-left text-xs text-muted-foreground backdrop-blur">
                        <tr>
                            <th className="w-12 px-2 py-2 text-right font-medium">
                                #
                            </th>
                            <th
                                className={cn(
                                    "px-2 py-2 font-medium",
                                    pair && type === "hash" && "w-[38%]",
                                )}
                            >
                                {first}
                            </th>
                            {pair && (
                                <th
                                    className={cn(
                                        "px-2 py-2 font-medium",
                                        type === "zset" && "w-36",
                                    )}
                                >
                                    {second}
                                </th>
                            )}
                            {editable && <th className="w-10" />}
                        </tr>
                    </thead>
                    <tbody className="divide-y">
                        {visible.map(({ row, index }) => (
                            <tr
                                key={row.id}
                                className="group align-top hover:bg-muted/30"
                            >
                                <td className="px-2 py-1.5 text-right font-mono text-xs text-muted-foreground tabular-nums">
                                    {type === "list" ? index : index + 1}
                                </td>
                                <td className="px-1 py-1">
                                    <Cell
                                        value={row.a}
                                        editable={editable}
                                        autoFocus={lastAdded.current === row.id}
                                        invalid={duplicates.has(row.a)}
                                        title={
                                            duplicates.has(row.a)
                                                ? t("Duplicate")
                                                : undefined
                                        }
                                        onChange={(value) =>
                                            update(row.id, { a: value })
                                        }
                                    />
                                </td>
                                {pair && (
                                    <td className="px-1 py-1">
                                        <Cell
                                            value={row.b}
                                            editable={editable}
                                            numeric={type === "zset"}
                                            invalid={
                                                type === "zset" &&
                                                (row.b.trim() === "" ||
                                                    Number.isNaN(Number(row.b)))
                                            }
                                            onChange={(value) =>
                                                update(row.id, { b: value })
                                            }
                                        />
                                    </td>
                                )}
                                {editable && (
                                    <td className="px-1 py-1">
                                        <Button
                                            variant="ghost"
                                            size="icon"
                                            className="size-8 opacity-40 group-hover:opacity-100"
                                            aria-label={t("Remove")}
                                            onClick={() =>
                                                onChange(
                                                    rows.filter(
                                                        (item) =>
                                                            item.id !== row.id,
                                                    ),
                                                )
                                            }
                                        >
                                            <X className="size-4" />
                                        </Button>
                                    </td>
                                )}
                            </tr>
                        ))}
                        {visible.length === 0 && (
                            <tr>
                                <td
                                    colSpan={4}
                                    className="p-6 text-center text-muted-foreground"
                                >
                                    {rows.length === 0
                                        ? t("No items. Add the first one.")
                                        : t("Nothing matches the filter.")}
                                </td>
                            </tr>
                        )}
                    </tbody>
                </table>
            </div>
        </>
    );
}

/** A value cell that grows with its text, so long values can be read and edited in place. */
function Cell({
    value,
    editable,
    numeric = false,
    invalid = false,
    autoFocus = false,
    title,
    onChange,
}: {
    value: string;
    editable: boolean;
    numeric?: boolean;
    invalid?: boolean;
    autoFocus?: boolean;
    title?: string;
    onChange: (value: string) => void;
}) {
    return (
        <textarea
            value={value}
            readOnly={!editable}
            rows={1}
            autoFocus={autoFocus}
            title={title}
            spellCheck={false}
            inputMode={numeric ? "decimal" : undefined}
            onChange={(event) => onChange(event.target.value)}
            className={cn(
                "field-sizing-content block max-h-60 min-h-8 w-full resize-none rounded border border-transparent bg-transparent px-2 py-1 font-mono text-[13px] break-all whitespace-pre-wrap outline-none",
                editable &&
                    "hover:border-input focus:border-ring focus:bg-background focus:ring-2 focus:ring-ring/30",
                invalid && "border-red-500/60 bg-red-500/5",
            )}
        />
    );
}
