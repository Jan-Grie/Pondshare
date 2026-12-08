import { usePage } from '@inertiajs/react';

/**
 * Background image of the installation.
 *
 * Sits behind the content and only on the pages external people get to
 * see: sign-in and share links. The signed-in interface leaves it out —
 * tables and dialogs live there, and the work surface stays light and
 * quiet.
 *
 * On request a veil in the background colour lies over the image. It keeps
 * the card readable whatever image was uploaded, at the cost of the
 * image's own effect, and can be switched off in the settings.
 */
export default function BrandBackground() {
    const { app_background, app_background_veil } = usePage().props as {
        app_background?: string | null;
        app_background_veil?: boolean;
    };

    if (!app_background) return null;

    return (
        // Negative layer so the content sits above: a positioned layer on
        // z-0 paints after its non-positioned siblings and would cover the
        // card. app.css keeps the layer from disappearing behind the page
        // background — html and body turn transparent once an image is set.
        <div aria-hidden className="pointer-events-none fixed inset-0 -z-10">
            <div
                className="absolute inset-0 bg-cover bg-center"
                style={{ backgroundImage: `url(${app_background})` }}
            />
            {app_background_veil !== false && (
                <div className="absolute inset-0 bg-background/70 backdrop-blur-[2px]" />
            )}
        </div>
    );
}
