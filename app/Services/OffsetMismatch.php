<?php

namespace App\Services;

use RuntimeException;

/**
 * The client tried to append at a position that does not match the
 * server's state.
 *
 * Not an error in the narrow sense but the normal case after an abort: the
 * client does not know how much of the last chunk arrived. The answer
 * therefore names the correct offset so it can continue there.
 */
class OffsetMismatch extends RuntimeException
{
    public function __construct(public readonly int $expectedOffset)
    {
        parent::__construct('Offset mismatch');
    }
}
