import { ChevronRight, Folder, FolderOpen, Search } from "lucide-react";
import { useEffect, useRef } from "react";
import { Checkbox } from "@/components/ui/checkbox";
import { useTranslation } from "@/hooks/use-translation";
import { cn } from "@/lib/utils";
import { TypeBadge } from "./key-editor";
import { shortDuration, type KeyRow, type TreeNode } from "./key-types";

/** The search text marked in a key, when the search is plain text. */
function Highlight({ text, search }: { text: string; search: string }) {
    const needle = search.trim();

    if (needle === "" || /[*?[]/.test(needle)) {
        return <>{text}</>;
    }

    const lower = text.toLowerCase();
    const at = lower.indexOf(needle.toLowerCase());

    if (at < 0) {
        return <>{text}</>;
    }

    return (
        <>
            {text.slice(0, at)}
            <mark className="rounded-sm bg-amber-300/50 text-inherit dark:bg-amber-400/30">
                {text.slice(at, at + needle.length)}
            </mark>
            {text.slice(at + needle.length)}
        </>
    );
}

type Props = {
    nodes: TreeNode[];
    tree: boolean;
    search: string;
    active: string | null;
    checked: Set<string>;
    selecting: boolean;
    loading: boolean;
    hasMore: boolean;
    onOpen: (key: string) => void;
    onToggleFolder: (prefix: string) => void;
    onFilterFolder: (prefix: string) => void;
    onCheck: (key: string, checked: boolean, range: boolean) => void;
    onLoadMore: () => void;
};

export function KeyList({
    nodes,
    tree,
    search,
    active,
    checked,
    selecting,
    loading,
    hasMore,
    onOpen,
    onToggleFolder,
    onFilterFolder,
    onCheck,
    onLoadMore,
}: Props) {
    const { t } = useTranslation();
    const sentinel = useRef<HTMLDivElement>(null);
    const container = useRef<HTMLDivElement>(null);

    // Loads the next page as soon as the end of the list scrolls into view.
    useEffect(() => {
        const element = sentinel.current;

        if (!element || !hasMore) {
            return;
        }

        const observer = new IntersectionObserver(
            (entries) => {
                if (entries.some((entry) => entry.isIntersecting) && !loading) {
                    onLoadMore();
                }
            },
            { root: container.current, rootMargin: "300px" },
        );

        observer.observe(element);

        return () => observer.disconnect();
    }, [hasMore, loading, onLoadMore]);

    // Keeps the open key in view while moving with the arrow keys.
    useEffect(() => {
        if (active === null) {
            return;
        }

        container.current
            ?.querySelector(`[data-key="${CSS.escape(active)}"]`)
            ?.scrollIntoView({ block: "nearest" });
    }, [active]);

    return (
        <div
            ref={container}
            className="min-h-0 flex-1 overflow-y-auto"
            role="listbox"
            aria-label={t("Keys")}
        >
            {nodes.map((node) =>
                node.folder ? (
                    <div
                        key={"f:" + node.id}
                        className="group flex h-8 items-center gap-1 pr-2 text-sm hover:bg-muted/60"
                        style={{ paddingLeft: 8 + node.depth * 16 }}
                    >
                        <button
                            type="button"
                            className="flex min-w-0 flex-1 items-center gap-1.5 text-left"
                            onClick={() => onToggleFolder(node.id)}
                        >
                            <ChevronRight
                                className={cn(
                                    "size-3.5 shrink-0 text-muted-foreground transition-transform",
                                    node.open && "rotate-90",
                                )}
                            />
                            <FolderIcon open={node.open === true} />
                            <span className="truncate font-mono text-[13px]">
                                {node.label}
                            </span>
                            <span className="shrink-0 rounded bg-muted px-1.5 text-[11px] text-muted-foreground tabular-nums">
                                {node.count}
                            </span>
                        </button>
                        <button
                            type="button"
                            className="shrink-0 rounded p-1 text-muted-foreground opacity-0 group-hover:opacity-100 hover:bg-background hover:text-foreground"
                            title={t("Search in :prefix", { prefix: node.id })}
                            onClick={() => onFilterFolder(node.id)}
                        >
                            <Search className="size-3.5" />
                        </button>
                    </div>
                ) : (
                    <KeyLine
                        key={"k:" + node.id}
                        row={node.row!}
                        label={tree ? node.label : node.row!.key}
                        depth={tree ? node.depth : 0}
                        search={search}
                        active={active === node.id}
                        checked={checked.has(node.id)}
                        selecting={selecting}
                        onOpen={onOpen}
                        onCheck={onCheck}
                    />
                ),
            )}

            {nodes.length === 0 && !loading && (
                <p className="p-8 text-center text-sm text-muted-foreground">
                    {t("No keys found.")}
                </p>
            )}

            <div ref={sentinel} className="h-px" />
            {loading && (
                <p className="p-3 text-center text-xs text-muted-foreground">
                    {t("Loading…")}
                </p>
            )}
        </div>
    );
}

function FolderIcon({ open }: { open: boolean }) {
    return open ? (
        <FolderOpen className="size-3.5 shrink-0 text-amber-600" />
    ) : (
        <Folder className="size-3.5 shrink-0 text-amber-600" />
    );
}

function KeyLine({
    row,
    label,
    depth,
    search,
    active,
    checked,
    selecting,
    onOpen,
    onCheck,
}: {
    row: KeyRow;
    label: string;
    depth: number;
    search: string;
    active: boolean;
    checked: boolean;
    selecting: boolean;
    onOpen: (key: string) => void;
    onCheck: (key: string, checked: boolean, range: boolean) => void;
}) {
    return (
        <div
            data-key={row.key}
            role="option"
            aria-selected={active}
            className={cn(
                "group flex h-8 cursor-pointer items-center gap-2 border-l-2 border-transparent pr-3 text-sm",
                active
                    ? "border-primary bg-primary/10"
                    : checked
                      ? "bg-muted/70"
                      : "hover:bg-muted/50",
            )}
            style={{ paddingLeft: 6 + depth * 16 }}
            onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey) {
                    onCheck(row.key, !checked, event.shiftKey);

                    return;
                }

                onOpen(row.key);
            }}
        >
            <span
                className={cn(
                    "flex shrink-0 items-center",
                    selecting || checked
                        ? "opacity-100"
                        : "opacity-0 group-hover:opacity-100",
                )}
                onClick={(event) => event.stopPropagation()}
            >
                <Checkbox
                    checked={checked}
                    onCheckedChange={(value) =>
                        onCheck(row.key, value === true, false)
                    }
                    onClick={(event) => {
                        if (event.shiftKey) {
                            event.preventDefault();
                            onCheck(row.key, !checked, true);
                        }
                    }}
                    aria-label={row.key}
                />
            </span>
            <TypeBadge type={row.type} />
            <span
                className="min-w-0 flex-1 truncate font-mono text-[13px]"
                title={row.key}
            >
                <Highlight text={label} search={search} />
            </span>
            {row.ttl !== null && (
                <span
                    className={cn(
                        "shrink-0 font-mono text-[11px] tabular-nums",
                        row.ttl < 60
                            ? "text-amber-600"
                            : "text-muted-foreground",
                    )}
                >
                    {shortDuration(row.ttl)}
                </span>
            )}
        </div>
    );
}
