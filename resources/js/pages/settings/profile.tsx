import ProfileController from '@/actions/App/Http/Controllers/Settings/ProfileController';
import { send } from '@/routes/verification';
import { type BreadcrumbItem, type SharedData } from '@/types';
import { Transition } from '@headlessui/react';
import { Form, Head, Link, usePage } from '@inertiajs/react';

import DeleteUser from '@/components/delete-user';
import InputError from '@/components/input-error';
import { SettingsSection } from '@/components/settings-section';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Avatar, AvatarFallback, AvatarImage } from '@/components/ui/avatar';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Select,
    SelectContent,
    SelectGroup,
    SelectItem,
    SelectLabel,
    SelectTrigger,
    SelectValue,
} from '@/components/ui/select';
import { useInitials } from '@/hooks/use-initials';
import AppLayout from '@/layouts/app-layout';
import SettingsLayout from '@/layouts/settings/layout';
import { edit } from '@/routes/profile';
import { Google, Microsoft } from 'developer-icons';
import { CircleAlertIcon } from 'lucide-react';
import { useEffect } from 'react';
import { useTranslation } from 'react-i18next';

export default function Profile({
    mustVerifyEmail,
    status,
    canDeleteAccount = true,
}: {
    mustVerifyEmail: boolean;
    status?: string;
    canDeleteAccount?: boolean;
}) {
    const { auth } = usePage<SharedData>().props;

    const { t, i18n } = useTranslation('settings');
    const userLocale = auth.user.locale;
    const getInitials = useInitials();

    const breadcrumbs: BreadcrumbItem[] = [
        {
            title: t('profile.breadcrumb'),
            href: edit().url,
        },
    ];

    useEffect(() => {
        if (userLocale) {
            i18n.changeLanguage(userLocale);
            console.log('Locale changed to:', userLocale);
        }
    }, [userLocale, i18n]);

    return (
        <AppLayout breadcrumbs={breadcrumbs}>
            <Head title={t('profile.head_title')} />

            <SettingsLayout>
                {auth.user.provider !== null && (
                    <>
                        <Alert className="mb-4 border-none bg-warnung-flaeche text-warnung">
                            <CircleAlertIcon />
                            <AlertTitle>{t('profile.linked_title')}</AlertTitle>
                            <AlertDescription className="text-warnung/80">
                                {t('profile.linked_description')}
                            </AlertDescription>
                        </Alert>

                        <Card className="w-full p-5">
                            <CardContent className="flex items-center justify-between p-0">
                                {/* Left */}
                                <div className="flex min-w-0 items-center gap-4">
                                    {auth.user.provider === 'google' ? (
                                        <Google className="size-14 rounded" />
                                    ) : (
                                        <Microsoft className="size-14 rounded" />
                                    )}

                                    <div className="min-w-0">
                                        <div className="truncate text-body font-semibold text-foreground">
                                            {auth.user.name}
                                        </div>
                                        <div className="truncate text-small text-muted-foreground">
                                            {auth.user.email}
                                        </div>
                                    </div>
                                </div>

                                {/* Right */}
                                <Avatar className="h-15 w-15 shrink-0">
                                    <AvatarImage
                                        src={auth.user.avatar}
                                        alt={auth.user.name}
                                    />
                                    <AvatarFallback>
                                        {getInitials(auth.user.name)}
                                    </AvatarFallback>
                                </Avatar>
                            </CardContent>
                        </Card>
                    </>
                )}
                <SettingsSection
                    title={t('profile.info_title')}
                    description={t('profile.info_description')}
                >
                    <Form
                        {...ProfileController.update.form()}
                        options={{
                            preserveScroll: true,
                        }}
                        className="space-y-6"
                    >
                        {({ processing, recentlySuccessful, errors }) => (
                            <>
                                <div className="grid gap-2">
                                    <Label htmlFor="name">
                                        {t('profile.name_label')}
                                    </Label>

                                    <Input
                                        id="name"
                                        className="mt-1 block w-full"
                                        defaultValue={auth.user.name}
                                        name="name"
                                        required
                                        autoComplete="name"
                                        placeholder={t(
                                            'profile.name_placeholder',
                                        )}
                                        aria-invalid={!!errors.name}
                                        disabled={auth.user.provider !== null}
                                    />

                                    <InputError
                                        className="mt-2"
                                        message={errors.name}
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="email">
                                        {t('profile.email_label')}
                                    </Label>

                                    <Input
                                        id="email"
                                        type="email"
                                        className="mt-1 block w-full"
                                        defaultValue={auth.user.email}
                                        name="email"
                                        required
                                        autoComplete="username"
                                        placeholder={t(
                                            'profile.email_placeholder',
                                        )}
                                        aria-invalid={!!errors.email}
                                        disabled={auth.user.provider !== null}
                                    />

                                    <InputError
                                        className="mt-2"
                                        message={errors.email}
                                    />
                                </div>

                                {mustVerifyEmail &&
                                    auth.user.email_verified_at === null && (
                                        <div>
                                            <p className="-mt-4 text-sm text-muted-foreground">
                                                {t('profile.email_unverified')}{' '}
                                                <Link
                                                    href={send()}
                                                    as="button"
                                                    className="text-foreground underline decoration-border underline-offset-4 transition-colors duration-300 ease-out hover:decoration-current!"
                                                >
                                                    {t('profile.email_resend')}
                                                </Link>
                                            </p>

                                            {status ===
                                                'verification-link-sent' && (
                                                <div className="mt-2 text-sm font-medium text-erfolg">
                                                    {t('profile.email_resent')}
                                                </div>
                                            )}
                                        </div>
                                    )}

                                <div className="grid gap-2">
                                    <Label htmlFor="locale">
                                        {t('profile.labels.locale')}
                                    </Label>

                                    <Select
                                        defaultValue={auth.user.locale || 'en'}
                                        name="locale"
                                    >
                                        <SelectTrigger>
                                            <SelectValue
                                                placeholder={t(
                                                    'profile.select_language',
                                                )}
                                            />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectGroup>
                                                <SelectLabel>
                                                    {t('profile.labels.locale')}
                                                </SelectLabel>
                                                <SelectItem value="en">
                                                    English
                                                </SelectItem>
                                                <SelectItem value="de">
                                                    Deutsch
                                                </SelectItem>
                                                <SelectItem value="nl">
                                                    Nederlands
                                                </SelectItem>
                                                <SelectItem value="fr">
                                                    Français
                                                </SelectItem>
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>

                                    <InputError
                                        className="mt-2"
                                        message={errors.locale}
                                    />
                                </div>

                                <div className="grid gap-2">
                                    <Label htmlFor="layout">
                                        {t('profile.labels.app_layout')}
                                    </Label>

                                    <Select
                                        defaultValue={auth.user.app_layout}
                                        name="app_layout"
                                    >
                                        <SelectTrigger>
                                            <SelectValue
                                                placeholder={t(
                                                    'profile.labels.select_layout',
                                                )}
                                            />
                                        </SelectTrigger>
                                        <SelectContent>
                                            <SelectGroup>
                                                <SelectLabel>
                                                    {t(
                                                        'profile.labels.app_layout',
                                                    )}
                                                </SelectLabel>
                                                <SelectItem value="sidebar">
                                                    {t('profile.sidebar')}
                                                </SelectItem>
                                                <SelectItem value="topnav">
                                                    {t('profile.topnav')}
                                                </SelectItem>
                                            </SelectGroup>
                                        </SelectContent>
                                    </Select>

                                    <InputError
                                        className="mt-2"
                                        message={errors.app_layout}
                                    />
                                </div>

                                <div className="flex items-center gap-4">
                                    <Button
                                        disabled={processing}
                                        data-test="update-profile-button"
                                    >
                                        {t('profile.save')}
                                    </Button>

                                    <Transition
                                        show={recentlySuccessful}
                                        enter="transition ease-in-out"
                                        enterFrom="opacity-0"
                                        leave="transition ease-in-out"
                                        leaveTo="opacity-0"
                                    >
                                        <p className="text-small text-erfolg">
                                            {t('profile.saved')}
                                        </p>
                                    </Transition>

                                    <Transition
                                        show={Object.keys(errors).length > 0}
                                        enter="transition ease-in-out"
                                        enterFrom="opacity-0"
                                        leave="transition ease-in-out"
                                        leaveTo="opacity-0"
                                    >
                                        <p className="text-small text-fehler">
                                            {t('profile.failed_to_save')}
                                        </p>
                                    </Transition>
                                </div>
                            </>
                        )}
                    </Form>
                </SettingsSection>

                {canDeleteAccount && <DeleteUser user={auth.user} />}
            </SettingsLayout>
        </AppLayout>
    );
}
