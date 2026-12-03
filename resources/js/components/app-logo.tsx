import { usePage } from '@inertiajs/react';

import { cn } from '@/lib/utils';
import AppLogoIcon from './app-logo-icon';

/**
 * Bildzeichen und Schriftzug als Lockup.
 *
 * Masse aus dem Styleguide, alle an die Schriftgroesse gebunden:
 * Bildzeichenhoehe 1,25 em, Abstand 0,35 der Bildzeichenhoehe bis zur Tinte
 * des "P" (die Vorbreite des P von 0,062 em ist dort schon abgezogen),
 * Schriftzug in SemiBold 600 mit -2,5 % Laufweite.
 *
 * Die Mitte der Zeilenbox von Instrument Sans faellt genau mit der Mitte der
 * Versalhoehe zusammen - "items-center" stellt das Zeichen deshalb exakt so,
 * wie der Styleguide es zeigt.
 */
export default function AppLogo({ className }: { className?: string }) {
    const { app_logo, app_name } = usePage().props as {
        app_logo?: string;
        app_name?: string;
    };

    const name = app_name || 'Pondshare';
    const eigenesLogo = app_logo && app_logo !== 'default';

    return (
        <div className={cn('flex items-center text-sm', className)}>
            <AppLogoIcon
                className={cn('shrink-0', eigenesLogo && 'h-10 w-10')}
                style={
                    eigenesLogo
                        ? undefined
                        : { height: '1.25em', width: '1.25em' }
                }
            />
            <span
                className="truncate"
                style={{
                    marginLeft: eigenesLogo ? '0.5em' : '0.3755em',
                    fontWeight: 600,
                    letterSpacing: '-0.025em',
                }}
            >
                {name}
            </span>
        </div>
    );
}
