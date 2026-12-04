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

import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { store } from '@/routes/ponds';
import { useForm } from '@inertiajs/react';
import { Loader2, User, Users } from 'lucide-react';
import React, { useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

type Sichtbarkeit = 'private' | 'team';

/**
 * Der Dialog "Neuer Pond" nach Seite 03 des App-Designs.
 *
 * Steht hier als eigener Baustein, weil ihn zwei Seiten oeffnen: die
 * Pond-Uebersicht und das Dashboard.
 */
export function NewPondDialog({ trigger }: { trigger: ReactNode }) {
    const { t } = useTranslation();
    const [open, setOpen] = useState(false);

    const { data, setData, post, processing, errors, reset } = useForm<{
        name: string;
        visibility: Sichtbarkeit;
        team_permission: 'read' | 'write';
    }>({ name: '', visibility: 'private', team_permission: 'write' });

    const submit = (e: React.FormEvent) => {
        e.preventDefault();

        post(store.url(), {
            preserveScroll: true,
            preserveState: true,
            onSuccess: () => {
                reset();
                setOpen(false);
            },
        });
    };

    const optionen: {
        wert: Sichtbarkeit;
        icon: ReactNode;
        titel: string;
        hinweis: string;
    }[] = [
        {
            wert: 'private',
            icon: <User className="size-4" />,
            titel: t('ponds:visibility.private_title'),
            hinweis: t('ponds:visibility.private_hint'),
        },
        {
            wert: 'team',
            icon: <Users className="size-4" />,
            titel: t('ponds:visibility.team_title'),
            hinweis: t('ponds:visibility.team_hint'),
        },
    ];

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>{trigger}</DialogTrigger>

            <DialogContent className="sm:max-w-lg">
                <DialogHeader>
                    <DialogTitle className="text-h2">
                        {t('ponds:dialog_title')}
                    </DialogTitle>
                    <DialogDescription className="text-body">
                        {t('ponds:dialog_text')}
                    </DialogDescription>
                </DialogHeader>

                <form onSubmit={submit} className="space-y-5">
                    <div className="space-y-2">
                        <Label htmlFor="name">{t('ponds:name')}</Label>
                        <Input
                            aria-invalid={!!errors.name}
                            id="name"
                            name="name"
                            autoFocus
                            value={data.name}
                            onChange={(e) => setData('name', e.target.value)}
                        />
                        {errors.name && (
                            <div className="text-small text-fehler">
                                {errors.name}
                            </div>
                        )}
                    </div>

                    <div className="space-y-2">
                        <Label>{t('ponds:visibility.label')}</Label>

                        <div className="grid gap-2">
                            {optionen.map((option) => {
                                const gewaehlt =
                                    data.visibility === option.wert;

                                return (
                                    <label
                                        key={option.wert}
                                        className={cn(
                                            'flex cursor-pointer items-start gap-3 rounded-md border p-4 transition-colors',
                                            gewaehlt
                                                ? 'border-primary bg-primary/8'
                                                : 'border-border hover:bg-muted/60',
                                        )}
                                    >
                                        <input
                                            type="radio"
                                            name="visibility"
                                            className="mt-0.5 size-4 accent-[var(--ps-primary)]"
                                            checked={gewaehlt}
                                            onChange={() =>
                                                setData(
                                                    'visibility',
                                                    option.wert,
                                                )
                                            }
                                        />
                                        <span className="grid gap-0.5">
                                            <span className="flex items-center gap-2 text-body font-semibold text-foreground">
                                                <span className="text-muted-foreground">
                                                    {option.icon}
                                                </span>
                                                {option.titel}
                                            </span>
                                            <span className="text-small text-muted-foreground">
                                                {option.hinweis}
                                            </span>
                                        </span>
                                    </label>
                                );
                            })}
                        </div>

                        {data.visibility === 'team' && (
                            <div className="flex items-center gap-2 pt-1 pl-1">
                                <input
                                    id="team_readonly"
                                    type="checkbox"
                                    className="size-4 accent-[var(--ps-primary)]"
                                    checked={data.team_permission === 'read'}
                                    onChange={(e) =>
                                        setData(
                                            'team_permission',
                                            e.target.checked ? 'read' : 'write',
                                        )
                                    }
                                />
                                <Label
                                    htmlFor="team_readonly"
                                    className="text-small font-normal text-muted-foreground"
                                >
                                    {t('ponds:visibility.team_readonly')}
                                </Label>
                            </div>
                        )}

                        <p className="text-small text-muted-foreground">
                            {t('ponds:visibility.changeable_later')}
                        </p>
                    </div>

                    <DialogFooter>
                        <DialogClose asChild>
                            <Button variant="outline" type="button" size="lg">
                                {t('ponds:cancel')}
                            </Button>
                        </DialogClose>

                        <Button type="submit" size="lg" disabled={processing}>
                            {processing && (
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                            )}
                            {t('ponds:create')}
                        </Button>
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}

export default NewPondDialog;
