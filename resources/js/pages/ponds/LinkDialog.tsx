'use client';

import { router } from '@inertiajs/react';
import axios from 'axios';
import * as React from 'react';
import { useTranslation } from 'react-i18next';
import { toast } from 'sonner';

import { Button } from '@/components/ui/button';
import {
    Dialog,
    DialogClose,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Check,
    Copy,
    Download,
    Eye,
    EyeOff,
    Loader2,
    Upload,
    Wand2,
} from 'lucide-react';

import LinkRecipientsField, {
    type RecipientDraft,
} from '@/pages/ponds/LinkRecipientsField';
import type { PondLink } from '@/pages/ponds/PondLinksTable';

interface Props {
    pondId: number;
    /** Ohne link: Anlegen. Mit link: Bearbeiten. */
    link?: PondLink;
    forcePasswordForLinks: boolean;
    forceExpirationDate: boolean;
    minLengthPassword: number;
    maxLinkDuration: number;
    trigger: React.ReactNode;
}

/**
 * Erzeugt ein Passwort aus dem Zeichenvorrat.
 *
 * Nutzt crypto.getRandomValues statt Math.random — letzteres ist nicht für
 * Sicherheitszwecke gedacht und bei bekanntem Startwert vorhersagbar.
 *
 * Ohne leicht verwechselbare Zeichen (0/O, 1/l/I), weil das Passwort oft
 * abgetippt oder vorgelesen wird.
 */
function generatePassword(length = 20): string {
    const alphabet =
        'abcdefghijkmnopqrstuvwxyzABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = new Uint32Array(length);
    crypto.getRandomValues(bytes);

    return Array.from(bytes, (b) => alphabet[b % alphabet.length]).join('');
}

/**
 * Ein Fähigkeits-Schalter.
 *
 * Bewusst ausserhalb von LinkDialog definiert: Eine im Rumpf definierte
 * Komponente gilt React bei jedem Render als neuer Typ, der Teilbaum wird
 * dann neu eingehaengt und das Eingabefeld verliert den Fokus.
 */
const CapabilityToggle = ({
    checked,
    onChange,
    icon,
    title,
    hint,
}: {
    checked: boolean;
    onChange: (v: boolean) => void;
    icon: React.ReactNode;
    title: string;
    hint: string;
}) => (
    <label
        className={`flex cursor-pointer items-start gap-3 rounded-lg border p-3 transition-colors ${
            checked ? 'border-primary bg-accent/40' : 'hover:bg-accent/20'
        }`}
    >
        <input
            type="checkbox"
            className="mt-1"
            checked={checked}
            onChange={(e) => onChange(e.target.checked)}
        />
        <span className="grid gap-0.5">
            <span className="flex items-center gap-2 text-sm font-medium">
                {icon}
                {title}
            </span>
            <span className="text-xs text-muted-foreground">{hint}</span>
        </span>
    </label>
);

export default function LinkDialog({
    pondId,
    link,
    forcePasswordForLinks,
    forceExpirationDate,
    minLengthPassword,
    maxLinkDuration,
    trigger,
}: Props) {
    const { t } = useTranslation();
    const isEdit = Boolean(link);

    const [open, setOpen] = React.useState(false);
    const [saving, setSaving] = React.useState(false);
    const [errors, setErrors] = React.useState<Record<string, string[]>>({});

    const [name, setName] = React.useState(link?.name ?? '');
    const [canDownload, setCanDownload] = React.useState(
        link?.can_download ?? true,
    );
    const [canUpload, setCanUpload] = React.useState(link?.can_upload ?? false);
    const [password, setPassword] = React.useState('');
    const [showPassword, setShowPassword] = React.useState(false);
    const [copied, setCopied] = React.useState(false);
    const [removePassword, setRemovePassword] = React.useState(false);

    // Pflicht nur beim Anlegen, oder wenn der Link noch keines hat. Beim
    // Bearbeiten heisst leer: unverändert lassen.
    const passwordRequired =
        forcePasswordForLinks && !(isEdit && link?.has_password);

    const generate = () => {
        const generated = generatePassword();
        setPassword(generated);
        setShowPassword(true);
        setRemovePassword(false);
        setCopied(false);
    };

    const copyPassword = async () => {
        await navigator.clipboard.writeText(password);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    };
    const [expiresAt, setExpiresAt] = React.useState(
        link?.expires_at ? String(link.expires_at).slice(0, 10) : '',
    );

    // Empfänger. Bestehende werden übernommen; wer entfernt wird, wird
    // serverseitig gesperrt statt gelöscht.
    const [recipients, setRecipients] = React.useState<RecipientDraft[]>(
        (link?.recipients ?? [])
            .filter((r) => !r.revoked)
            .map((r) => ({ email: r.email, name: r.name })),
    );
    const [sendMails, setSendMails] = React.useState(true);

    const reset = () => {
        setName(link?.name ?? '');
        setCanDownload(link?.can_download ?? true);
        setCanUpload(link?.can_upload ?? false);
        setPassword('');
        setShowPassword(false);
        setCopied(false);
        setRemovePassword(false);
        setExpiresAt(
            link?.expires_at ? String(link.expires_at).slice(0, 10) : '',
        );
        setRecipients(
            (link?.recipients ?? [])
                .filter((r) => !r.revoked)
                .map((r) => ({ email: r.email, name: r.name })),
        );
        setSendMails(true);
        setErrors({});
    };

    const handleOpenChange = (o: boolean) => {
        setOpen(o);
        if (!o) reset();
    };

    // Mindestens eine Fähigkeit — sonst wäre der Link wirkungslos.
    const noCapability = !canDownload && !canUpload;

    const maxDate = React.useMemo(() => {
        const d = new Date();
        d.setDate(d.getDate() + maxLinkDuration);
        return d.toISOString().slice(0, 10);
    }, [maxLinkDuration]);

    const submit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (noCapability) return;

        setSaving(true);
        setErrors({});

        const payload: Record<string, unknown> = {
            name,
            can_download: canDownload,
            can_upload: canUpload,
            expires_at: expiresAt || null,
        };
        if (password) payload.password = password;
        if (isEdit && removePassword) payload.remove_password = true;

        payload.recipients = recipients;
        payload.send_mails = sendMails;

        try {
            if (isEdit) {
                await axios.put(`/ponds/${pondId}/links/${link!.id}`, payload);
            } else {
                await axios.post(`/ponds/${pondId}/links`, payload);
            }

            toast.success(
                isEdit
                    ? t('ponds:details.links.updated')
                    : t('ponds:details.links.created'),
            );
            setOpen(false);
            reset();
            router.reload({ only: ['links'] });
        } catch (err: any) {
            if (err.response?.status === 422) {
                setErrors(err.response.data?.errors ?? {});
                if (err.response.data?.message && !err.response.data?.errors) {
                    toast.error(err.response.data.message);
                }
            } else {
                toast.error(err.response?.data?.message ?? err.message);
            }
        } finally {
            setSaving(false);
        }
    };

    return (
        <Dialog open={open} onOpenChange={handleOpenChange}>
            <DialogTrigger asChild>{trigger}</DialogTrigger>

            <DialogContent className="sm:max-w-[480px]">
                <form onSubmit={submit}>
                    <DialogHeader>
                        <DialogTitle>
                            {isEdit
                                ? t('ponds:details.links.edit_title')
                                : t('ponds:details.links.create_title')}
                        </DialogTitle>
                        <DialogDescription>
                            {t('ponds:details.links.dialog_description')}
                        </DialogDescription>
                    </DialogHeader>

                    <div className="mt-4 grid gap-4">
                        {/* Name */}
                        <div className="grid gap-2">
                            <Label htmlFor="link_name">
                                {t('ponds:details.links.field_name')}
                            </Label>
                            <Input
                                id="link_name"
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                disabled={saving}
                                aria-invalid={!!errors.name}
                            />
                            {errors.name && (
                                <p className="text-sm text-fehler">
                                    {errors.name[0]}
                                </p>
                            )}
                        </div>

                        {/* Fähigkeiten */}
                        <div className="grid gap-2">
                            <Label>
                                {t('ponds:details.links.field_capabilities')}
                            </Label>

                            <CapabilityToggle
                                checked={canDownload}
                                onChange={setCanDownload}
                                icon={<Download className="h-4 w-4" />}
                                title={t(
                                    'ponds:details.links.cap_download_title',
                                )}
                                hint={t(
                                    'ponds:details.links.cap_download_hint',
                                )}
                            />

                            <CapabilityToggle
                                checked={canUpload}
                                onChange={setCanUpload}
                                icon={<Upload className="h-4 w-4" />}
                                title={t(
                                    'ponds:details.links.cap_upload_title',
                                )}
                                hint={t('ponds:details.links.cap_upload_hint')}
                            />

                            {noCapability && (
                                <p className="text-sm text-fehler">
                                    {t('ponds:details.links.cap_required')}
                                </p>
                            )}
                            {canDownload && canUpload && (
                                <p className="text-xs text-muted-foreground">
                                    {t('ponds:details.links.cap_both_hint')}
                                </p>
                            )}
                        </div>

                        {/* Passwort */}
                        <div className="grid gap-2">
                            <Label htmlFor="link_password">
                                {t('ponds:details.links.field_password')}
                                {passwordRequired ? (
                                    <span
                                        className="ml-0.5 text-destructive"
                                        aria-hidden="true"
                                    >
                                        *
                                    </span>
                                ) : (
                                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                                        {t('ponds:details.links.optional')}
                                    </span>
                                )}
                            </Label>

                            <div className="flex gap-2">
                                <Input
                                    id="link_password"
                                    type={showPassword ? 'text' : 'password'}
                                    value={password}
                                    onChange={(e) => {
                                        setPassword(e.target.value);
                                        setCopied(false);
                                    }}
                                    disabled={saving || removePassword}
                                    required={passwordRequired}
                                    placeholder={
                                        isEdit && link?.has_password
                                            ? t(
                                                  'ponds:details.links.password_unchanged',
                                              )
                                            : ''
                                    }
                                    aria-invalid={!!errors.password}
                                    className="flex-1 font-mono"
                                />

                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    onClick={() => setShowPassword((v) => !v)}
                                    disabled={
                                        saving || removePassword || !password
                                    }
                                    title={t(
                                        showPassword
                                            ? 'ponds:details.links.hide'
                                            : 'ponds:details.links.show',
                                    )}
                                >
                                    {showPassword ? (
                                        <EyeOff className="h-4 w-4" />
                                    ) : (
                                        <Eye className="h-4 w-4" />
                                    )}
                                </Button>

                                <Button
                                    type="button"
                                    variant="outline"
                                    size="icon"
                                    onClick={copyPassword}
                                    disabled={saving || !password}
                                    title={t(
                                        'ponds:details.links.copy_password',
                                    )}
                                >
                                    {copied ? (
                                        <Check className="h-4 w-4 text-erfolg" />
                                    ) : (
                                        <Copy className="h-4 w-4" />
                                    )}
                                </Button>

                                <Button
                                    type="button"
                                    variant="outline"
                                    onClick={generate}
                                    disabled={saving || removePassword}
                                    title={t('ponds:details.links.generate')}
                                >
                                    <Wand2 className="mr-2 h-4 w-4" />
                                    {t('ponds:details.links.generate')}
                                </Button>
                            </div>

                            {password && (
                                <p className="text-xs text-muted-foreground">
                                    {t('ponds:details.links.note_it_down')}
                                </p>
                            )}
                            {errors.password && (
                                <p className="text-sm text-fehler">
                                    {errors.password[0]}
                                </p>
                            )}
                            <p className="text-xs text-muted-foreground">
                                {t('ponds:details.links.password_min', {
                                    count: minLengthPassword,
                                })}
                            </p>

                            {isEdit &&
                                link?.has_password &&
                                !forcePasswordForLinks && (
                                    <label className="flex items-center gap-2 text-xs text-muted-foreground">
                                        <input
                                            type="checkbox"
                                            checked={removePassword}
                                            onChange={(e) => {
                                                setRemovePassword(
                                                    e.target.checked,
                                                );
                                                if (e.target.checked)
                                                    setPassword('');
                                            }}
                                        />
                                        {t(
                                            'ponds:details.links.remove_password',
                                        )}
                                    </label>
                                )}
                        </div>

                        {/* Empfänger */}
                        <LinkRecipientsField
                            value={recipients}
                            onChange={setRecipients}
                            existing={link?.recipients ?? []}
                            disabled={saving}
                            hasPassword={
                                Boolean(password) ||
                                Boolean(link?.has_password && !removePassword)
                            }
                            sendMails={sendMails}
                            onSendMailsChange={setSendMails}
                        />

                        {/* Ablauf */}
                        <div className="grid gap-2">
                            <Label htmlFor="link_expires">
                                {t('ponds:details.links.field_expires')}
                                {!forceExpirationDate && (
                                    <span className="ml-1 text-xs font-normal text-muted-foreground">
                                        {t('ponds:details.links.optional')}
                                    </span>
                                )}
                            </Label>
                            <Input
                                id="link_expires"
                                type="date"
                                value={expiresAt}
                                min={new Date(Date.now() + 86400000)
                                    .toISOString()
                                    .slice(0, 10)}
                                max={maxDate}
                                onChange={(e) => setExpiresAt(e.target.value)}
                                disabled={saving}
                                aria-invalid={!!errors.expires_at}
                            />
                            {errors.expires_at && (
                                <p className="text-sm text-fehler">
                                    {errors.expires_at[0]}
                                </p>
                            )}
                        </div>
                    </div>

                    <DialogFooter className="mt-4">
                        <DialogClose asChild>
                            <Button
                                variant="outline"
                                type="button"
                                disabled={saving}
                            >
                                {t('common:actions.cancel')}
                            </Button>
                        </DialogClose>
                        <Button type="submit" disabled={saving || noCapability}>
                            {saving && (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            )}
                            {isEdit
                                ? t('common:actions.save')
                                : t('ponds:details.links.create_button')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
