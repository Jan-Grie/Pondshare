<?php

namespace Database\Factories;

use App\Models\File;
use App\Models\Pond;
use App\Models\User;
use Illuminate\Database\Eloquent\Factories\Factory;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

/**
 * @extends \Illuminate\Database\Eloquent\Factories\Factory<\App\Models\File>
 */
class FileFactory extends Factory
{
    protected $model = File::class;

    public function definition(): array
    {
        $name = fake()->word();
        $pfad = 'ponds/'.Str::uuid().'.txt';

        return [
            'pond_id' => Pond::factory(),
            'user_id' => User::factory(),
            'uploaded_by' => null,
            'name' => $name,
            'relative_path' => null,
            'extension' => 'txt',
            'path' => $pfad,
            'mime_type' => 'text/plain',
            'size' => 12,
            'scan_status' => 'clean',
            'scanned_at' => now(),
        ];
    }

    /**
     * Legt zusätzlich echten Inhalt auf die Platte.
     *
     * Nötig überall dort, wo nicht nur der Datensatz zählt, sondern die
     * Datei auch gelesen wird — Download, ZIP, Vorschau.
     */
    public function onDisk(string $inhalt = 'Pondshare'): static
    {
        return $this->afterCreating(function (File $file) use ($inhalt) {
            Storage::disk('local')->put($file->path, $inhalt);
            $file->forceFill(['size' => strlen($inhalt)])->save();
        });
    }

    public function infected(): static
    {
        return $this->state(fn () => ['scan_status' => 'infected']);
    }
}
