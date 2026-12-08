import { usePage } from '@inertiajs/react';

import { cn } from '@/lib/utils';
import AppLogoIcon from './app-logo-icon';

/**
 * Mark and wordmark as a lockup.
 *
 * Measurements from the style guide, all bound to the font size: mark
 * height 1.25 em, distance 0.35 of the mark height up to the ink of the
 * "P" (the side bearing of 0.062 em is already subtracted), wordmark in
 * SemiBold 600 with -2.5 % tracking.
 *
 * The middle of the line box of Instrument Sans coincides with the middle
 * of the cap height, so "items-center" places the mark exactly as the
 * style guide shows it.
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
