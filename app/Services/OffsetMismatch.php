<?php

namespace App\Services;

use RuntimeException;

/**
 * Der Client wollte an einer Stelle anhängen, die nicht dem Serverstand
 * entspricht.
 *
 * Kein Fehler im engeren Sinn, sondern der Normalfall nach einem Abbruch:
 * Der Client weiss nicht, wie viel vom letzten Stück noch angekommen ist.
 * Die Antwort nennt deshalb den richtigen Offset, damit dort fortgesetzt
 * werden kann.
 */
class OffsetMismatch extends RuntimeException
{
    public function __construct(public readonly int $expectedOffset)
    {
        parent::__construct('Offset mismatch');
    }
}
