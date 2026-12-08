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
        // Filling the cache lives in the service that also serves the
        // interface, so only one place writes it.
        ClamAVService::cachedSignatureInfo(erneuern: true);
    }
}
