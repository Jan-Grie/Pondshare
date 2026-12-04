import AppLogoIcon from '@/components/app-logo-icon';
import BrandBackground from '@/components/brand-background';
import { PondTile } from '@/components/icon-tile';
import InputError from '@/components/input-error';
import PoweredBy from '@/components/powered-by';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { verifyPassword } from '@/routes/uploads';
import { Form, Head } from '@inertiajs/react';
import { useTranslation } from 'react-i18next';

interface UploadPasswordProps {
    token: string;
    pond_name?: string | null;
    owner_name?: string | null;
    expires_at?: string | null;
}

export default function UploadPassword({
    token,
    pond_name,
    owner_name,
    expires_at,
}: UploadPasswordProps) {
    const { t, i18n } = useTranslation('public');

    return (
        <div className="flex min-h-svh flex-col items-center justify-center gap-6 ps-outer-surface p-6 md:p-10">
            <BrandBackground />
            <Head title={t('upload.password.title')} />

            <Card className="w-full max-w-md">
                <CardContent className="px-8 py-8">
                    <div className="flex flex-col items-center gap-4 text-center">
                        <AppLogoIcon className="size-14" />

                        <div className="space-y-2">
                            <h1 className="text-h2 text-foreground">
                                {owner_name
                                    ? t('upload.password.asked_by', {
                                          name: owner_name,
                                      })
                                    : t('upload.password.title')}
                            </h1>
                            <p className="text-body text-muted-foreground">
                                {t('upload.password.description_short')}
                            </p>
                        </div>
                    </div>

                    {pond_name && (
                        <div className="mt-6 flex items-center gap-3 rounded-md bg-muted p-3">
                            <PondTile />
                            <div className="min-w-0">
                                <p className="truncate text-body font-semibold text-foreground">
                                    {pond_name}
                                </p>
                                {expires_at && (
                                    <p className="text-small text-muted-foreground">
                                        {t('share.valid_until', {
                                            date: new Date(
                                                expires_at,
                                            ).toLocaleDateString(i18n.language),
                                        })}
                                    </p>
                                )}
                            </div>
                        </div>
                    )}

                    <Form
                        {...verifyPassword.form(token)}
                        className="mt-6 flex flex-col gap-4"
                    >
                        {({ processing, errors }) => (
                            <>
                                <div className="grid gap-2">
                                    <Label htmlFor="password">
                                        {t('upload.password.label')}
                                    </Label>
                                    <Input
                                        id="password"
                                        type="password"
                                        name="password"
                                        placeholder={t(
                                            'share.password.placeholder',
                                        )}
                                        autoFocus
                                        required
                                    />
                                    <InputError message={errors.password} />
                                </div>

                                <Button
                                    type="submit"
                                    size="lg"
                                    className="w-full"
                                    disabled={processing}
                                >
                                    {processing && <Spinner />}
                                    {t('upload.password.submit')}
                                </Button>
                            </>
                        )}
                    </Form>
                </CardContent>
            </Card>

            <PoweredBy />
        </div>
    );
}
