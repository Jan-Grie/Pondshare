<?php

namespace App\Services;

use App\Models\SystemSetting;
use Illuminate\Support\Facades\Crypt;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

/**
 * Settings that may come from the database.
 *
 * The catalogue lives in config/managed.php; this class only says what
 * happens to the entries. A new setting means a change to the catalogue
 * and a translation, not to this class.
 *
 * @see config/managed.php for the order of the sources
 */
class ManagedSettings
{
    /**
     * Marker in front of encrypted values.
     *
     * Without it there is no telling whether a stored value is encrypted
     * or merely looks like it, and decrypting on suspicion swallows real
     * errors.
     */
    private const CHIFFRE = 'enc:';

    /** @var array<string, string|null>|null Read once, then remembered. */
    private ?array $zeilen = null;

    /** Does the environment claim this group? */
    public function gesperrt(string $gruppe): bool
    {
        return in_array($gruppe, config('managed.locked', []), true);
    }

    /** @return array<string, array> Every field of a group. */
    public function felder(string $gruppe): array
    {
        return config("managed.groups.{$gruppe}.fields", []);
    }

    /** @return array<int, string> Names of every group. */
    public function gruppen(): array
    {
        return array_keys(config('managed.groups', []));
    }

    /** The effective value of a field, by the order in the catalogue. */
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
     * Pushes everything into the configuration.
     *
     * Runs in the boot() of a provider, so on every request and in every
     * background process. Not in register(): what happens there ends up in
     * the cached configuration and would be frozen.
     */
    public function anwenden(): void
    {
        foreach ($this->gruppen() as $gruppe) {
            foreach ($this->felder($gruppe) as $schluessel => $feld) {
                if (! isset($feld['config'])) {
                    continue;
                }

                $wert = $this->wert($gruppe, $schluessel);

                // An empty field must not overwrite the default from the
                // configuration files with null.
                if ($wert === null || $wert === '') {
                    continue;
                }

                config([$feld['config'] => $wert]);
            }
        }
    }

    /**
     * Stores the values of a group.
     *
     * A secret left empty keeps the previous value — otherwise the
     * password would have to be typed again on every change to the host.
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

            // Through the model, not the query builder: that sets the
            // timestamps correctly, including on the first insert.
            SystemSetting::updateOrCreate(
                ['key' => $schluessel],
                ['value' => $this->fuerDieAblage($feld, $wert)]
            );
        }

        $this->zeilen = null;
    }

    /**
     * What the interface needs: values, types and whether the group is
     * controlled from outside. Secrets never leave, only the information
     * that one is stored.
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

    /** Validation rules of a group, derived from the types. */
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
     * All stored rows at once.
     *
     * Quiet when the table is missing: the same class also runs while the
     * migrations are still starting up.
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
