<?php

namespace App\Jobs;

use App\Services\ClamAVService;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;

class UpdateClamavSignatureCache implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public function handle(): void
    {
        // Hier stand bis Dezember 2026 eine eigene Abschrift, die
        // $signatureDate benutzte — eine Variable, die es in dieser Methode
        // nie gab. Der Aufruf schlug damit jedes Mal fehl, der Fehler ging
        // im catch unter, und der Zwischenspeicher blieb für immer leer:
        // die Sicherheitsübersicht zeigte nur Striche.
        //
        // Das Füllen steckt jetzt im Dienst selbst, der auch die
        // Oberfläche bedient. So gibt es nur noch eine Stelle, die den
        // Speicher schreibt.
        ClamAVService::cachedSignatureInfo(erneuern: true);
    }
}
