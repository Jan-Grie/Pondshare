'use client';

import * as React from 'react';
import { useTranslation } from 'react-i18next';

import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Check, Eye, Mail, Plus, Send, X } from 'lucide-react';

export interface RecipientDraft {
    email: string;
    name?: string | null;
}

export interface RecipientStatus extends RecipientDraft {
    id?: number;
    sent_at?: string | null;
    last_opened_at?: string | null;
    open_count?: number;
    revoked?: boolean;
}

interface Props {
    value: RecipientDraft[];
    onChange: (next: RecipientDraft[]) => void;
    /** Bestehende Empfänger mit ihrem Stand — nur beim Bearbeiten. */
    existing?: RecipientStatus[];
    disabled?: boolean;
    /** Ob der Link passwortgeschützt ist — steuert den Hinweistext. */
    hasPassword?: boolean;
    sendMails: boolean;
    onSendMailsChange: (value: boolean) => void;
}

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function LinkRecipientsField({
    value,
    onChange,
    existing = [],
    disabled = false,
    hasPassword = false,
    sendMails,
    onSendMailsChange,
}: Props) {
    const { t } = useTranslation();
    const [draftEmail, setDraftEmail] = React.useState('');
    const [draftName, setDraftName] = React.useState('');
    const [error, setError] = React.useState<string | null>(null);

    const add = () => {
        const email = draftEmail.trim().toLowerCase();

        if (!EMAIL_PATTERN.test(email)) {
            setError(t('ponds:details.recipients.invalid_email'));
            return;
        }

        if (value.some((r) => r.email.toLowerCase() === email)) {
            setError(t('ponds:details.recipients.duplicate'));
            return;
        }

        onChange([...value, { email, name: draftName.trim() || null }]);
        setDraftEmail('');
        setDraftName('');
        setError(null);
    };

    const remove = (email: string) =>
        onChange(
            value.filter((r) => r.email.toLowerCase() !== email.toLowerCase()),
        );

    /** Stand eines bereits angelegten Empfängers. */
    const statusOf = (email: string) =>
        existing.find((e) => e.email.toLowerCase() === email.toLowerCase());

    return (
        <div className="grid gap-2">
            <Label>{t('ponds:details.recipients.label')}</Label>
            <p className="text-xs text-muted-foreground">
                {t('ponds:details.recipients.hint')}
            </p>

            {/* Eingabe */}
            <div className="flex gap-2">
                <Input
                    type="email"
                    value={draftEmail}
                    onChange={(e) => {
                        setDraftEmail(e.target.value);
                        setError(null);
                    }}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            add();
                        }
                    }}
                    placeholder={t(
                        'ponds:details.recipients.email_placeholder',
                    )}
                    disabled={disabled}
                    className="flex-1"
                />
                <Input
                    type="text"
                    value={draftName}
                    onChange={(e) => setDraftName(e.target.value)}
                    onKeyDown={(e) => {
                        if (e.key === 'Enter') {
                            e.preventDefault();
                            add();
                        }
                    }}
                    placeholder={t('ponds:details.recipients.name_placeholder')}
                    disabled={disabled}
                    className="w-40"
                />
                <Button
                    type="button"
                    variant="outline"
                    onClick={add}
                    disabled={disabled}
                >
                    <Plus className="h-4 w-4" />
                </Button>
            </div>

            {error && <p className="text-sm text-fehler">{error}</p>}

            {/* Liste */}
            {value.length > 0 && (
                <div className="mt-1 divide-y divide-border rounded-lg border border-border">
                    {value.map((r) => {
                        const status = statusOf(r.email);

                        return (
                            <div
                                key={r.email}
                                className="flex items-center gap-2 px-3 py-2 text-sm"
                            >
                                <Mail className="h-4 w-4 shrink-0 text-muted-foreground" />

                                <span className="min-w-0 flex-1 truncate">
                                    {r.name ? `${r.name} · ` : ''}
                                    <span className="text-muted-foreground">
                                        {r.email}
                                    </span>
                                </span>

                                {status?.sent_at && (
                                    <Badge
                                        variant="outline"
                                        className="gap-1 font-normal"
                                    >
                                        <Send className="h-3 w-3" />
                                        {t('ponds:details.recipients.sent')}
                                    </Badge>
                                )}

                                {status?.last_opened_at && (
                                    <Badge
                                        variant="outline"
                                        className="gap-1 font-normal"
                                    >
                                        <Eye className="h-3 w-3" />
                                        {t('ponds:details.recipients.opened', {
                                            count: status.open_count ?? 1,
                                        })}
                                    </Badge>
                                )}

                                <Button
                                    type="button"
                                    size="icon"
                                    variant="ghost"
                                    onClick={() => remove(r.email)}
                                    disabled={disabled}
                                    title={t('ponds:details.recipients.remove')}
                                >
                                    <X className="h-4 w-4" />
                                </Button>
                            </div>
                        );
                    })}
                </div>
            )}

            {/* Versand */}
            {value.length > 0 && (
                <>
                    <label className="mt-1 flex items-start gap-2 text-sm">
                        <input
                            type="checkbox"
                            className="mt-1"
                            checked={sendMails}
                            onChange={(e) =>
                                onSendMailsChange(e.target.checked)
                            }
                            disabled={disabled}
                        />
                        <span className="grid gap-0.5">
                            <span>
                                {t('ponds:details.recipients.send_now')}
                            </span>
                            <span className="text-xs text-muted-foreground">
                                {hasPassword
                                    ? t(
                                          'ponds:details.recipients.send_hint_password',
                                      )
                                    : t('ponds:details.recipients.send_hint')}
                            </span>
                        </span>
                    </label>

                    {hasPassword && sendMails && (
                        <p className="flex items-start gap-1.5 rounded-lg bg-accent/40 px-3 py-2 text-xs text-muted-foreground">
                            <Check className="mt-0.5 h-3.5 w-3.5 shrink-0" />
                            {t('ponds:details.recipients.password_separate')}
                        </p>
                    )}
                </>
            )}

            <p className="text-xs text-muted-foreground">
                {t('ponds:details.recipients.general_link_note')}
            </p>
        </div>
    );
}
