import { Head, Link, router, useForm, useHttp } from "@inertiajs/react";
import {
    Check,
    CheckCircle2,
    Database,
    KeyRound,
    Lock,
    MemoryStick,
    ShieldCheck,
    Plus,
    Radio,
    AppWindow,
    ServerCog,
    Wifi,
    XCircle,
} from "lucide-react";
import { useState } from "react";
import ServerController from "@/actions/App/Http/Controllers/Servers/ServerController";
import TestConnectionController from "@/actions/App/Http/Controllers/Servers/TestConnectionController";
import CreateUserCommand from "@/components/databases/create-user-command";
import InputError from "@/components/input-error";
import PasswordInput from "@/components/password-input";
import CopyField from "@/components/servers/copy-field";
import JumpHostFields from "@/components/servers/jump-host-fields";
import SshKeyCreator from "@/components/servers/ssh-key-creator";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import { useTranslation } from "@/hooks/use-translation";
import { countryName, sortedCountries } from "@/lib/countries";
import { cn } from "@/lib/utils";
import { dotClass } from "@/lib/server-colors";
import { index } from "@/routes/servers";
import type {
    ServerAuthType,
    ServerCategory,
    ServerFormData,
    SshKey,
} from "@/types";

type Props = {
    team: { id: number; name: string };
    server: ServerFormData | null;
    categories: ServerCategory[];
    sshKeys: SshKey[];
    fileWatchDefaults: string[];
};

type TestResult = { success: boolean; message: string };

const NEW_CATEGORY = "__new__";
const NO_CATEGORY = "__none__";
const NO_COUNTRY = "__none__";

const ignorableAlerts: [string, string][] = [
    ["cpu", "CPU"],
    ["ram", "Memory (RAM)"],
    ["disk", "Disks"],
    ["services", "Failed services"],
    ["logs", "Critical log entries"],
    ["files", "Changed files"],
    ["web", "Web server"],
];

/** The choices for how often a server reports, in seconds (the same list as Server::REPORT_INTERVALS). */
const REPORT_INTERVALS = [
    10, 15, 30, 60, 120, 300, 600, 900, 1800, 3600, 7200, 14400, 21600, 43200,
];

function intervalLabel(seconds: number): string {
    if (seconds < 60) {
        return `${seconds} s`;
    }

    return seconds < 3600 ? `${seconds / 60} min` : `${seconds / 3600} h`;
}

const stepFields: Record<number, string[]> = {
    0: [
        "type",
        "name",
        "provider",
        "country",
        "server_category_id",
        "new_category",
        "ignored_alerts",
        "in_maintenance",
        "watch_enabled",
        "has_docker",
        "report_interval",
        "file_watch_paths",
        "file_watch_excludes",
    ],
    1: [
        "auth_type",
        "uses_agent",
        "host",
        "port",
        "username",
        "password",
        "ssh_key_id",
        "use_jump_host",
        "jump_host",
        "jump_port",
        "jump_username",
        "jump_auth_type",
        "jump_password",
        "jump_ssh_key_id",
    ],
};

export default function ServerWizard({
    team,
    server,
    categories,
    sshKeys: initialKeys,
    fileWatchDefaults,
}: Props) {
    const { t, locale } = useTranslation();
    const countries = sortedCountries(locale);
    const editing = server !== null;

    const [step, setStep] = useState(0);
    // A Windows server is a server that can only use the agent: no SSH.
    const [windows, setWindows] = useState(false);
    const [keys, setKeys] = useState<SshKey[]>(initialKeys);
    const [addingKey, setAddingKey] = useState(false);
    const [categoryChoice, setCategoryChoice] = useState(
        server?.server_category_id
            ? String(server.server_category_id)
            : NO_CATEGORY,
    );
    const [testResult, setTestResult] = useState<TestResult | null>(null);

    const form = useForm({
        type: (server?.type ?? "server") as "server" | "mysql" | "redis",
        name: server?.name ?? "",
        provider: server?.provider ?? "",
        country: server?.country ?? "",
        host: server?.host ?? "",
        port: String(server?.port ?? 22),
        username: server?.username ?? "root",
        server_category_id: server?.server_category_id
            ? String(server.server_category_id)
            : "",
        new_category: "",
        auth_type: (server?.auth_type ?? "agent") as ServerAuthType,
        uses_agent: server?.uses_agent ?? false,
        password: "",
        ssh_key_id: server?.ssh_key_id ? String(server.ssh_key_id) : "",
        use_jump_host: Boolean(server?.jump_host),
        jump_host: server?.jump_host ?? "",
        jump_port: String(server?.jump_port ?? 22),
        jump_username: server?.jump_username ?? "root",
        jump_auth_type: server?.jump_auth_type ?? ("key" as const),
        jump_password: "",
        jump_ssh_key_id: server?.jump_ssh_key_id
            ? String(server.jump_ssh_key_id)
            : "",
        ignored_alerts: server?.ignored_alerts ?? ([] as string[]),
        in_maintenance: server?.in_maintenance ?? false,
        watch_enabled: server?.watch_enabled ?? false,
        has_docker: server?.has_docker ?? false,
        report_interval: server?.report_interval ?? 60,
        file_watch_paths: server?.file_watch_paths ?? "",
        file_watch_excludes:
            server?.file_watch_excludes ?? fileWatchDefaults.join("\n"),
    });

    const tester = useHttp<Record<string, string>, TestResult>({});

    const steps = [
        { title: t("Basics"), description: t("What is it called?") },
        { title: t("Access"), description: t("How do we get the data?") },
        { title: t("Review"), description: t("Check and save") },
    ];

    const isMysql = form.data.type === "mysql";
    const isRedis = form.data.type === "redis";
    const isDatabase = isMysql || isRedis;
    const isAgent = !isDatabase && form.data.auth_type === "agent";
    const sendsViaAgent = isAgent || form.data.uses_agent;
    const usesJumpHost = !isAgent && !isDatabase && form.data.use_jump_host;
    const hasStoredJumpPassword = server?.jump_auth_type === "password";

    const selectedKey = keys.find(
        (key) => String(key.id) === form.data.ssh_key_id,
    );
    const selectedCategory = categories.find(
        (category) => String(category.id) === categoryChoice,
    );

    const fieldsToValidate = (): string[] => {
        if (step === 0) {
            return ["name"];
        }

        if (step === 1 && !isAgent) {
            if (isRedis) {
                return ["host", "port"];
            }

            const address = ["host", "port", "username"];

            if (usesJumpHost) {
                address.push("jump_host", "jump_port", "jump_username");

                if (form.data.jump_auth_type === "key") {
                    address.push("jump_ssh_key_id");
                } else if (!hasStoredJumpPassword) {
                    address.push("jump_password");
                }
            }

            if (form.data.auth_type === "key") {
                return [...address, "ssh_key_id"];
            }

            return editing ? address : [...address, "password"];
        }

        return [];
    };

    const next = () => {
        form.clearErrors();
        setTestResult(null);

        const missing = fieldsToValidate().filter(
            (field) =>
                !String(form.data[field as keyof typeof form.data]).trim(),
        );

        if (
            categoryChoice === NEW_CATEGORY &&
            step === 0 &&
            !form.data.new_category.trim()
        ) {
            missing.push("new_category");
        }

        if (missing.length > 0) {
            form.setError(
                Object.fromEntries(
                    missing.map((field) => [
                        field,
                        t("This field is required."),
                    ]),
                ),
            );

            return;
        }

        setStep(step + 1);
    };

    const chooseCategory = (value: string) => {
        setCategoryChoice(value);
        form.setData((data) => ({
            ...data,
            server_category_id:
                value === NEW_CATEGORY || value === NO_CATEGORY ? "" : value,
            new_category: value === NEW_CATEGORY ? data.new_category : "",
        }));
    };

    const chooseType = (kind: "server" | "windows" | "mysql" | "redis") => {
        const type = kind === "windows" ? "server" : kind;
        const database = type !== "server";
        setWindows(kind === "windows");
        try {
            sessionStorage.setItem(
                "agent-platform",
                kind === "windows" ? "windows" : "linux",
            );
        } catch {
            // the install page then simply starts on Linux
        }

        form.setData((data) => ({
            ...data,
            type,
            auth_type: database ? "password" : "agent",
            port: {
                server: "22",
                mysql: "3306",
                redis: "6379",
            }[type],
            username: database ? "" : "root",
            uses_agent: false,
            has_docker: false,
        }));
        form.clearErrors();
    };

    const runTest = () => {
        setTestResult(null);
        tester.transform(() => ({
            type: form.data.type,
            host: form.data.host,
            port: form.data.port,
            username: form.data.username,
            auth_type: form.data.auth_type,
            password: form.data.password,
            ssh_key_id: form.data.ssh_key_id,
            use_jump_host: usesJumpHost ? "1" : "0",
            jump_host: form.data.jump_host,
            jump_port: form.data.jump_port,
            jump_username: form.data.jump_username,
            jump_auth_type: form.data.jump_auth_type,
            jump_password: form.data.jump_password,
            jump_ssh_key_id: form.data.jump_ssh_key_id,
            server_id: server ? String(server.id) : "",
        }));

        void tester
            .post(TestConnectionController.url())
            .then(setTestResult)
            .catch(() =>
                setTestResult({
                    success: false,
                    message: t("The connection test could not be run."),
                }),
            );
    };

    /** `stay` keeps the wizard open after saving, for a quick change in one step. */
    const save = (stay = false) => {
        form.transform((data) => ({ ...data, stay }));

        const options = {
            onError: (errors: Record<string, string>) => {
                const first = Object.keys(errors)[0];
                const target = Object.entries(stepFields).find(([, fields]) =>
                    fields.includes(first),
                );

                if (target) {
                    setStep(Number(target[0]));
                }
            },
        };

        if (editing) {
            form.put(ServerController.update.url(server.id), options);
        } else {
            form.post(ServerController.store.url(), options);
        }
    };

    const keyAdded = (key: SshKey) => {
        setKeys((current) => [...current, key]);
        form.setData("ssh_key_id", String(key.id));
        form.clearErrors("ssh_key_id");
        setAddingKey(false);
    };

    return (
        <>
            <Head title={editing ? t("Edit server") : t("Add server")} />

            <div className="mx-auto w-full max-w-[100rem] space-y-6 p-4 md:p-6">
                <div className="space-y-1">
                    <h1 className="text-2xl font-semibold">
                        {editing ? t("Edit server") : t("Add a server")}
                    </h1>
                    <p className="text-sm text-muted-foreground">
                        {t("It will be added to the team :team.", {
                            team: team.name,
                        })}
                    </p>
                </div>

                <ol className="grid grid-cols-3 gap-3" aria-label={t("Steps")}>
                    {steps.map((item, i) => (
                        <li key={item.title}>
                            <button
                                type="button"
                                disabled={!editing && i > step}
                                onClick={() => setStep(i)}
                                className="w-full text-left disabled:cursor-default"
                            >
                                <div
                                    className={cn(
                                        "mb-2 h-1 rounded-full transition-colors",
                                        i <= step ? "bg-primary" : "bg-muted",
                                    )}
                                />
                                <div className="flex items-center gap-2">
                                    <span
                                        className={cn(
                                            "flex size-5 items-center justify-center rounded-full text-[11px] font-medium",
                                            i < step
                                                ? "bg-primary text-primary-foreground"
                                                : i === step
                                                  ? "border-2 border-primary text-primary"
                                                  : "border text-muted-foreground",
                                        )}
                                    >
                                        {i < step ? (
                                            <Check className="size-3" />
                                        ) : (
                                            i + 1
                                        )}
                                    </span>
                                    <span
                                        className={cn(
                                            "text-sm font-medium",
                                            i > step && "text-muted-foreground",
                                        )}
                                    >
                                        {item.title}
                                    </span>
                                </div>
                                <p className="mt-0.5 hidden pl-7 text-xs text-muted-foreground sm:block">
                                    {item.description}
                                </p>
                            </button>
                        </li>
                    ))}
                </ol>

                <div className="space-y-6 rounded-xl border bg-card shadow-xs p-5 sm:p-6">
                    {step === 0 && (
                        <>
                            {!editing && (
                                <div
                                    role="radiogroup"
                                    aria-label={t("What do you want to add?")}
                                    className="grid gap-3 sm:grid-cols-2"
                                >
                                    {(
                                        [
                                            [
                                                "server",
                                                t("Linux server"),
                                                t(
                                                    "CPU, memory, disks, services and logs of a machine.",
                                                ),
                                                ServerCog,
                                            ],
                                            [
                                                "windows",
                                                t("Windows server"),
                                                t(
                                                    "Windows 10/11 or Windows Server. CPU, memory, disks, services and Event Log errors through the agent.",
                                                ),
                                                AppWindow,
                                            ],
                                            [
                                                "mysql",
                                                t("MySQL database"),
                                                t(
                                                    "Connections, queries, size and availability of a MySQL server.",
                                                ),
                                                Database,
                                            ],
                                            [
                                                "redis",
                                                t("Redis server"),
                                                t(
                                                    "Memory, clients, commands and replication of a Redis server. A Redis Cluster behind a private network is monitored by the agent of its servers.",
                                                ),
                                                MemoryStick,
                                            ],
                                        ] as const
                                    ).map(([value, title, hint, Icon]) => (
                                        <button
                                            key={value}
                                            type="button"
                                            role="radio"
                                            aria-checked={
                                                value === "windows"
                                                    ? windows
                                                    : form.data.type ===
                                                          value &&
                                                      !(
                                                          value === "server" &&
                                                          windows
                                                      )
                                            }
                                            onClick={() => chooseType(value)}
                                            data-test={`type-${value}`}
                                            className={cn(
                                                "flex items-start gap-3 rounded-lg border bg-card p-4 text-left transition-colors",
                                                (
                                                    value === "windows"
                                                        ? windows
                                                        : form.data.type ===
                                                              value &&
                                                          !(
                                                              value ===
                                                                  "server" &&
                                                              windows
                                                          )
                                                )
                                                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                                                    : "hover:bg-muted/50",
                                            )}
                                        >
                                            <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                                            <span>
                                                <span className="block font-medium">
                                                    {title}
                                                </span>
                                                <span className="block text-sm text-muted-foreground">
                                                    {hint}
                                                </span>
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            )}

                            <div className="grid gap-2">
                                <Label htmlFor="name">{t("Server name")}</Label>
                                <Input
                                    id="name"
                                    value={form.data.name}
                                    onChange={(e) =>
                                        form.setData("name", e.target.value)
                                    }
                                    placeholder={t("e.g. Production web 1")}
                                />
                                <InputError message={form.errors.name} />
                            </div>

                            <div className="grid gap-4 sm:grid-cols-2">
                                <div className="grid gap-2">
                                    <Label htmlFor="provider">
                                        {t("Provider (optional)")}
                                    </Label>
                                    <Input
                                        id="provider"
                                        value={form.data.provider}
                                        onChange={(e) =>
                                            form.setData(
                                                "provider",
                                                e.target.value,
                                            )
                                        }
                                        placeholder={t("e.g. Hetzner")}
                                    />
                                    <InputError
                                        message={form.errors.provider}
                                    />
                                </div>
                                <div className="grid gap-2">
                                    <Label htmlFor="country">
                                        {t("Country (optional)")}
                                    </Label>
                                    <Select
                                        value={form.data.country || NO_COUNTRY}
                                        onValueChange={(value) =>
                                            form.setData(
                                                "country",
                                                value === NO_COUNTRY
                                                    ? ""
                                                    : value,
                                            )
                                        }
                                    >
                                        <SelectTrigger
                                            id="country"
                                            className="w-full"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectItem value={NO_COUNTRY}>
                                                {t("Not set")}
                                            </SelectItem>
                                            {countries.map((country) => (
                                                <SelectItem
                                                    key={country.code}
                                                    value={country.code}
                                                >
                                                    {country.name}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <InputError message={form.errors.country} />
                                </div>
                            </div>

                            <div className="grid gap-2">
                                <Label htmlFor="category">
                                    {t("Category (optional)")}
                                </Label>
                                <Select
                                    value={categoryChoice}
                                    onValueChange={chooseCategory}
                                >
                                    <SelectTrigger
                                        id="category"
                                        className="w-full"
                                    >
                                        <SelectValue />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value={NO_CATEGORY}>
                                            {t("No category")}
                                        </SelectItem>
                                        {categories.map((category) => (
                                            <SelectItem
                                                key={category.id}
                                                value={String(category.id)}
                                            >
                                                <span className="flex items-center gap-2">
                                                    <span
                                                        className={cn(
                                                            "size-2 rounded-full",
                                                            dotClass(
                                                                category.color,
                                                            ),
                                                        )}
                                                    />
                                                    {category.name}
                                                </span>
                                            </SelectItem>
                                        ))}
                                        <SelectItem value={NEW_CATEGORY}>
                                            {t("+ New category…")}
                                        </SelectItem>
                                    </SelectContent>
                                </Select>
                                {categoryChoice === NEW_CATEGORY && (
                                    <Input
                                        value={form.data.new_category}
                                        onChange={(e) =>
                                            form.setData(
                                                "new_category",
                                                e.target.value,
                                            )
                                        }
                                        placeholder={t("e.g. Production")}
                                    />
                                )}
                                <InputError
                                    message={
                                        form.errors.new_category ??
                                        form.errors.server_category_id
                                    }
                                />
                            </div>

                            <label className="flex cursor-pointer items-start gap-2 text-sm">
                                <Checkbox
                                    checked={form.data.in_maintenance}
                                    onCheckedChange={(checked) =>
                                        form.setData(
                                            "in_maintenance",
                                            checked === true,
                                        )
                                    }
                                    className="mt-0.5"
                                    data-test="in-maintenance"
                                />
                                <span>
                                    <span className="font-medium">
                                        {t("Maintenance")}
                                    </span>
                                    <span className="block text-muted-foreground">
                                        {t(
                                            "While on, this server raises no warnings and sends no notifications.",
                                        )}
                                    </span>
                                </span>
                            </label>

                            <label className="flex cursor-pointer items-start gap-2 text-sm">
                                <Checkbox
                                    checked={form.data.watch_enabled}
                                    onCheckedChange={(checked) =>
                                        form.setData(
                                            "watch_enabled",
                                            checked === true,
                                        )
                                    }
                                    className="mt-0.5"
                                    data-test="watch-enabled"
                                />
                                <span>
                                    <span className="font-medium">
                                        {t("Watch around the clock")}
                                    </span>
                                    <span className="block text-muted-foreground">
                                        {t(
                                            "Compares this server with its own normal behaviour as soon as data arrives, warns about unusual changes and disks that will fill up, and explains problems with an AI model.",
                                        )}
                                    </span>
                                </span>
                            </label>

                            {!isDatabase && (
                                <div className="grid gap-2">
                                    <Label htmlFor="report_interval">
                                        {t("How often the server reports")}
                                    </Label>
                                    <Select
                                        value={String(
                                            form.data.report_interval,
                                        )}
                                        onValueChange={(value) =>
                                            form.setData(
                                                "report_interval",
                                                Number(value),
                                            )
                                        }
                                    >
                                        <SelectTrigger
                                            id="report_interval"
                                            className="w-full sm:w-48"
                                            data-test="report-interval"
                                        >
                                            <SelectValue />
                                        </SelectTrigger>
                                        <SelectContent>
                                            {REPORT_INTERVALS.map((seconds) => (
                                                <SelectItem
                                                    key={seconds}
                                                    value={String(seconds)}
                                                >
                                                    {intervalLabel(seconds)}
                                                </SelectItem>
                                            ))}
                                        </SelectContent>
                                    </Select>
                                    <p className="text-sm text-muted-foreground">
                                        {t(
                                            "The agent sends its data this often. Every report is stored, so short intervals mean many more records. Agents older than 1.13 keep reporting once a minute. Servers read over SSH are read once a minute at best.",
                                        )}
                                    </p>
                                    <InputError
                                        message={form.errors.report_interval}
                                    />
                                </div>
                            )}

                            {!isDatabase && (
                                <label className="flex cursor-pointer items-start gap-2 text-sm">
                                    <Checkbox
                                        checked={form.data.has_docker}
                                        onCheckedChange={(checked) =>
                                            form.setData(
                                                "has_docker",
                                                checked === true,
                                            )
                                        }
                                        className="mt-0.5"
                                        data-test="has-docker"
                                    />
                                    <span>
                                        <span className="font-medium">
                                            {t("Docker")}
                                        </span>
                                        <span className="block text-muted-foreground">
                                            {t(
                                                "Docker runs on this server. Its containers are listed in the Docker section, where you can start, stop and restart them and read their logs.",
                                            )}
                                        </span>
                                    </span>
                                </label>
                            )}

                            {!isDatabase && (
                                <fieldset
                                    className="grid gap-3"
                                    data-test="file-watch"
                                >
                                    <legend className="text-sm font-medium">
                                        {t("Watch files for changes")}
                                    </legend>
                                    <p className="text-sm text-muted-foreground">
                                        {t(
                                            "Every 5 minutes the files in these directories are compared with the previous scan. Added, modified and deleted files are written to the logs and you get a notification. Only names, sizes, owners and checksums are read, never the content. With the agent the directories must be readable for its user; agents older than 1.14 do not watch files.",
                                        )}
                                    </p>
                                    <div className="grid gap-4 sm:grid-cols-2">
                                        <div className="grid content-start gap-2">
                                            <Label htmlFor="file_watch_paths">
                                                {t("Directories, one per line")}
                                            </Label>
                                            <textarea
                                                id="file_watch_paths"
                                                value={
                                                    form.data.file_watch_paths
                                                }
                                                onChange={(event) =>
                                                    form.setData(
                                                        "file_watch_paths",
                                                        event.target.value,
                                                    )
                                                }
                                                placeholder="/www/wwwroot"
                                                rows={4}
                                                maxLength={5000}
                                                spellCheck={false}
                                                className="w-full resize-y rounded-md border bg-background px-3 py-2 font-mono text-xs shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                            />
                                            <InputError
                                                message={
                                                    form.errors.file_watch_paths
                                                }
                                            />
                                        </div>
                                        <div className="grid content-start gap-2">
                                            <Label htmlFor="file_watch_excludes">
                                                {t("Skip these names")}
                                            </Label>
                                            <textarea
                                                id="file_watch_excludes"
                                                value={
                                                    form.data
                                                        .file_watch_excludes
                                                }
                                                onChange={(event) =>
                                                    form.setData(
                                                        "file_watch_excludes",
                                                        event.target.value,
                                                    )
                                                }
                                                rows={4}
                                                maxLength={5000}
                                                spellCheck={false}
                                                className="w-full resize-y rounded-md border bg-background px-3 py-2 font-mono text-xs shadow-xs outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50"
                                            />
                                            <p className="text-xs text-muted-foreground">
                                                {t(
                                                    "A file or directory name, * and ? allowed (*.log). With a slash it matches the end of the path (storage/framework).",
                                                )}
                                            </p>
                                            <InputError
                                                message={
                                                    form.errors
                                                        .file_watch_excludes
                                                }
                                            />
                                        </div>
                                    </div>
                                    {server?.file_watch_scanned_at && (
                                        <p className="text-xs text-muted-foreground">
                                            {t(
                                                "Last scan :time, :count files.",
                                                {
                                                    time: new Date(
                                                        server.file_watch_scanned_at,
                                                    ).toLocaleString(locale),
                                                    count: String(
                                                        server.file_watch_count ??
                                                            0,
                                                    ),
                                                },
                                            )}
                                        </p>
                                    )}
                                    {(server?.file_watch_missing ?? []).length >
                                        0 && (
                                        <p className="text-xs text-destructive">
                                            {t(
                                                "Not found on the server: :paths",
                                                {
                                                    paths: (
                                                        server?.file_watch_missing ??
                                                        []
                                                    ).join(", "),
                                                },
                                            )}
                                        </p>
                                    )}
                                </fieldset>
                            )}

                            <fieldset className="grid gap-3">
                                <legend className="text-sm font-medium">
                                    {t("Ignore warnings about")}
                                </legend>
                                <p className="text-sm text-muted-foreground">
                                    {t(
                                        "Ticked sources raise no warnings and send no notifications for this server.",
                                    )}
                                </p>
                                <div className="grid gap-2 sm:grid-cols-2">
                                    {ignorableAlerts.map(([key, label]) => (
                                        <label
                                            key={key}
                                            className="flex cursor-pointer items-center gap-2 text-sm"
                                        >
                                            <Checkbox
                                                checked={form.data.ignored_alerts.includes(
                                                    key,
                                                )}
                                                onCheckedChange={(checked) =>
                                                    form.setData(
                                                        "ignored_alerts",
                                                        checked
                                                            ? [
                                                                  ...form.data
                                                                      .ignored_alerts,
                                                                  key,
                                                              ]
                                                            : form.data.ignored_alerts.filter(
                                                                  (item) =>
                                                                      item !==
                                                                      key,
                                                              ),
                                                    )
                                                }
                                                data-test={`ignore-${key}`}
                                            />
                                            {t(label)}
                                        </label>
                                    ))}
                                </div>
                            </fieldset>
                        </>
                    )}

                    {step === 1 && (
                        <>
                            {!isDatabase && !windows && (
                                <div
                                    role="radiogroup"
                                    aria-label={t("How do we get the data?")}
                                    className="grid gap-3 sm:grid-cols-3"
                                >
                                    {(
                                        [
                                            [
                                                "agent",
                                                t("Agent only"),
                                                t(
                                                    "Recommended. A small program on the server sends the data to us. No IP allowlist, no stored passwords. No file manager or other SSH tools.",
                                                ),
                                                Radio,
                                            ],
                                            [
                                                "key",
                                                t("SSH key"),
                                                t(
                                                    "We log in over SSH, for files, Docker and other tools, and optionally for collecting data. More secure than a password, reusable across servers.",
                                                ),
                                                KeyRound,
                                            ],
                                            [
                                                "password",
                                                t("Password"),
                                                t(
                                                    "We log in over SSH with a password, for files, Docker and other tools, and optionally for collecting data. Simple, but weaker than a key.",
                                                ),
                                                Lock,
                                            ],
                                        ] as const
                                    ).map(([value, title, hint, Icon]) => (
                                        <button
                                            key={value}
                                            type="button"
                                            role="radio"
                                            aria-checked={
                                                form.data.auth_type === value
                                            }
                                            onClick={() => {
                                                form.setData(
                                                    "auth_type",
                                                    value,
                                                );
                                                form.clearErrors();
                                            }}
                                            className={cn(
                                                "flex items-start gap-3 rounded-lg border bg-card p-4 text-left transition-colors",
                                                form.data.auth_type === value
                                                    ? "border-primary bg-primary/5 ring-1 ring-primary"
                                                    : "hover:bg-muted/50",
                                            )}
                                        >
                                            <Icon className="mt-0.5 size-5 shrink-0 text-muted-foreground" />
                                            <span>
                                                <span className="block font-medium">
                                                    {title}
                                                </span>
                                                <span className="block text-sm text-muted-foreground">
                                                    {hint}
                                                </span>
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            )}

                            {isAgent && windows && (
                                <div className="space-y-3 rounded-lg border bg-muted/30 p-4 text-sm">
                                    <p className="font-medium">
                                        {t("How the agent works on Windows")}
                                    </p>
                                    <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
                                        <li>
                                            {t(
                                                "After saving you get one PowerShell command. Run it as administrator on the server.",
                                            )}
                                        </li>
                                        <li>
                                            {t(
                                                "It installs the agent as a Windows service that starts with Windows and updates itself.",
                                            )}
                                        </li>
                                        <li>
                                            {t(
                                                "Nothing connects into your server, so no port has to be opened. Tools that need SSH, such as files, are not available on Windows.",
                                            )}
                                        </li>
                                    </ul>
                                </div>
                            )}

                            {isAgent && !windows && (
                                <div className="space-y-3 rounded-lg border bg-muted/30 p-4 text-sm">
                                    <p className="font-medium">
                                        {t("How the agent works")}
                                    </p>
                                    <ul className="list-disc space-y-1.5 pl-5 text-muted-foreground">
                                        <li>
                                            {t(
                                                "After saving you get one command to run on the server (Debian or Ubuntu).",
                                            )}
                                        </li>
                                        <li>
                                            {t(
                                                "It installs the agent from the signed RackAtlas apt repository, so later updates are a normal apt upgrade.",
                                            )}
                                        </li>
                                        <li>
                                            {t(
                                                "The agent sends CPU, memory, disks and serious log entries every minute over HTTPS.",
                                            )}
                                        </li>
                                        <li>
                                            {t(
                                                "Nothing connects into your server, so no IP has to be allowed.",
                                            )}
                                        </li>
                                    </ul>
                                </div>
                            )}

                            {isMysql && !editing && (
                                <CreateUserCommand
                                    onUse={(username, password) =>
                                        form.setData((data) => ({
                                            ...data,
                                            username,
                                            password,
                                        }))
                                    }
                                />
                            )}

                            {!isAgent && !isDatabase && (
                                <JumpHostFields
                                    data={form.data}
                                    errors={form.errors}
                                    onChange={(field, value) => {
                                        form.setData((data) => ({
                                            ...data,
                                            [field]: value,
                                        }));
                                        form.clearErrors(field);
                                    }}
                                    keys={keys}
                                    onKeyCreated={(key) => {
                                        setKeys((current) => [...current, key]);
                                        form.setData(
                                            "jump_ssh_key_id",
                                            String(key.id),
                                        );
                                        form.clearErrors("jump_ssh_key_id");
                                    }}
                                    hasStoredPassword={hasStoredJumpPassword}
                                />
                            )}

                            {!isAgent && (
                                <>
                                    <div className="grid gap-4 sm:grid-cols-[1fr_7rem]">
                                        <div className="grid gap-2">
                                            <Label htmlFor="host">
                                                {usesJumpHost
                                                    ? t(
                                                          "Address as seen from the jump host",
                                                      )
                                                    : t("Host or IP address")}
                                            </Label>
                                            <Input
                                                id="host"
                                                value={form.data.host}
                                                onChange={(e) =>
                                                    form.setData(
                                                        "host",
                                                        e.target.value,
                                                    )
                                                }
                                                placeholder={
                                                    usesJumpHost
                                                        ? "10.0.0.5"
                                                        : "203.0.113.10"
                                                }
                                                autoComplete="off"
                                            />
                                            <InputError
                                                message={form.errors.host}
                                            />
                                        </div>
                                        <div className="grid gap-2">
                                            <Label htmlFor="port">
                                                {isMysql
                                                    ? t("MySQL port")
                                                    : isRedis
                                                      ? t("Redis port")
                                                      : t("SSH port")}
                                            </Label>
                                            <Input
                                                id="port"
                                                inputMode="numeric"
                                                value={form.data.port}
                                                onChange={(e) =>
                                                    form.setData(
                                                        "port",
                                                        e.target.value,
                                                    )
                                                }
                                            />
                                            <InputError
                                                message={form.errors.port}
                                            />
                                        </div>
                                    </div>

                                    <div className="grid gap-2">
                                        <Label htmlFor="username">
                                            {isRedis
                                                ? t("Username (optional)")
                                                : t("Username")}
                                        </Label>
                                        <Input
                                            id="username"
                                            value={form.data.username}
                                            onChange={(e) =>
                                                form.setData(
                                                    "username",
                                                    e.target.value,
                                                )
                                            }
                                            autoComplete="off"
                                        />
                                        <InputError
                                            message={form.errors.username}
                                        />
                                    </div>
                                </>
                            )}

                            {!isAgent && !isDatabase && (
                                <label className="flex cursor-pointer items-start gap-3 rounded-lg border bg-card p-4 text-sm">
                                    <Checkbox
                                        checked={form.data.uses_agent}
                                        onCheckedChange={(checked) =>
                                            form.setData(
                                                "uses_agent",
                                                checked === true,
                                            )
                                        }
                                        className="mt-0.5"
                                        data-test="uses-agent-checkbox"
                                    />
                                    <span>
                                        <span className="block font-medium">
                                            {t(
                                                "Collect the data with the agent",
                                            )}
                                        </span>
                                        <span className="block text-muted-foreground">
                                            {t(
                                                "The agent sends the metrics, so we do not poll the server over SSH. The SSH login is kept for files, Docker and other tools. After saving you get the install command.",
                                            )}
                                        </span>
                                    </span>
                                </label>
                            )}

                            {form.data.auth_type === "password" && (
                                <div className="grid gap-2">
                                    <Label htmlFor="password">
                                        {isRedis
                                            ? t("Password (optional)")
                                            : t("Password")}
                                    </Label>
                                    <PasswordInput
                                        id="password"
                                        value={form.data.password}
                                        onChange={(e) =>
                                            form.setData(
                                                "password",
                                                e.target.value,
                                            )
                                        }
                                        placeholder={
                                            editing
                                                ? t(
                                                      "Leave empty to keep the current password",
                                                  )
                                                : undefined
                                        }
                                        autoComplete="off"
                                    />
                                    <InputError
                                        message={form.errors.password}
                                    />
                                    <p className="text-xs text-muted-foreground">
                                        {t("The password is stored encrypted.")}
                                    </p>
                                </div>
                            )}

                            {form.data.auth_type === "key" && (
                                <div className="space-y-4">
                                    {keys.length > 0 && !addingKey && (
                                        <div className="grid gap-2">
                                            <Label htmlFor="ssh-key">
                                                {t("Choose an SSH key")}
                                            </Label>
                                            <Select
                                                value={form.data.ssh_key_id}
                                                onValueChange={(value) => {
                                                    form.setData(
                                                        "ssh_key_id",
                                                        value,
                                                    );
                                                    form.clearErrors(
                                                        "ssh_key_id",
                                                    );
                                                }}
                                            >
                                                <SelectTrigger
                                                    id="ssh-key"
                                                    className="w-full"
                                                >
                                                    <SelectValue
                                                        placeholder={t(
                                                            "Select a key…",
                                                        )}
                                                    />
                                                </SelectTrigger>
                                                <SelectContent>
                                                    {keys.map((key) => (
                                                        <SelectItem
                                                            key={key.id}
                                                            value={String(
                                                                key.id,
                                                            )}
                                                        >
                                                            {key.name}
                                                            <span className="ml-2 text-xs text-muted-foreground">
                                                                {key.algorithm}
                                                            </span>
                                                        </SelectItem>
                                                    ))}
                                                </SelectContent>
                                            </Select>
                                            <InputError
                                                message={form.errors.ssh_key_id}
                                            />
                                            {selectedKey && (
                                                <CopyField
                                                    label={t(
                                                        "Public key (add it to authorized_keys)",
                                                    )}
                                                    value={
                                                        selectedKey.public_key
                                                    }
                                                />
                                            )}
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                className="w-fit"
                                                onClick={() =>
                                                    setAddingKey(true)
                                                }
                                            >
                                                <Plus className="size-4" />
                                                {t(
                                                    "Generate or import a new key",
                                                )}
                                            </Button>
                                        </div>
                                    )}

                                    {(keys.length === 0 || addingKey) && (
                                        <div className="rounded-lg border bg-muted/30 p-4">
                                            <SshKeyCreator
                                                suggestedName={form.data.name}
                                                onCreated={keyAdded}
                                                onCancel={
                                                    keys.length > 0
                                                        ? () =>
                                                              setAddingKey(
                                                                  false,
                                                              )
                                                        : undefined
                                                }
                                            />
                                            <InputError
                                                message={form.errors.ssh_key_id}
                                            />
                                        </div>
                                    )}
                                </div>
                            )}
                        </>
                    )}

                    {step === 2 && (
                        <>
                            <dl className="divide-y rounded-lg border bg-card text-sm">
                                {[
                                    [t("Name"), form.data.name],
                                    ...(form.data.provider.trim() ||
                                    form.data.country
                                        ? [
                                              [
                                                  t("Location"),
                                                  [
                                                      form.data.provider.trim(),
                                                      form.data.country
                                                          ? countryName(
                                                                form.data
                                                                    .country,
                                                                locale,
                                                            )
                                                          : "",
                                                  ]
                                                      .filter(Boolean)
                                                      .join(" · "),
                                              ],
                                          ]
                                        : []),
                                    ...(isAgent
                                        ? []
                                        : [
                                              [
                                                  t("Address"),
                                                  `${form.data.username ? `${form.data.username}@` : ""}${form.data.host}:${form.data.port}`,
                                              ],
                                          ]),
                                    ...(usesJumpHost
                                        ? [
                                              [
                                                  t("Jump host"),
                                                  `${form.data.jump_username}@${form.data.jump_host}:${form.data.jump_port}`,
                                              ],
                                          ]
                                        : []),
                                    [
                                        t("Category"),
                                        categoryChoice === NEW_CATEGORY
                                            ? form.data.new_category
                                            : (selectedCategory?.name ??
                                              t("No category")),
                                    ],
                                    [
                                        t("Access"),
                                        isAgent
                                            ? t("Agent")
                                            : (form.data.auth_type === "key"
                                                  ? t("SSH key: :name", {
                                                        name:
                                                            selectedKey?.name ??
                                                            "",
                                                    })
                                                  : t("Password")) +
                                              (form.data.uses_agent
                                                  ? ` · ${t("data from the agent")}`
                                                  : ""),
                                    ],
                                ].map(([label, value]) => (
                                    <div
                                        key={label}
                                        className="flex justify-between gap-4 px-4 py-2.5"
                                    >
                                        <dt className="text-muted-foreground">
                                            {label}
                                        </dt>
                                        <dd className="min-w-0 truncate font-medium">
                                            {value}
                                        </dd>
                                    </div>
                                ))}
                            </dl>

                            {sendsViaAgent && (
                                <p className="rounded-lg border bg-muted/30 p-3 text-sm text-muted-foreground">
                                    {t(
                                        "After saving you get the install command for the server.",
                                    )}
                                </p>
                            )}

                            {!isAgent && (
                                <div className="space-y-3">
                                    <Button
                                        type="button"
                                        variant="outline"
                                        onClick={runTest}
                                        disabled={tester.processing}
                                        data-test="test-connection-button"
                                    >
                                        {tester.processing ? (
                                            <Spinner />
                                        ) : (
                                            <Wifi className="size-4" />
                                        )}
                                        {t("Test connection")}
                                    </Button>

                                    {testResult && (
                                        <div
                                            role="status"
                                            className={cn(
                                                "flex items-start gap-2 rounded-lg border bg-card p-3 text-sm",
                                                testResult.success
                                                    ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-700 dark:text-emerald-300"
                                                    : "border-red-500/30 bg-red-500/10 text-red-700 dark:text-red-300",
                                            )}
                                        >
                                            {testResult.success ? (
                                                <CheckCircle2 className="mt-0.5 size-4 shrink-0" />
                                            ) : (
                                                <XCircle className="mt-0.5 size-4 shrink-0" />
                                            )}
                                            <span>
                                                {testResult.message}
                                                {!testResult.success &&
                                                    ` ${t("You can still save the server and fix this later.")}`}
                                            </span>
                                        </div>
                                    )}

                                    {server?.ssh_host_fingerprint && (
                                        <div className="space-y-2 rounded-lg border bg-card p-3 text-sm">
                                            <p className="text-muted-foreground">
                                                {t(
                                                    "The host key of this server is pinned. If the server was reinstalled, reset it and the next connection pins the new one.",
                                                )}
                                            </p>
                                            <code className="block text-xs break-all">
                                                {server.ssh_host_fingerprint}
                                            </code>
                                            {server.jump_host_fingerprint && (
                                                <code className="block text-xs break-all">
                                                    {t("Jump host")}:{" "}
                                                    {
                                                        server.jump_host_fingerprint
                                                    }
                                                </code>
                                            )}
                                            <Button
                                                type="button"
                                                variant="outline"
                                                size="sm"
                                                onClick={() =>
                                                    router.delete(
                                                        ServerController.forgetHostKey.url(
                                                            server.id,
                                                        ),
                                                        {
                                                            preserveScroll: true,
                                                        },
                                                    )
                                                }
                                                data-test="forget-host-key-button"
                                            >
                                                {t("Reset host key")}
                                            </Button>
                                        </div>
                                    )}
                                </div>
                            )}
                        </>
                    )}
                </div>

                <div className="sticky bottom-0 z-10 flex items-center justify-between rounded-xl border bg-card/95 p-3 shadow-sm backdrop-blur">
                    {step === 0 ? (
                        <Button variant="ghost" asChild>
                            <Link href={index()}>{t("Cancel")}</Link>
                        </Button>
                    ) : (
                        <Button
                            variant="ghost"
                            type="button"
                            onClick={() => setStep(step - 1)}
                        >
                            {t("Back")}
                        </Button>
                    )}

                    {step < 2 ? (
                        <div className="flex gap-2">
                            <Button
                                type="button"
                                variant={editing ? "outline" : "default"}
                                onClick={next}
                            >
                                {t("Next")}
                            </Button>
                            {/* A new server needs the access step first, or it would silently become an agent one. */}
                            {(editing || step === 1) && (
                                <Button
                                    type="button"
                                    variant={editing ? "default" : "outline"}
                                    onClick={() => save(editing)}
                                    disabled={form.processing}
                                    data-test="save-now-button"
                                >
                                    {form.processing && <Spinner />}
                                    {editing
                                        ? t("Save changes")
                                        : t("Add server")}
                                </Button>
                            )}
                        </div>
                    ) : (
                        <Button
                            type="button"
                            onClick={() => save()}
                            disabled={form.processing}
                            data-test="save-server-button"
                        >
                            {form.processing ? (
                                <Spinner />
                            ) : (
                                <ServerCog className="size-4" />
                            )}
                            {editing
                                ? t("Save changes")
                                : sendsViaAgent
                                  ? t("Add server and get the install command")
                                  : t("Add server")}
                        </Button>
                    )}
                </div>
            </div>
        </>
    );
}

ServerWizard.layout = (props: { server: ServerFormData | null }) => ({
    breadcrumbs: [
        { title: "Servers", href: index() },
        {
            title: props.server ? "Edit server" : "Add server",
            href: index(),
        },
    ],
});
