import AppLogoIcon from '@/components/app-logo-icon';
import BrandBackground from '@/components/brand-background';
import InputError from '@/components/input-error';
import PoweredBy from '@/components/powered-by';
import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import { home } from '@/routes';
import { store as storeUploader } from '@/routes/uploads/uploader';
import { Form, Head, Link } from '@inertiajs/react';
import { UserRound } from 'lucide-react';
import { useTranslation } from 'react-i18next';

interface UploadUploaderProps {
    token: string;
    /** Vorschlag aus dem persönlichen Link, falls vorhanden. */
    suggested?: string | null;
    /** Adresse, an die der Link ging — für den Hinweistext. */
    recipient?: string | null;
}

export default function UploadUploader({
    token,
    suggested,
    recipient,
}: UploadUploaderProps) {
    const { t } = useTranslation('public');
    return (
        <div className="flex min-h-svh flex-col items-center justify-center gap-6 ps-outer-surface p-6 md:p-10">
            <BrandBackground />
            <Head title={t('upload.uploader.title')} />
            <div className="flex w-full max-w-md flex-col gap-6">
                <Link
                    href={home()}
                    className="flex items-center gap-2 self-center font-medium"
                >
                    <div className="flex h-9 w-9 items-center justify-center">
                        <AppLogoIcon className="size-9" />
                    </div>
                </Link>

                <Card className="rounded-xl">
                    <CardContent className="px-10 py-8">
                        <div className="mb-6 flex flex-col items-center gap-3 text-center">
                            <UserRound className="h-12 w-12 text-muted-foreground" />
                            <div>
                                <h1 className="text-xl font-semibold">
                                    {t('upload.uploader.title')}
                                </h1>
                                <p className="mt-1 text-sm text-muted-foreground">
                                    {recipient
                                        ? t(
                                              'upload.uploader.description_personal',
                                              { email: recipient },
                                          )
                                        : t('upload.uploader.description')}
                                </p>
                            </div>
                        </div>

                        <Form
                            {...storeUploader.form(token)}
                            className="flex flex-col gap-4"
                        >
                            {({ processing, errors }) => (
                                <>
                                    <div className="grid gap-2">
                                        <Label htmlFor="uploader_name">
                                            {t('upload.uploader.name_label')}
                                        </Label>
                                        <Input
                                            id="uploader_name"
                                            type="text"
                                            name="uploader_name"
                                            autoFocus
                                            required
                                            defaultValue={suggested ?? ''}
                                            placeholder={t(
                                                'upload.uploader.name_placeholder',
                                            )}
                                        />
                                        <InputError
                                            message={errors.uploader_name}
                                        />
                                    </div>
                                    <Button
                                        type="submit"
                                        className="w-full"
                                        disabled={processing}
                                    >
                                        {processing && <Spinner />}
                                        {t('upload.uploader.submit')}
                                    </Button>
                                </>
                            )}
                        </Form>
                    </CardContent>
                </Card>
            </div>
            <PoweredBy className="mt-6" />
        </div>
    );
}
