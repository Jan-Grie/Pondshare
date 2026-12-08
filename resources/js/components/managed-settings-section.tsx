import InputError from '@/components/input-error';
import { SettingsSection } from '@/components/settings-section';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectItem,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useForm } from '@inertiajs/react';
import { LockIcon } from 'lucide-react';
import { useTranslation } from 'react-i18next';

/**
 * One group from config/managed.php.
 *
 * Without knowing which fields exist: the server sends them along with
 * their type, and this component builds the inputs from that. A new group
 * is therefore an entry in the catalogue and a few translations, not a new
 * component.
 */

export type ManagedFieldType =
    | 'text'
    | 'email'
    | 'zahl'
    | 'auswahl'
    | 'schalter'
    | 'geheim';

export interface ManagedField {
    key: string;
    type: ManagedFieldType;
    options: string[] | null;
    env: string | null;
    value: string | number | boolean | null;
    is_set?: boolean;
}

export interface ManagedGroup {
    group: string;
    locked: boolean;
    fields: ManagedField[];
}

type Werte = Record<string, string | number | boolean>;

function anfangswerte(felder: ManagedField[]): Werte {
    const werte: Werte = {};

    for (const feld of felder) {
        // A secret never comes from the server — the field starts empty,
        // and leaving it empty means "do not change".
        werte[feld.key] =
            feld.type === 'geheim'
                ? ''
                : (feld.value ?? (feld.type === 'schalter' ? false : ''));
    }

    return werte;
}

export default function ManagedSettingsSection({
    gruppe,
}: {
    gruppe: ManagedGroup;
}) {
    const { t } = useTranslation('settings');
    const { data, setData, patch, processing, recentlySuccessful, errors } =
        useForm<Werte>(anfangswerte(gruppe.fields));

    const basis = `system_management.managed.${gruppe.group}`;

    function submit(e: React.FormEvent) {
        e.preventDefault();
        patch(`/settings/system/managed/${gruppe.group}`, {
            preserveScroll: true,
        });
    }

    return (
        <SettingsSection
            title={t(`${basis}.title`)}
            description={t(`${basis}.description`)}
        >
            {gruppe.locked && (
                <Alert className="mb-4">
                    <LockIcon />
                    <AlertDescription>
                        {t('system_management.managed.locked_notice')}
                    </AlertDescription>
                </Alert>
            )}

            <form onSubmit={submit} className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                    {gruppe.fields.map((feld) => (
                        <Feld
                            key={feld.key}
                            feld={feld}
                            basis={basis}
                            gesperrt={gruppe.locked}
                            wert={data[feld.key]}
                            setzen={(v) => setData(feld.key, v)}
                            fehler={
                                errors[feld.key as keyof Werte] as
                                    | string
                                    | undefined
                            }
                        />
                    ))}
                </div>

                {!gruppe.locked && (
                    <div className="flex items-center gap-4">
                        <Button type="submit" disabled={processing}>
                            {t('system_management.save')}
                        </Button>
                        {recentlySuccessful && (
                            <span className="text-small text-muted-foreground">
                                {t('system_management.saved')}
                            </span>
                        )}
                    </div>
                )}
            </form>
        </SettingsSection>
    );
}

function Feld({
    feld,
    basis,
    gesperrt,
    wert,
    setzen,
    fehler,
}: {
    feld: ManagedField;
    basis: string;
    gesperrt: boolean;
    wert: string | number | boolean;
    setzen: (wert: string | number | boolean) => void;
    fehler?: string;
}) {
    const { t } = useTranslation('settings');
    const beschriftung = t(`${basis}.fields.${feld.key}`);

    if (feld.type === 'schalter') {
        return (
            <div className="flex items-center gap-3 sm:col-span-2">
                <Checkbox
                    id={feld.key}
                    checked={!!wert}
                    disabled={gesperrt}
                    onCheckedChange={(checked) => setzen(!!checked)}
                />
                <Label htmlFor={feld.key}>{beschriftung}</Label>
            </div>
        );
    }

    return (
        <div className="grid gap-2">
            <Label htmlFor={feld.key}>{beschriftung}</Label>

            {feld.type === 'auswahl' ? (
                <Select
                    value={String(wert ?? '')}
                    disabled={gesperrt}
                    onValueChange={(v) => setzen(v)}
                >
                    <SelectTrigger id={feld.key}>
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        {(feld.options ?? []).map((option) => (
                            <SelectItem key={option} value={option}>
                                {/* Without a label the value itself is
                                    shown — better than an empty line or a
                                    raw translation key. */}
                                {t(`${basis}.options.${feld.key}.${option}`, {
                                    defaultValue: option,
                                })}
                            </SelectItem>
                        ))}
                    </SelectContent>
                </Select>
            ) : (
                <Input
                    id={feld.key}
                    type={
                        feld.type === 'geheim'
                            ? 'password'
                            : feld.type === 'zahl'
                              ? 'number'
                              : feld.type === 'email'
                                ? 'email'
                                : 'text'
                    }
                    value={String(wert ?? '')}
                    disabled={gesperrt}
                    autoComplete={
                        feld.type === 'geheim' ? 'new-password' : 'off'
                    }
                    // A stored secret stays empty here. The placeholder
                    // says that one exists; the browser never gets the
                    // value itself.
                    placeholder={
                        feld.type === 'geheim' && feld.is_set
                            ? '••••••••'
                            : undefined
                    }
                    onChange={(e) =>
                        setzen(
                            feld.type === 'zahl'
                                ? e.target.value === ''
                                    ? ''
                                    : Number(e.target.value)
                                : e.target.value,
                        )
                    }
                />
            )}

            <InputError message={fehler} />

            {gesperrt && feld.env && (
                <p className="text-small text-muted-foreground">{feld.env}</p>
            )}
        </div>
    );
}
