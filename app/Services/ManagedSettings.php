<?php

namespace App\Services;

use App\Models\SystemSetting;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Einstellungen, die aus der Datenbank kommen dürfen.
 *
 * Das Verzeichnis dazu steht in config/managed.php; hier steht nur, was
 * mit den Einträgen geschieht. Wer eine neue Einstellung aufnehmen will,
 * ändert das Verzeichnis und eine Übersetzung — nicht diese Klasse.
 *
 * @see config/managed.php für die Rangfolge der Quellen
 */
class ManagedSettings
{
    /**
     * Kennzeichen vor verschlüsselten Werten.
     *
     * Ohne das Kennzeichen liesse sich nicht unterscheiden, ob ein
     * gespeicherter Wert verschlüsselt ist oder zufällig so aussieht —
     * und ein Entschlüsseln auf Verdacht verschluckt echte Fehler.
     */
    private const CHIFFRE = 'enc:';

    /** @var array<string, string|null>|null Einmal gelesen, dann gemerkt. */
    private ?array $zeilen = null;

    /** Zieht die Umgebung diesen Bereich an sich? */
    public function gesperrt(string $gruppe): bool
    {
        return in_array($gruppe, config('managed.locked', []), true);
    }

    /** @return array<string, array> Alle Felder eines Bereichs. */
    public function felder(string $gruppe): array
    {
        return config("managed.groups.{$gruppe}.fields", []);
    }

    /** @return array<int, string> Namen aller Bereiche. */
    public function gruppen(): array
    {
        return array_keys(config('managed.groups', []));
    }

    /**
     * Der gültige Wert eines Feldes — nach der Rangfolge aus dem
     * Verzeichnis.
     */
    public function wert(string $gruppe, string $schluessel): mixed
    {
        $feld = $this->felder($gruppe)[$schluessel] ?? null;

        if ($feld === null) {
            return null;
        }

        $ausUmgebung = $this->ausUmgebung($feld);

        if ($this->gesperrt($gruppe)) {
            return $ausUmgebung ?? ($feld['default'] ?? null);
        }

        $gespeichert = $this->zeilen()[$schluessel] ?? null;

        if ($gespeichert !== null) {
            return $this->giessen($feld, $this->entschluesseln($gespeichert));
        }

        return $ausUmgebung ?? ($feld['default'] ?? null);
    }

    /**
     * Alles in die Konfiguration schieben.
     *
     * Läuft im boot() eines Providers, also bei jeder Anfrage und in jedem
     * Hintergrundprozess. Bewusst nicht im register(): Was dort geschieht,
     * landete in der zwischengespeicherten Konfiguration und wäre
     * eingefroren.
     */
    public function anwenden(): void
    {
        foreach ($this->gruppen() as $gruppe) {
            foreach ($this->felder($gruppe) as $schluessel => $feld) {
                if (! isset($feld['config'])) {
                    continue;
                }

                $wert = $this->wert($gruppe, $schluessel);

                // Ein leeres Feld soll die Vorgabe aus den
                // Konfigurationsdateien nicht mit null überschreiben.
                if ($wert === null || $wert === '') {
                    continue;
                }

                config([$feld['config'] => $wert]);
            }
        }
    }

    /**
     * Werte eines Bereichs speichern.
     *
     * Ein leer gelassenes Geheimnis lässt den bisherigen Wert stehen —
     * sonst müsste man bei jeder Änderung am Host auch das Passwort neu
     * eintippen.
     */
    public function speichern(string $gruppe, array $eingaben): void
    {
        if ($this->gesperrt($gruppe)) {
            return;
        }

        foreach ($this->felder($gruppe) as $schluessel => $feld) {
            if (! array_key_exists($schluessel, $eingaben)) {
                continue;
            }

            $wert = $eingaben[$schluessel];

            if ($feld['type'] === 'geheim' && ($wert === null || $wert === '')) {
                continue;
            }

            // Über das Modell, nicht über den Query Builder: Das setzt die
            // Zeitstempel richtig, auch beim ersten Anlegen.
            SystemSetting::updateOrCreate(
                ['key' => $schluessel],
                ['value' => $this->fuerDieAblage($feld, $wert)]
            );
        }

        $this->zeilen = null;
    }

    /**
     * Was die Oberfläche braucht: Werte, Typen und ob der Bereich
     * fremdgesteuert ist. Geheimnisse gehen nie hinaus — nur die
     * Information, ob eines hinterlegt ist.
     */
    public function fuerOberflaeche(string $gruppe): array
    {
        $felder = [];

        foreach ($this->felder($gruppe) as $schluessel => $feld) {
            $eintrag = [
                'key' => $schluessel,
                'type' => $feld['type'],
                'options' => $feld['options'] ?? null,
                'env' => $feld['env'] ?? null,
            ];

            if ($feld['type'] === 'geheim') {
                $eintrag['value'] = null;
                $eintrag['is_set'] = filled($this->wert($gruppe, $schluessel));
            } else {
                $eintrag['value'] = $this->wert($gruppe, $schluessel);
            }

            $felder[] = $eintrag;
        }

        return [
            'group' => $gruppe,
            'locked' => $this->gesperrt($gruppe),
            'fields' => $felder,
        ];
    }

    /** Validierungsregeln eines Bereichs, aus den Typen abgeleitet. */
    public function regeln(string $gruppe): array
    {
        $regeln = [];

        foreach ($this->felder($gruppe) as $schluessel => $feld) {
            $regeln[$schluessel] = $feld['rules'] ?? match ($feld['type']) {
                'email' => ['nullable', 'email', 'max:255'],
                'zahl' => ['nullable', 'integer'],
                'schalter' => ['boolean'],
                'auswahl' => ['nullable', 'in:'.implode(',', $feld['options'] ?? [])],
                default => ['nullable', 'string', 'max:255'],
            };
        }

        return $regeln;
    }

    // -------------------------------------------------------------------

    private function ausUmgebung(array $feld): mixed
    {
        if (! isset($feld['env'])) {
            return null;
        }

        $roh = env($feld['env']);

        return ($roh === null || $roh === '') ? null : $this->giessen($feld, $roh);
    }

    private function giessen(array $feld, mixed $wert): mixed
    {
        return match ($feld['type']) {
            'zahl' => (int) $wert,
            'schalter' => filter_var($wert, FILTER_VALIDATE_BOOLEAN),
            default => (string) $wert,
        };
    }

    private function fuerDieAblage(array $feld, mixed $wert): ?string
    {
        if ($wert === null) {
            return null;
        }

        if ($feld['type'] === 'schalter') {
            return $wert ? '1' : '0';
        }

        if ($feld['type'] === 'geheim') {
            return self::CHIFFRE.Crypt::encryptString((string) $wert);
        }

        return (string) $wert;
    }

    private function entschluesseln(string $wert): string
    {
        if (! str_starts_with($wert, self::CHIFFRE)) {
            return $wert;
        }

        return Crypt::decryptString(substr($wert, strlen(self::CHIFFRE)));
    }

    /**
     * Alle gespeicherten Zeilen auf einmal.
     *
     * Still bei fehlender Tabelle: Dieselbe Klasse läuft auch, während die
     * Migrationen erst anlaufen — dort darf sie nicht alles zum Stehen
     * bringen.
     */
    private function zeilen(): array
    {
        if ($this->zeilen !== null) {
            return $this->zeilen;
        }

        try {
            if (! Schema::hasTable('settings')) {
                return $this->zeilen = [];
            }

            return $this->zeilen = DB::table('settings')
                ->pluck('value', 'key')
                ->all();
        } catch (\Throwable) {
            return $this->zeilen = [];
        }
    }
}
