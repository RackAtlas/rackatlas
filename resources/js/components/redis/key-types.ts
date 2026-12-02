export type KeyType = "string" | "hash" | "list" | "set" | "zset";

export const KEY_TYPES: KeyType[] = ["string", "hash", "list", "set", "zset"];

export type KeyRow = { key: string; type: string; ttl: number | null };

export type KeyDetail = {
    key: string;
    type: string;
    ttl: number | null;
    size: number;
    editable: boolean;
    truncated: boolean;
    binary: boolean;
    value: unknown;
    memory: number | string | null;
    encoding: number | string | null;
};

/** One element of a collection: field/value of a hash, member/score of a sorted set, or only `a` for a list or set. */
export type Row = { id: number; a: string; b: string };

export type Draft = {
    key: string;
    type: KeyType;
    ttl: string;
    text: string;
    rows: Row[];
};

export type Limits = { items: number; string_bytes: number; bulk: number };

let nextRowId = 1;

export function newRow(a = "", b = ""): Row {
    return { id: nextRowId++, a, b };
}

export function draftOf(detail: KeyDetail): Draft {
    const type = (detail.type as KeyType) ?? "string";
    const value = detail.value;
    let rows: Row[] = [];
    let text = "";

    if (type === "string") {
        text = String(value ?? "");
    } else if (type === "hash") {
        rows = ((value as { field: string; value: string }[]) ?? []).map(
            (item) => newRow(item.field, item.value),
        );
    } else if (type === "zset") {
        rows = ((value as { member: string; score: string }[]) ?? []).map(
            (item) => newRow(item.member, item.score),
        );
    } else if (type === "list" || type === "set") {
        rows = ((value as string[]) ?? []).map((item) => newRow(item));
    }

    return {
        key: detail.key,
        type,
        ttl: detail.ttl === null ? "" : String(detail.ttl),
        text,
        rows,
    };
}

export function emptyDraft(type: KeyType = "string"): Draft {
    return { key: "", type, ttl: "", text: "", rows: [newRow()] };
}

/** The value as the API takes it. */
export function valueOf(draft: Draft): string | unknown[] {
    switch (draft.type) {
        case "string":
            return draft.text;
        case "hash":
            return draft.rows.map((row) => ({ field: row.a, value: row.b }));
        case "zset":
            return draft.rows.map((row) => ({ member: row.a, score: row.b }));
        default:
            return draft.rows.map((row) => row.a);
    }
}

/** Whether two drafts would save the same thing. */
export function sameDraft(left: Draft | null, right: Draft | null): boolean {
    if (!left || !right) {
        return left === right;
    }

    return (
        left.type === right.type &&
        left.ttl.trim() === right.ttl.trim() &&
        JSON.stringify(valueOf(left)) === JSON.stringify(valueOf(right))
    );
}

/** A value parsed as JSON when it is an object or an array, else null. */
export function parseJson(
    text: string,
): { ok: true; value: unknown } | { ok: false; error: string } | null {
    const trimmed = text.trim();

    if (!(trimmed.startsWith("{") || trimmed.startsWith("["))) {
        return null;
    }

    try {
        return { ok: true, value: JSON.parse(trimmed) };
    } catch (error) {
        return {
            ok: false,
            error: error instanceof Error ? error.message : String(error),
        };
    }
}

/** 45s, 12m, 3h, 5d. */
export function shortDuration(seconds: number): string {
    if (seconds < 60) {
        return `${seconds}s`;
    }

    if (seconds < 3600) {
        return `${Math.floor(seconds / 60)}m`;
    }

    if (seconds < 86400) {
        return `${Math.floor(seconds / 3600)}h`;
    }

    return `${Math.floor(seconds / 86400)}d`;
}

/** 1d 02:03:04 style countdown. */
export function countdown(seconds: number): string {
    const days = Math.floor(seconds / 86400);
    const rest = seconds % 86400;
    const clock = [
        Math.floor(rest / 3600),
        Math.floor((rest % 3600) / 60),
        rest % 60,
    ]
        .map((part) => String(part).padStart(2, "0"))
        .join(":");

    return days > 0 ? `${days}d ${clock}` : clock;
}

export const typeTone: Record<string, string> = {
    string: "bg-sky-500/12 text-sky-700 ring-sky-500/25 dark:text-sky-300",
    hash: "bg-violet-500/12 text-violet-700 ring-violet-500/25 dark:text-violet-300",
    list: "bg-amber-500/12 text-amber-700 ring-amber-500/25 dark:text-amber-300",
    set: "bg-emerald-500/12 text-emerald-700 ring-emerald-500/25 dark:text-emerald-300",
    zset: "bg-rose-500/12 text-rose-700 ring-rose-500/25 dark:text-rose-300",
    stream: "bg-cyan-500/12 text-cyan-700 ring-cyan-500/25 dark:text-cyan-300",
};

export type TreeNode = {
    /** Full prefix including the trailing separator for folders, the key itself for leaves. */
    id: string;
    label: string;
    depth: number;
    folder: boolean;
    count: number;
    open?: boolean;
    row?: KeyRow;
};

type Folder = {
    name: string;
    prefix: string;
    folders: Map<string, Folder>;
    leaves: KeyRow[];
    count: number;
};

/**
 * The loaded keys as a tree split at ":", flattened to the rows that are visible with the open folders.
 */
export function buildTree(
    rows: KeyRow[],
    open: Set<string>,
    separator = ":",
): TreeNode[] {
    const root: Folder = {
        name: "",
        prefix: "",
        folders: new Map(),
        leaves: [],
        count: 0,
    };

    for (const row of rows) {
        const parts = row.key.split(separator);
        let folder = root;

        folder.count++;

        for (let i = 0; i < parts.length - 1; i++) {
            const prefix = parts.slice(0, i + 1).join(separator) + separator;
            let child = folder.folders.get(parts[i]);

            if (!child) {
                child = {
                    name: parts[i],
                    prefix,
                    folders: new Map(),
                    leaves: [],
                    count: 0,
                };
                folder.folders.set(parts[i], child);
            }

            child.count++;
            folder = child;
        }

        folder.leaves.push(row);
    }

    const nodes: TreeNode[] = [];

    const walk = (folder: Folder, depth: number) => {
        const folders = [...folder.folders.values()].sort((a, b) =>
            a.name.localeCompare(b.name),
        );

        for (const child of folders) {
            nodes.push({
                id: child.prefix,
                label: child.name === "" ? "(empty)" : child.name,
                depth,
                folder: true,
                count: child.count,
                open: open.has(child.prefix),
            });

            if (open.has(child.prefix)) {
                walk(child, depth + 1);
            }
        }

        for (const leaf of [...folder.leaves].sort((a, b) =>
            a.key.localeCompare(b.key),
        )) {
            const label = leaf.key.slice(folder.prefix.length);

            nodes.push({
                id: leaf.key,
                label: label === "" ? leaf.key : label,
                depth,
                folder: false,
                count: 1,
                row: leaf,
            });
        }
    };

    walk(root, 0);

    return nodes;
}
