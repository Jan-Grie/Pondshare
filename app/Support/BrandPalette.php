<?php

namespace App\Support;

/**
 * Leitet aus einer einzigen Primärfarbe die übrigen Marken-Tokens ab.
 *
 * Ein Administrator wählt eine Farbe. Daraus müssen vier weitere Werte
 * entstehen, und zwar so, dass niemand sich selbst eine unlesbare
 * Oberfläche bauen kann:
 *
 *   - die Farbe für den gedrückten Zustand,
 *   - die Textfarbe **auf** der Primärfarbe,
 *   - die Entsprechung für die dunkle Darstellung,
 *   - deren Textfarbe.
 *
 * Für die dunkle Darstellung wird die Farbe aufgehellt, nicht einfach
 * übernommen. Der Styleguide macht es genauso: Dort übernimmt Schilf —
 * eine helle Tönung von Moor — im Dunkeln dessen Rolle, weil Moor auf
 * Nacht nur auf 1,9:1 käme.
 */
class BrandPalette
{
    /** Grund der dunklen Darstellung, gegen den geprüft wird. */
    private const NACHT = '#121512';

    private const TEXT = '#141a16';

    public static function fromPrimary(string $hex): array
    {
        $hex = self::normalise($hex) ?? '#2f4a3a';

        [$h, $s, $l] = self::toHsl($hex);

        // Gedrückt: etwas dunkler, bei schon sehr dunklen Farben heller —
        // sonst wäre der Unterschied nicht zu sehen.
        $hoverL = $l <= 0.18 ? min(1.0, $l + 0.08) : max(0.0, $l - 0.07);

        $hell = $hex;
        $dunkel = self::aufhellenBisLesbar($h, $s, $l);

        $aufHell = self::lesbarAuf($hell);
        $aufDunkel = self::lesbarAuf($dunkel);

        return [
            'primary'            => $hell,
            'primary_hover'      => self::fromHsl($h, $s, $hoverL),
            'on_primary'         => $aufHell,
            'dark_primary'       => $dunkel,
            'dark_primary_hover' => self::fromHsl($h, $s, min(1.0, self::toHsl($dunkel)[2] + 0.07)),
            'dark_on_primary'    => $aufDunkel,

            // Mitgeliefert, damit die Oberfläche warnen kann. Manche Farben
            // tragen schlicht keine lesbare Schrift: Ein mittelheller Ton wie
            // #338899 kommt weder mit Weiss noch mit Dunkel über 4,5:1. Dann
            // ist die Farbe das Problem, nicht die Ableitung — und das soll
            // ein Administrator erfahren, statt dass wir seine Markenfarbe
            // stillschweigend verbiegen.
            'contrast'           => round(self::kontrast($aufHell, $hell), 2),
            'dark_contrast'      => round(self::kontrast($aufDunkel, $dunkel), 2),
        ];
    }

    /**
     * Hellt auf, bis die Farbe zwei Bedingungen zugleich erfüllt: Sie muss
     * sich auf Nacht abheben **und** Schrift tragen können.
     *
     * Beides zu prüfen ist nötig. Ein dunkles Blau erreicht die 4,5:1 gegen
     * Nacht schon bei einer Helligkeit, bei der weder Weiss noch Dunkel
     * darauf ausreichend liest — die Fläche wäre sichtbar, ihre Beschriftung
     * aber nicht.
     *
     * Schrittweise statt mit einer festen Helligkeit, weil stark vom Farbton
     * abhängt, wie hell eine Farbe wirkt: Ein Gelb ist dort viel früher als
     * ein Blau.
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

    /** Weiss oder Dunkel — je nachdem, was auf der Fläche besser liest. */
    private static function lesbarAuf(string $hintergrund): string
    {
        return self::kontrast('#ffffff', $hintergrund) >= self::kontrast(self::TEXT, $hintergrund)
            ? '#ffffff'
            : self::TEXT;
    }

    /**
     * Die abgeleiteten Werte als CSS, zum Einsetzen in den Seitenkopf.
     *
     * Bewusst im Kopf des Dokuments und nicht aus dem Frontend heraus: Käme
     * die Farbe erst, wenn React läuft, zeigte die Seite einen Lidschlag
     * lang Moor und spränge dann um.
     *
     * Überschrieben wird nur die Primärfarbe. Flächen, Linien und
     * Statusfarben bleiben, wie der Styleguide sie festlegt — sonst
     * entstünde aus einer unglücklichen Wahl eine unbrauchbare Oberfläche.
     */
    public static function cssFor(?string $hex): string
    {
        $farbe = self::normalise($hex);

        if (! $farbe) {
            return '';
        }

        $p = self::fromPrimary($farbe);

        // Doppelte Selektoren mit Absicht: Dieser Block steht im Kopf des
        // Dokuments und damit **vor** der Stilvorlage von Vite. Bei gleicher
        // Spezifität gewänne die spätere Regel, und die eigene Farbe käme
        // nie an. ":root:root" wiegt schwerer und ist von der Reihenfolge
        // unabhängig.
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
