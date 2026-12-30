import { Plus } from "lucide-react";
import { useState } from "react";
import InputError from "@/components/input-error";
import PasswordInput from "@/components/password-input";
import CopyField from "@/components/servers/copy-field";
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
import { useTranslation } from "@/hooks/use-translation";
import type { SshKey } from "@/types";

export type JumpHostData = {
    use_jump_host: boolean;
    jump_host: string;
    jump_port: string;
    jump_username: string;
    jump_auth_type: "key" | "password";
    jump_password: string;
    jump_ssh_key_id: string;
};

type Props = {
    data: JumpHostData;
    errors: Partial<Record<keyof JumpHostData, string>>;
    onChange: <K extends keyof JumpHostData>(
        field: K,
        value: JumpHostData[K],
    ) => void;
    keys: SshKey[];
    onKeyCreated: (key: SshKey) => void;
    /** A password for the jump host is already stored, so it may stay empty. */
    hasStoredPassword: boolean;
};

export default function JumpHostFields({
    data,
    errors,
    onChange,
    keys,
    onKeyCreated,
    hasStoredPassword,
}: Props) {
    const { t } = useTranslation();
    const [addingKey, setAddingKey] = useState(false);
    const selectedKey = keys.find(
        (key) => String(key.id) === data.jump_ssh_key_id,
    );

    return (
        <div className="space-y-4 rounded-lg border bg-card p-4">
            <label className="flex cursor-pointer items-start gap-3 text-sm">
                <Checkbox
                    checked={data.use_jump_host}
                    onCheckedChange={(checked) =>
                        onChange("use_jump_host", checked === true)
                    }
                    className="mt-0.5"
                    data-test="jump-host-checkbox"
                />
                <span>
                    <span className="block font-medium">
                        {t("Connect through a jump host")}
                    </span>
                    <span className="block text-muted-foreground">
                        {t(
                            "For a server that is not reachable from the internet, such as a virtual machine on Proxmox. We log in to the jump host first and continue from there, so the address of the server may be a private one.",
                        )}
                    </span>
                </span>
            </label>

            {data.use_jump_host && (
                <div className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-[1fr_7rem]">
                        <div className="grid gap-2">
                            <Label htmlFor="jump-host">
                                {t("Jump host (public address)")}
                            </Label>
                            <Input
                                id="jump-host"
                                value={data.jump_host}
                                onChange={(e) =>
                                    onChange("jump_host", e.target.value)
                                }
                                placeholder="pve.example.com"
                                autoComplete="off"
                            />
                            <InputError message={errors.jump_host} />
                        </div>
                        <div className="grid gap-2">
                            <Label htmlFor="jump-port">{t("SSH port")}</Label>
                            <Input
                                id="jump-port"
                                inputMode="numeric"
                                value={data.jump_port}
                                onChange={(e) =>
                                    onChange("jump_port", e.target.value)
                                }
                            />
                            <InputError message={errors.jump_port} />
                        </div>
                    </div>

                    <div className="grid gap-4 sm:grid-cols-2">
                        <div className="grid content-start gap-2">
                            <Label htmlFor="jump-username">
                                {t("Username on the jump host")}
                            </Label>
                            <Input
                                id="jump-username"
                                value={data.jump_username}
                                onChange={(e) =>
                                    onChange("jump_username", e.target.value)
                                }
                                autoComplete="off"
                            />
                            <InputError message={errors.jump_username} />
                        </div>
                        <div className="grid content-start gap-2">
                            <Label htmlFor="jump-auth-type">
                                {t("Login to the jump host")}
                            </Label>
                            <Select
                                value={data.jump_auth_type}
                                onValueChange={(value) =>
                                    onChange(
                                        "jump_auth_type",
                                        value as JumpHostData["jump_auth_type"],
                                    )
                                }
                            >
                                <SelectTrigger
                                    id="jump-auth-type"
                                    className="w-full"
                                >
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="key">
                                        {t("SSH key")}
                                    </SelectItem>
                                    <SelectItem value="password">
                                        {t("Password")}
                                    </SelectItem>
                                </SelectContent>
                            </Select>
                            <InputError message={errors.jump_auth_type} />
                        </div>
                    </div>

                    {data.jump_auth_type === "password" && (
                        <div className="grid gap-2">
                            <Label htmlFor="jump-password">
                                {t("Password on the jump host")}
                            </Label>
                            <PasswordInput
                                id="jump-password"
                                value={data.jump_password}
                                onChange={(e) =>
                                    onChange("jump_password", e.target.value)
                                }
                                placeholder={
                                    hasStoredPassword
                                        ? t(
                                              "Leave empty to keep the current password",
                                          )
                                        : undefined
                                }
                                autoComplete="off"
                            />
                            <InputError message={errors.jump_password} />
                        </div>
                    )}

                    {data.jump_auth_type === "key" &&
                        (keys.length === 0 || addingKey ? (
                            <div className="rounded-lg border bg-muted/30 p-4">
                                <SshKeyCreator
                                    suggestedName={data.jump_host}
                                    onCreated={(key) => {
                                        onKeyCreated(key);
                                        setAddingKey(false);
                                    }}
                                    onCancel={
                                        keys.length > 0
                                            ? () => setAddingKey(false)
                                            : undefined
                                    }
                                />
                                <InputError message={errors.jump_ssh_key_id} />
                            </div>
                        ) : (
                            <div className="grid gap-2">
                                <Label htmlFor="jump-ssh-key">
                                    {t("SSH key for the jump host")}
                                </Label>
                                <Select
                                    value={data.jump_ssh_key_id}
                                    onValueChange={(value) =>
                                        onChange("jump_ssh_key_id", value)
                                    }
                                >
                                    <SelectTrigger
                                        id="jump-ssh-key"
                                        className="w-full"
                                    >
                                        <SelectValue
                                            placeholder={t("Select a key…")}
                                        />
                                    </SelectTrigger>
                                    <SelectContent>
                                        {keys.map((key) => (
                                            <SelectItem
                                                key={key.id}
                                                value={String(key.id)}
                                            >
                                                {key.name}
                                                <span className="ml-2 text-xs text-muted-foreground">
                                                    {key.algorithm}
                                                </span>
                                            </SelectItem>
                                        ))}
                                    </SelectContent>
                                </Select>
                                <InputError message={errors.jump_ssh_key_id} />
                                {selectedKey && (
                                    <CopyField
                                        label={t(
                                            "Public key (add it to authorized_keys)",
                                        )}
                                        value={selectedKey.public_key}
                                    />
                                )}
                                <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    className="w-fit"
                                    onClick={() => setAddingKey(true)}
                                >
                                    <Plus className="size-4" />
                                    {t("Generate or import a new key")}
                                </Button>
                            </div>
                        ))}
                </div>
            )}
        </div>
    );
}
