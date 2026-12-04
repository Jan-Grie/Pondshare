import InputError from '@/components/input-error';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Spinner } from '@/components/ui/spinner';
import PublicShell from '@/pages/public/PublicShell';
import { store as storeUploader } from '@/routes/uploads/uploader';
import { Form, Head } from '@inertiajs/react';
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
        <>
            <Head title={t('upload.uploader.title')} />

            <PublicShell
                title={t('upload.uploader.title')}
                description={
                    recipient
                        ? t('upload.uploader.description_personal', {
                              email: recipient,
                          })
                        : t('upload.uploader.description')
                }
            >
                <Form
                    {...storeUploader.form(token)}
                    className="mt-6 flex flex-col gap-4"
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
                                <InputError message={errors.uploader_name} />
                            </div>

                            <Button
                                type="submit"
                                size="lg"
                                className="w-full"
                                disabled={processing}
                            >
                                {processing && <Spinner />}
                                {t('upload.uploader.submit')}
                            </Button>
                        </>
                    )}
                </Form>
            </PublicShell>
        </>
    );
}
