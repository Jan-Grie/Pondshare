<?php

namespace App\Support;

/**
 * Derives the remaining brand tokens from a single primary colour.
 *
 * An administrator picks one colour; four more values follow from it:
 * the pressed state, the text colour on top of the primary colour, the
 * counterpart for dark mode and its text colour.
 *
 * For dark mode the colour is lightened rather than taken over — a dark
 * primary would barely stand out against the dark background.
 */
class BrandPalette
{
    /** Dark mode background the colours are checked against. */
    private const NACHT = '#121512';

    private const TEXT = '#141a16';

    public static function fromPrimary(string $hex): array
    {
        $hex = self::normalise($hex) ?? '#2f4a3a';

        [$h, $s, $l] = self::toHsl($hex);

        // Pressed: a little darker, and lighter for colours that are dark
        // already — otherwise the difference would be invisible.
        $hoverL = $l <= 0.18 ? min(1.0, $l + 0.08) : max(0.0, $l - 0.07);

        $hell = $hex;
        $dunkel = self::aufhellenBisLesbar($h, $s, $l);

        $aufHell = self::lesbarAuf($hell);
        $aufDunkel = self::lesbarAuf($dunkel);

        return [
            'primary' => $hell,
            'primary_hover' => self::fromHsl($h, $s, $hoverL),
            'on_primary' => $aufHell,
            'dark_primary' => $dunkel,
            'dark_primary_hover' => self::fromHsl($h, $s, min(1.0, self::toHsl($dunkel)[2] + 0.07)),
            'dark_on_primary' => $aufDunkel,

            // Shipped along so the interface can warn: some colours carry
            // no readable text at all. A mid-bright tone like #338899 stays
            // below 4.5:1 with both white and dark text.
            'contrast' => round(self::kontrast($aufHell, $hell), 2),
            'dark_contrast' => round(self::kontrast($aufDunkel, $dunkel), 2),
        ];
    }

    /**
     * Lightens the colour until it meets two conditions at once: it has to
     * stand out against the dark background and it has to carry text.
     *
     * Checked step by step rather than with a fixed lightness, because how
     * bright a colour looks depends heavily on its hue.
     */
    private static function aufhellenBisLesbar(float $h, float $s, float $l): string
    {
        $kandidat = max($l, 0.55);

        while ($kandidat <= 0.97) {
            $farbe = self::fromHsl($h, $s, $kandidat);

            $gegenGrund = self::kontrast($farbe, self::NACHT);
            $fuerSchrift = max(
                self::kontrast('#ffffff', $farbe),
                self::kontrast(self::TEXT, $farbe),
            );

            if ($gegenGrund >= 4.5 && $fuerSchrift >= 4.5) {
                return $farbe;
            }

            $kandidat += 0.01;
        }

        return self::fromHsl($h, $s, 0.97);
    }

    /** White or dark, whichever reads better on the given background. */
    private static function lesbarAuf(string $hintergrund): string
    {
        return self::kontrast('#ffffff', $hintergrund) >= self::kontrast(self::TEXT, $hintergrund)
            ? '#ffffff'
            : self::TEXT;
    }

    /**
     * The derived values as CSS for the document head.
     *
     * In the head and not from the frontend: a colour that only arrives
     * once React is running would make the page jump.
     *
     * Only the primary colour is overridden. Surfaces, lines and status
     * colours stay as the style guide defines them.
     */
    public static function cssFor(?string $hex): string
    {
        $farbe = self::normalise($hex);

        if (! $farbe) {
            return '';
        }

        $p = self::fromPrimary($farbe);

        // The doubled selectors are deliberate: this block sits in the
        // document head and therefore before the Vite stylesheet. At equal
        // specificity the later rule would win; ":root:root" weighs more
        // and does not depend on the order.
        return sprintf(
            ':root:root{--ps-primary:%s;--ps-primary-hover:%s;--ps-on-primary:%s;--ps-logo:%s;--ps-accent:%s}'
            .'.dark.dark{--ps-primary:%s;--ps-primary-hover:%s;--ps-on-primary:%s;--ps-accent:%s}',
            $p['primary'],
            $p['primary_hover'],
            $p['on_primary'],
            $p['primary'],
            $p['dark_primary'],
            $p['dark_primary'],
            $p['dark_primary_hover'],
            $p['dark_on_primary'],
            $p['dark_primary'],
        );
    }

    public static function normalise(?string $hex): ?string
    {
        if (! $hex) {
            return null;
        }

        $hex = ltrim(trim($hex), '#');

        if (strlen($hex) === 3) {
            $hex = $hex[0].$hex[0].$hex[1].$hex[1].$hex[2].$hex[2];
        }

        return preg_match('/^[0-9a-fA-F]{6}$/', $hex) ? '#'.strtolower($hex) : null;
    }

    public static function kontrast(string $a, string $b): float
    {
        $la = self::leuchtdichte($a);
        $lb = self::leuchtdichte($b);
        [$hoch, $tief] = $la > $lb ? [$la, $lb] : [$lb, $la];

        return ($hoch + 0.05) / ($tief + 0.05);
    }

    private static function leuchtdichte(string $hex): float
    {
        [$r, $g, $b] = self::toRgb($hex);

        $f = function (float $v): float {
            $v /= 255;

            return $v <= 0.04045 ? $v / 12.92 : (($v + 0.055) / 1.055) ** 2.4;
        };

        return 0.2126 * $f($r) + 0.7152 * $f($g) + 0.0722 * $f($b);
    }

    private static function toRgb(string $hex): array
    {
        $hex = ltrim($hex, '#');

        return [
            hexdec(substr($hex, 0, 2)),
            hexdec(substr($hex, 2, 2)),
            hexdec(substr($hex, 4, 2)),
        ];
    }

    private static function toHsl(string $hex): array
    {
        [$r, $g, $b] = array_map(fn ($v) => $v / 255, self::toRgb($hex));

        $max = max($r, $g, $b);
        $min = min($r, $g, $b);
        $l = ($max + $min) / 2;

        if ($max === $min) {
            return [0.0, 0.0, $l];
        }

        $d = $max - $min;
        $s = $l > 0.5 ? $d / (2 - $max - $min) : $d / ($max + $min);

        $h = match ($max) {
            $r => (($g - $b) / $d) + ($g < $b ? 6 : 0),
            $g => (($b - $r) / $d) + 2,
            default => (($r - $g) / $d) + 4,
        };

        return [$h / 6, $s, $l];
    }

    private static function fromHsl(float $h, float $s, float $l): string
    {
        if ($s == 0.0) {
            $v = (int) round($l * 255);

            return sprintf('#%02x%02x%02x', $v, $v, $v);
        }

        $q = $l < 0.5 ? $l * (1 + $s) : $l + $s - $l * $s;
        $p = 2 * $l - $q;

        $kanal = function (float $t) use ($p, $q): int {
            if ($t < 0) {
                $t++;
            }
            if ($t > 1) {
                $t--;
            }
            if ($t < 1 / 6) {
                return (int) round(($p + ($q - $p) * 6 * $t) * 255);
            }
            if ($t < 1 / 2) {
                return (int) round($q * 255);
            }
            if ($t < 2 / 3) {
                return (int) round(($p + ($q - $p) * (2 / 3 - $t) * 6) * 255);
            }

            return (int) round($p * 255);
        };

        return sprintf('#%02x%02x%02x', $kanal($h + 1 / 3), $kanal($h), $kanal($h - 1 / 3));
    }
}
