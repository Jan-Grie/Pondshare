import { Head, router, useForm, usePage } from '@inertiajs/react';
import {
    CheckCircle2,
    Loader2,
    Plus,
    Send,
    ServerCrash,
    Trash2,
    TriangleAlertIcon,
} from 'lucide-react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';

import { IconTile } from '@/components/icon-tile';
import InputError from '@/components/input-error';
import ManagedSettingsSection, {
    type ManagedGroup,
} from '@/components/managed-settings-section';
import { SettingsRow, SettingsSection } from '@/components/settings-section';
import {
    AlertDialog,
    AlertDialogAction,
    AlertDialogCancel,
    AlertDialogContent,
    AlertDialogDescription,
    AlertDialogFooter,
    AlertDialogHeader,
    AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { formatBytes } from '@/lib/formatBytes';
import { type BreadcrumbItem } from '@/types';

interface Domain {
    id: number;
    domain: string;
}

interface FailedJob {
    id: number;
    queue: string;
    job: string;
    failed_at: string;
}

interface LinkSettings {
    force_password_for_all_links: boolean;
    link_password_min_length: number;
    require_expiry_for_links: boolean;
    default_link_expiration_days: number;
    max_links_expiration_days: number;
    default_quota_gb: number;
    quota_email_warning_threshold: number;
}

interface Installation {
    version: string | null;
    commit: string | null;
    php: string;
    laravel: string;
    database: string;
    scheduler: {
        last_run: string | null;
        healthy: boolean;
    };
}

interface Props {
    installation: Installation;
    settings: {
        registration_enabled: boolean;
        restrict_registration_to_domains: boolean;
        sso_auto_provision: boolean;
    };
    // Bereiche aus config/managed.php. Die Oberflaeche kennt ihre Felder
    // nicht, sie baut sie aus dem, was der Server mitschickt.
    managed: Record<string, ManagedGroup>;
    linkSettings: LinkSettings;
    domains: Domain[];
    queue: {
        pending: number;
        failed: number;
        recent_failed: FailedJob[];
    };
    disk: {
        total: number | null;
        free: number | null;
        used_by_app: number;
    };
    branding: Branding;
}

interface Branding {
    app_name: string;
    logo: string | null;
    background: string | null;
    background_veil: boolean;
    primary_color: string | null;
    default_primary: string;
    palette: {
        primary: string;
        primary_hover: string;
        on_primary: string;
        dark_primary: string;
        dark_on_primary: string;
        contrast: number;
        dark_contrast: number;
    };
    white_labelled: boolean;
}

export default function SystemManagement({
    installation,
    settings,
    managed,
    linkSettings,
    domains,
    queue,
    disk,
    branding,
}: Props) {
    const { t } = useTranslation('settings');

    const breadcrumbs: BreadcrumbItem[] = [
        { title: t('system_management.breadcrumb'), href: '/settings/system' },
    ];

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('system_management.head_title')} />
            <SettingsLayout fullWidth>
                <div className="space-y-8">
                    <div className="space-y-1">
                        <h2 className="text-h2 text-foreground">
                            {t('system_management.title')}
                        </h2>
                        <p className="text-body text-muted-foreground">
                            {t('system_management.description')}
                        </p>
                    </div>
                    <InstallationSection installation={installation} />
                    <BrandingSection branding={branding} />
                    <RegistrationSection settings={settings} />
                    <LinkSettingsSection linkSettings={linkSettings} />
                    {/* Fehlt ein Bereich im Verzeichnis, faellt er hier
                        einfach weg, statt die Seite mitzunehmen. */}
                    {managed.mail && (
                        <ManagedSettingsSection gruppe={managed.mail} />
                    )}
                    <MailTestSection />
                    {managed.sso && (
                        <ManagedSettingsSection gruppe={managed.sso} />
                    )}
                    {managed.clamav && (
                        <ManagedSettingsSection gruppe={managed.clamav} />
                    )}
                    {managed.locale && (
                        <ManagedSettingsSection gruppe={managed.locale} />
                    )}

                    <DomainsSection domains={domains} />
                    <QueueSection queue={queue} />
                    <DiskSection disk={disk} />
                </div>
            </SettingsLayout>
        </AppLayout>
    );
}

/**
 * Woran man erkennt, ob die Installation gesund ist.
 *
 * Der Zeitplaner steht ganz oben: Laeuft er nicht, hoert alles Geplante
 * lautlos auf — Papierkorb leeren, misslungene Virenpruefungen wiederholen,
 * den Signaturstand nachfragen. Nichts davon schlaegt fehl, es passiert
 * nur nichts mehr. Darunter steht, welcher Stand ueberhaupt laeuft; ohne
 * diese Angabe bleibt bei einer Stoerung nur Raten.
 */
function InstallationSection({ installation }: { installation: Installation }) {
    const { t, i18n } = useTranslation('settings');

    const zeitplanerLaeuft = installation.scheduler.healthy;

    return (
        <SettingsSection
            title={t('system_management.installation_title')}
            description={t('system_management.installation_description')}
            bodyClassName="p-0"
        >
            <div className="flex flex-wrap items-center gap-4 border-b border-border p-5">
                <IconTile
                    variant="ruhig"
                    className={`size-11 [&>svg]:size-5 ${
                        zeitplanerLaeuft
                            ? 'bg-erfolg-flaeche text-erfolg'
                            : 'bg-warnung-flaeche text-warnung'
                    }`}
                >
                    {zeitplanerLaeuft ? (
                        <CheckCircle2 />
                    ) : (
                        <TriangleAlertIcon />
                    )}
                </IconTile>

                <div className="min-w-0 flex-1">
                    <p className="text-h2 text-foreground">
                        {t('system_management.scheduler_title')}
                    </p>
                    <p className="text-small text-muted-foreground">
                        {installation.scheduler.last_run
                            ? t('system_management.scheduler_last_run', {
                                  when: new Date(
                                      installation.scheduler.last_run,
                                  ).toLocaleTimeString(i18n.language),
                              })
                            : t('system_management.scheduler_never')}
                    </p>
                </div>

                <Badge
                    className={`px-2.5 py-1 ${
                        zeitplanerLaeuft
                            ? 'ps-status-erfolg'
                            : 'ps-status-warnung'
                    }`}
                >
                    {zeitplanerLaeuft
                        ? t('system_management.scheduler_running')
                        : t('system_management.scheduler_stopped')}
                </Badge>
            </div>

            {!zeitplanerLaeuft && (
                <p className="border-b border-border px-5 py-4 text-body text-muted-foreground">
                    {t('system_management.scheduler_hint')}
                </p>
            )}

            <div className="px-5 py-2">
                <SettingsRow
                    label={t('system_management.installation_version')}
                >
                    <span className="ps-zahlen">
                        {installation.version ?? '—'}
                        {installation.commit ? ` · ${installation.commit}` : ''}
                    </span>
                </SettingsRow>
                <SettingsRow label="PHP">
                    <span className="ps-zahlen">{installation.php}</span>
                </SettingsRow>
                <SettingsRow label="Laravel">
                    <span className="ps-zahlen">{installation.laravel}</span>
                </SettingsRow>
                <SettingsRow
                    label={t('system_management.installation_database')}
                >
                    {installation.database}
                </SettingsRow>
            </div>
        </SettingsSection>
    );
}

/**
 * Erscheinungsbild der Installation.
 *
 * Der Abschnitt schickt ein multipart-Formular, weil Logo und Hintergrund
 * Dateien sind. Inertia braucht dafuer POST — ein PATCH mit Dateien kaeme
 * bei PHP leer an.
 */
function BrandingSection({ branding }: { branding: Branding }) {
    const { t } = useTranslation('settings');

    const [farbe, setFarbe] = useState(
        branding.primary_color ?? branding.default_primary,
    );
    const [logoVorschau, setLogoVorschau] = useState<string | null>(
        branding.logo,
    );
    const [hintergrundVorschau, setHintergrundVorschau] = useState<
        string | null
    >(branding.background);

    const { data, setData, post, processing, recentlySuccessful, errors } =
        useForm<{
            app_name: string;
            logo: File | null;
            background: File | null;
            background_veil: boolean;
            primary_color: string;
            remove_logo: boolean;
            remove_background: boolean;
            reset_color: boolean;
        }>({
            app_name: branding.app_name,
            logo: null,
            background: null,
            background_veil: branding.background_veil,
            primary_color: branding.primary_color ?? branding.default_primary,
            remove_logo: false,
            remove_background: false,
            reset_color: false,
        });

    function submit(e: React.FormEvent) {
        e.preventDefault();
        post('/settings/system/branding', { forceFormData: true });
    }

    // Die Vorschau rechnet nicht nach, sondern zeigt die Werte, die der
    // Server zuletzt abgeleitet hat. Nach dem Speichern kommen sie frisch.
    const gespeicherteFarbe = branding.palette.primary;
    const kontrast = branding.palette.contrast;
    const kontrastReicht = kontrast >= 4.5;

    return (
        <SettingsSection
            title={t('system_management.branding_title')}
            description={t('system_management.branding_description')}
        >
            <form onSubmit={submit} className="space-y-6">
                <div className="grid gap-2">
                    <Label htmlFor="app_name">
                        {t('system_management.branding_name_label')}
                    </Label>
                    <Input
                        id="app_name"
                        value={data.app_name}
                        onChange={(e) => setData('app_name', e.target.value)}
                        className="max-w-sm"
                    />
                    <p className="text-small text-muted-foreground">
                        {t('system_management.branding_name_hint')}
                    </p>
                    <InputError message={errors.app_name} />
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="logo">
                        {t('system_management.branding_logo_label')}
                    </Label>
                    <div className="flex items-center gap-4">
                        {logoVorschau && (
                            <img
                                src={logoVorschau}
                                alt=""
                                className="h-12 w-12 rounded-md border object-contain p-1"
                            />
                        )}
                        <Input
                            id="logo"
                            type="file"
                            accept=".png,.jpg,.jpeg,.webp,.svg"
                            className="max-w-sm"
                            onChange={(e) => {
                                const datei = e.target.files?.[0] ?? null;
                                setData('logo', datei);
                                setData('remove_logo', false);
                                setLogoVorschau(
                                    datei
                                        ? URL.createObjectURL(datei)
                                        : branding.logo,
                                );
                            }}
                        />
                        {logoVorschau && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    setData('logo', null);
                                    setData('remove_logo', true);
                                    setLogoVorschau(null);
                                }}
                            >
                                {t('system_management.branding_remove')}
                            </Button>
                        )}
                    </div>
                    <p className="text-small text-muted-foreground">
                        {t('system_management.branding_logo_hint')}
                    </p>
                    <InputError message={errors.logo} />
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="background">
                        {t('system_management.branding_background_label')}
                    </Label>
                    <div className="flex items-center gap-4">
                        {hintergrundVorschau && (
                            <img
                                src={hintergrundVorschau}
                                alt=""
                                className="h-12 w-20 rounded-md border object-cover"
                            />
                        )}
                        <Input
                            id="background"
                            type="file"
                            accept=".png,.jpg,.jpeg,.webp"
                            className="max-w-sm"
                            onChange={(e) => {
                                const datei = e.target.files?.[0] ?? null;
                                setData('background', datei);
                                setData('remove_background', false);
                                setHintergrundVorschau(
                                    datei
                                        ? URL.createObjectURL(datei)
                                        : branding.background,
                                );
                            }}
                        />
                        {hintergrundVorschau && (
                            <Button
                                type="button"
                                variant="outline"
                                size="sm"
                                onClick={() => {
                                    setData('background', null);
                                    setData('remove_background', true);
                                    setHintergrundVorschau(null);
                                }}
                            >
                                {t('system_management.branding_remove')}
                            </Button>
                        )}
                    </div>
                    <p className="text-small text-muted-foreground">
                        {t('system_management.branding_background_hint')}
                    </p>
                    <InputError message={errors.background} />

                    <div className="mt-2 flex items-start gap-3">
                        <Checkbox
                            id="background_veil"
                            checked={data.background_veil}
                            onCheckedChange={(checked) =>
                                setData('background_veil', !!checked)
                            }
                        />
                        <div className="grid gap-1">
                            <Label htmlFor="background_veil">
                                {t('system_management.branding_veil_label')}
                            </Label>
                            <p className="text-small text-muted-foreground">
                                {t('system_management.branding_veil_hint')}
                            </p>
                        </div>
                    </div>
                </div>

                <div className="grid gap-2">
                    <Label htmlFor="primary_color">
                        {t('system_management.branding_color_label')}
                    </Label>
                    <div className="flex items-center gap-3">
                        <input
                            id="primary_color"
                            type="color"
                            value={farbe}
                            onChange={(e) => {
                                setFarbe(e.target.value);
                                setData('primary_color', e.target.value);
                                setData('reset_color', false);
                            }}
                            className="h-9 w-14 cursor-pointer rounded-md border bg-transparent p-1"
                        />
                        <Input
                            value={farbe}
                            onChange={(e) => {
                                setFarbe(e.target.value);
                                setData('primary_color', e.target.value);
                                setData('reset_color', false);
                            }}
                            className="w-32 ps-zahlen"
                        />
                        <Button
                            type="button"
                            variant="outline"
                            size="sm"
                            onClick={() => {
                                setFarbe(branding.default_primary);
                                setData(
                                    'primary_color',
                                    branding.default_primary,
                                );
                                setData('reset_color', true);
                            }}
                        >
                            {t('system_management.branding_reset_color')}
                        </Button>
                    </div>
                    <p className="text-small text-muted-foreground">
                        {t('system_management.branding_color_hint')}
                    </p>
                    <InputError message={errors.primary_color} />
                </div>

                {/* Vorschau mit den Werten, die der Server abgeleitet hat.
                    Zeigt zugleich, ob die Schrift auf der Flaeche liest —
                    manche Farben koennen das schlicht nicht. */}
                <div className="grid gap-2">
                    <Label>{t('system_management.branding_preview')}</Label>
                    <div className="flex items-center gap-3">
                        <span
                            className="inline-flex items-center rounded-[10px] px-5 py-3 text-sm font-medium"
                            style={{
                                backgroundColor: branding.palette.primary,
                                color: branding.palette.on_primary,
                            }}
                        >
                            {t('system_management.branding_preview_button')}
                        </span>
                        <span
                            className="inline-flex items-center rounded-[10px] px-5 py-3 text-sm font-medium"
                            style={{
                                backgroundColor: branding.palette.dark_primary,
                                color: branding.palette.dark_on_primary,
                            }}
                        >
                            {t('system_management.branding_preview_button')}
                        </span>
                        <span className="text-xs ps-zahlen text-muted-foreground">
                            {gespeicherteFarbe}
                        </span>
                    </div>
                    <p
                        className={`text-sm ${kontrastReicht ? 'text-muted-foreground' : 'text-warnung'}`}
                    >
                        {kontrastReicht
                            ? t('system_management.branding_contrast_ok', {
                                  value: kontrast,
                              })
                            : t('system_management.branding_contrast_low', {
                                  value: kontrast,
                              })}
                    </p>
                </div>

                <div className="flex items-center gap-4">
                    <Button type="submit" disabled={processing}>
                        {processing && (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        )}
                        {t('system_management.branding_save')}
                    </Button>
                    {recentlySuccessful && (
                        <p className="text-small text-muted-foreground">
                            {t('system_management.branding_saved')}
                        </p>
                    )}
                </div>
            </form>
        </SettingsSection>
    );
}

function RegistrationSection({ settings }: { settings: Props['settings'] }) {
    const { t } = useTranslation('settings');
    const { data, setData, patch, processing, recentlySuccessful } = useForm({
        registration_enabled: settings.registration_enabled,
        restrict_registration_to_domains:
            settings.restrict_registration_to_domains,
        sso_auto_provision: settings.sso_auto_provision,
    });

    function submit(e: React.FormEvent) {
        e.preventDefault();
        patch('/settings/system');
    }

    return (
        <SettingsSection
            title={t('system_management.registration_title')}
            description={t('system_management.registration_description')}
        >
            <form onSubmit={submit} className="space-y-4">
                <div className="flex items-center gap-3">
                    <Checkbox
                        id="registration_enabled"
                        checked={data.registration_enabled}
                        onCheckedChange={(checked) =>
                            setData('registration_enabled', !!checked)
                        }
                    />
                    <Label htmlFor="registration_enabled">
                        {t('system_management.registration_enabled_label')}
                    </Label>
                </div>
                <div className="flex items-center gap-3">
                    <Checkbox
                        id="restrict_domains"
                        checked={data.restrict_registration_to_domains}
                        onCheckedChange={(checked) =>
                            setData(
                                'restrict_registration_to_domains',
                                !!checked,
                            )
                        }
                    />
                    <Label htmlFor="restrict_domains">
                        {t('system_management.restrict_domains_label')}
                    </Label>
                </div>
                {/* Eigener Schalter, weil "Registrierung" und "Anmeldung
                    ueber einen Identitaetsanbieter" zwei verschiedene Fragen
                    sind. Die erlaubten Domains gelten hier weiter. */}
                <div className="flex items-start gap-3">
                    <Checkbox
                        id="sso_auto_provision"
                        className="mt-0.5"
                        checked={data.sso_auto_provision}
                        onCheckedChange={(checked) =>
                            setData('sso_auto_provision', !!checked)
                        }
                    />
                    <div className="grid gap-1">
                        <Label htmlFor="sso_auto_provision">
                            {t('system_management.sso_auto_provision_label')}
                        </Label>
                        <p className="text-small text-muted-foreground">
                            {t('system_management.sso_auto_provision_hint')}
                        </p>
                    </div>
                </div>
                <div className="flex items-center gap-4">
                    <Button type="submit" disabled={processing}>
                        {processing && (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        )}
                        {t('system_management.save')}
                    </Button>
                    {recentlySuccessful && (
                        <span className="text-small text-muted-foreground">
                            {t('system_management.saved')}
                        </span>
                    )}
                </div>
            </form>
        </SettingsSection>
    );
}

/**
 * Testnachricht verschicken.
 *
 * Ohne diese Möglichkeit bleibt eine falsche SMTP-Konfiguration unsichtbar:
 * Einladungen laufen über die Queue und scheitern dort still. Der Betreiber
 * erfährt davon erst, wenn ein Kunde sich meldet, dass nichts angekommen ist.
 */
function MailTestSection() {
    const { t } = useTranslation('settings');
    const page = usePage();
    // Ausdrücklich als string typisiert — ohne das leitet useForm aus einem
    // any-Wert einen zu tiefen Typ ab und TypeScript bricht ab.
    const ownEmail: string = (page.props as any)?.auth?.user?.email ?? '';
    const flash = (page.props as any)?.flash ?? {};

    const { data, setData, post, processing, errors, recentlySuccessful } =
        useForm<{ email: string }>({
            email: ownEmail,
        });

    function send(e: React.FormEvent) {
        e.preventDefault();
        post('/settings/system/test-mail', { preserveScroll: true });
    }

    return (
        <SettingsSection
            title={t('system_management.mail_test_title')}
            description={t('system_management.mail_test_description')}
        >
            <form onSubmit={send} className="flex max-w-sm gap-2">
                <div className="flex-1">
                    <Input
                        type="email"
                        value={data.email}
                        onChange={(e) => setData('email', e.target.value)}
                        placeholder={t(
                            'system_management.mail_test_placeholder',
                        )}
                    />
                    <InputError message={errors.email} className="mt-1" />
                </div>
                <Button
                    type="submit"
                    disabled={processing || !data.email.trim()}
                >
                    <Send className="mr-1 h-4 w-4" />
                    {t('system_management.mail_test_button')}
                </Button>
            </form>
            {flash.success && (
                <p className="text-sm text-erfolg">{flash.success}</p>
            )}

            {/* Die eigentliche Fehlermeldung des Mailservers — der Grund,
                warum diese Funktion ueberhaupt existiert. */}
            {flash.error && (
                <p className="rounded-lg bg-destructive/10 px-3 py-2 text-sm text-destructive">
                    {flash.error}
                </p>
            )}

            {recentlySuccessful && !flash.success && !flash.error && (
                <p className="text-sm text-erfolg">
                    {t('system_management.mail_test_queued')}
                </p>
            )}
        </SettingsSection>
    );
}

function DomainsSection({ domains }: { domains: Domain[] }) {
    const { t } = useTranslation('settings');
    const [deleteTarget, setDeleteTarget] = useState<Domain | null>(null);
    const { data, setData, post, processing, errors, reset } = useForm({
        domain: '',
    });

    function addDomain(e: React.FormEvent) {
        e.preventDefault();
        post('/settings/system/domains', {
            onSuccess: () => reset(),
        });
    }

    function confirmDelete(domain: Domain) {
        setDeleteTarget(domain);
    }

    function deleteDomain() {
        if (!deleteTarget) return;
        router.delete(`/settings/system/domains/${deleteTarget.id}`, {
            onSuccess: () => setDeleteTarget(null),
        });
    }

    return (
        <SettingsSection
            title={t('system_management.domains_title')}
            description={t('system_management.domains_description')}
        >
            <form onSubmit={addDomain} className="flex max-w-sm gap-2">
                <div className="flex-1">
                    <Input
                        value={data.domain}
                        onChange={(e) => setData('domain', e.target.value)}
                        placeholder={t(
                            'system_management.domains_add_placeholder',
                        )}
                    />
                    <InputError message={errors.domain} className="mt-1" />
                </div>
                <Button
                    type="submit"
                    disabled={processing || !data.domain.trim()}
                >
                    <Plus className="mr-1 h-4 w-4" />
                    {t('system_management.domains_add_button')}
                </Button>
            </form>

            {domains.length === 0 ? (
                <p className="text-small text-muted-foreground">
                    {t('system_management.domains_empty')}
                </p>
            ) : (
                <div className="flex max-w-sm flex-col gap-2">
                    {domains.map((domain) => (
                        <div
                            key={domain.id}
                            className="flex items-center justify-between rounded-md border px-3 py-2"
                        >
                            <span className="font-mono text-sm">
                                {domain.domain}
                            </span>
                            <Button
                                variant="ghost"
                                size="icon"
                                className="h-7 w-7 text-destructive hover:text-destructive"
                                title={t(
                                    'system_management.domains_delete_title',
                                )}
                                onClick={() => confirmDelete(domain)}
                            >
                                <Trash2 className="h-4 w-4" />
                            </Button>
                        </div>
                    ))}
                </div>
            )}

            <AlertDialog
                open={!!deleteTarget}
                onOpenChange={(open) => !open && setDeleteTarget(null)}
            >
                <AlertDialogContent>
                    <AlertDialogHeader className="items-center text-center">
                        <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/20 dark:bg-destructive/35">
                            <TriangleAlertIcon className="size-6 text-destructive" />
                        </div>
                        <AlertDialogTitle>
                            {t('system_management.domains_delete_dialog_title')}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t(
                                'system_management.domains_delete_dialog_description',
                                {
                                    domain: deleteTarget?.domain ?? '',
                                },
                            )}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>
                            {t('system_management.domains_delete_cancel')}
                        </AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-destructive text-white hover:bg-destructive dark:bg-destructive/60"
                            onClick={deleteDomain}
                        >
                            {t('system_management.domains_delete_confirm')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </SettingsSection>
    );
}

function QueueSection({ queue }: { queue: Props['queue'] }) {
    const { t } = useTranslation('settings');
    const [showClearDialog, setShowClearDialog] = useState(false);

    function clearFailed() {
        router.delete('/settings/system/failed-jobs', {
            onSuccess: () => setShowClearDialog(false),
        });
    }

    return (
        <SettingsSection
            title={t('system_management.queue_title')}
            description={t('system_management.queue_description')}
        >
            <div className="flex flex-wrap gap-10">
                <div>
                    <p className="text-small text-muted-foreground">
                        {t('system_management.queue_pending')}
                    </p>
                    <p className="text-h1 ps-zahlen text-foreground">
                        {queue.pending}
                    </p>
                </div>
                <div>
                    <p className="text-small text-muted-foreground">
                        {t('system_management.queue_failed')}
                    </p>
                    <p
                        className={`text-h1 ps-zahlen ${
                            queue.failed > 0 ? 'text-fehler' : 'text-foreground'
                        }`}
                    >
                        {queue.failed}
                    </p>
                </div>
            </div>

            {queue.failed > 0 && (
                <>
                    <div className="space-y-2">
                        <p className="text-sm font-medium">
                            {t('system_management.queue_recent_failed')}
                        </p>
                        <div className="max-w-2xl overflow-hidden rounded-md border border-border">
                            <table className="w-full text-sm">
                                <thead className="bg-muted/50">
                                    <tr>
                                        <th className="px-3 py-2 text-left font-medium">
                                            {t('system_management.queue_job')}
                                        </th>
                                        <th className="px-3 py-2 text-left font-medium">
                                            {t(
                                                'system_management.queue_failed_at',
                                            )}
                                        </th>
                                    </tr>
                                </thead>
                                <tbody>
                                    {queue.recent_failed.map((job) => (
                                        <tr key={job.id} className="border-t">
                                            <td className="px-3 py-2 font-mono text-xs">
                                                {job.job}
                                            </td>
                                            <td className="px-3 py-2 text-muted-foreground">
                                                {new Date(
                                                    job.failed_at,
                                                ).toLocaleString()}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>

                    <Button
                        variant="destructive"
                        onClick={() => setShowClearDialog(true)}
                    >
                        <ServerCrash className="mr-2 h-4 w-4" />
                        {t('system_management.queue_clear_failed')}
                    </Button>
                </>
            )}

            {queue.failed === 0 && (
                <p className="text-small text-muted-foreground">
                    {t('system_management.queue_no_failed')}
                </p>
            )}

            <AlertDialog
                open={showClearDialog}
                onOpenChange={setShowClearDialog}
            >
                <AlertDialogContent>
                    <AlertDialogHeader className="items-center text-center">
                        <div className="mx-auto mb-2 flex size-12 items-center justify-center rounded-full bg-destructive/20 dark:bg-destructive/35">
                            <TriangleAlertIcon className="size-6 text-destructive" />
                        </div>
                        <AlertDialogTitle>
                            {t(
                                'system_management.queue_clear_failed_dialog_title',
                            )}
                        </AlertDialogTitle>
                        <AlertDialogDescription>
                            {t(
                                'system_management.queue_clear_failed_dialog_description',
                            )}
                        </AlertDialogDescription>
                    </AlertDialogHeader>
                    <AlertDialogFooter>
                        <AlertDialogCancel>
                            {t('system_management.queue_clear_failed_cancel')}
                        </AlertDialogCancel>
                        <AlertDialogAction
                            className="bg-destructive text-white hover:bg-destructive dark:bg-destructive/60"
                            onClick={clearFailed}
                        >
                            {t('system_management.queue_clear_failed_confirm')}
                        </AlertDialogAction>
                    </AlertDialogFooter>
                </AlertDialogContent>
            </AlertDialog>
        </SettingsSection>
    );
}

function DiskSection({ disk }: { disk: Props['disk'] }) {
    const { t } = useTranslation('settings');

    const total = disk.total ?? 0;
    const free = disk.free ?? 0;
    const usedByApp = disk.used_by_app ?? 0;
    const otherUsed = total > 0 ? Math.max(0, total - free - usedByApp) : 0;

    const toPercent = (v: number) =>
        total > 0 ? Math.round((v / total) * 1000) / 10 : 0;

    return (
        <SettingsSection
            title={t('system_management.disk_title')}
            description={t('system_management.disk_description')}
        >
            {disk.total === null ? (
                <p className="text-small text-muted-foreground">
                    {t('system_management.disk_unknown')}
                </p>
            ) : (
                <div className="flex flex-col gap-2">
                    <DiskRow
                        label={t('system_management.disk_used_by_app')}
                        value={formatBytes(usedByApp)}
                        percent={toPercent(usedByApp)}
                    />
                    <DiskRow
                        label={t('system_management.disk_other_used')}
                        value={formatBytes(otherUsed)}
                        percent={toPercent(otherUsed)}
                    />
                    <DiskRow
                        label={t('system_management.disk_free')}
                        value={formatBytes(free)}
                        percent={toPercent(free)}
                    />
                    <div className="mt-1 border-t pt-3">
                        <div className="flex items-baseline justify-between text-sm">
                            <span className="text-muted-foreground">
                                {t('system_management.disk_total')}
                            </span>
                            <span className="font-semibold">
                                {formatBytes(disk.total!)}
                            </span>
                        </div>
                    </div>
                </div>
            )}
        </SettingsSection>
    );
}

function DiskRow({
    label,
    value,
    percent,
}: {
    label: string;
    value: string;
    percent: number;
}) {
    return (
        <div className="flex items-baseline justify-between text-sm">
            <span className="text-muted-foreground">{label}</span>
            <span className="font-mono font-medium">
                {value}
                <span className="ml-2 text-xs text-muted-foreground">
                    {percent.toFixed(1)}%
                </span>
            </span>
        </div>
    );
}

function LinkSettingsSection({ linkSettings }: { linkSettings: LinkSettings }) {
    const { t } = useTranslation('settings');
    const { data, setData, patch, processing, recentlySuccessful } = useForm({
        force_password_for_all_links: linkSettings.force_password_for_all_links,
        link_password_min_length: linkSettings.link_password_min_length,
        require_expiry_for_links: linkSettings.require_expiry_for_links,
        default_link_expiration_days: linkSettings.default_link_expiration_days,
        max_links_expiration_days: linkSettings.max_links_expiration_days,
        default_quota_gb: linkSettings.default_quota_gb,
        quota_email_warning_threshold:
            linkSettings.quota_email_warning_threshold,
    });

    function submit(e: React.FormEvent) {
        e.preventDefault();
        patch('/settings/system/link-settings');
    }

    return (
        <SettingsSection
            title={t('system_management.link_settings_title')}
            description={t('system_management.link_settings_description')}
        >
            <form onSubmit={submit} className="max-w-lg space-y-4">
                <div className="flex items-center gap-3">
                    <Checkbox
                        id="force_password"
                        checked={data.force_password_for_all_links}
                        onCheckedChange={(checked) =>
                            setData('force_password_for_all_links', !!checked)
                        }
                    />
                    <Label htmlFor="force_password">
                        {t('system_management.link_force_password_label')}
                    </Label>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <Label htmlFor="min_password_length">
                            {t(
                                'system_management.link_password_min_length_label',
                            )}
                        </Label>
                        <Input
                            id="min_password_length"
                            type="number"
                            min={4}
                            max={64}
                            value={data.link_password_min_length}
                            onChange={(e) =>
                                setData(
                                    'link_password_min_length',
                                    parseInt(e.target.value) || 4,
                                )
                            }
                        />
                    </div>

                    <div className="space-y-1">
                        <Label htmlFor="quota_warning">
                            {t('system_management.link_quota_warning_label')}
                        </Label>
                        <Input
                            id="quota_warning"
                            type="number"
                            min={1}
                            max={100}
                            value={data.quota_email_warning_threshold}
                            onChange={(e) =>
                                setData(
                                    'quota_email_warning_threshold',
                                    parseInt(e.target.value) || 80,
                                )
                            }
                        />
                    </div>
                </div>

                <div className="flex items-center gap-3">
                    <Checkbox
                        id="require_expiry"
                        checked={data.require_expiry_for_links}
                        onCheckedChange={(checked) =>
                            setData('require_expiry_for_links', !!checked)
                        }
                    />
                    <Label htmlFor="require_expiry">
                        {t('system_management.link_require_expiry_label')}
                    </Label>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <div className="space-y-1">
                        <Label htmlFor="default_expiry">
                            {t('system_management.link_default_expiry_label')}
                        </Label>
                        <Input
                            id="default_expiry"
                            type="number"
                            min={1}
                            max={3650}
                            value={data.default_link_expiration_days}
                            onChange={(e) =>
                                setData(
                                    'default_link_expiration_days',
                                    parseInt(e.target.value) || 30,
                                )
                            }
                        />
                    </div>

                    <div className="space-y-1">
                        <Label htmlFor="max_expiry">
                            {t('system_management.link_max_expiry_label')}
                        </Label>
                        <Input
                            id="max_expiry"
                            type="number"
                            min={1}
                            max={3650}
                            value={data.max_links_expiration_days}
                            onChange={(e) =>
                                setData(
                                    'max_links_expiration_days',
                                    parseInt(e.target.value) || 365,
                                )
                            }
                        />
                    </div>
                </div>

                <div className="space-y-1">
                    <Label htmlFor="default_quota">
                        {t('system_management.link_default_quota_label')}
                    </Label>
                    <Input
                        id="default_quota"
                        type="number"
                        min={0}
                        step={0.5}
                        value={data.default_quota_gb}
                        onChange={(e) =>
                            setData(
                                'default_quota_gb',
                                parseFloat(e.target.value) || 0,
                            )
                        }
                    />
                </div>

                <div className="flex items-center gap-4">
                    <Button type="submit" disabled={processing}>
                        {processing && (
                            <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                        )}
                        {t('system_management.link_save')}
                    </Button>
                    {recentlySuccessful && (
                        <span className="text-small text-muted-foreground">
                            {t('system_management.link_saved')}
                        </span>
                    )}
                </div>
            </form>
        </SettingsSection>
    );
}
