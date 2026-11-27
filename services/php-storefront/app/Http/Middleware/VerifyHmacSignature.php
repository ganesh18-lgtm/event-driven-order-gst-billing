<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class VerifyHmacSignature
{
    private const MAX_CLOCK_SKEW_SECONDS = 300;

    public function handle(Request $request, Closure $next): Response
    {
        $secret = (string) config('services.webhook.secret');
        if ($secret === '') {
            return response()->json(['error' => 'Webhook secret not configured'], 500);
        }

        $providedSignature = $request->header('X-Signature');
        $timestampHeader = $request->header('X-Timestamp');
        if (!$providedSignature || !$timestampHeader) {
            return response()->json(['error' => 'Missing X-Signature or X-Timestamp header'], 401);
        }

        if (!ctype_digit((string) $timestampHeader)) {
            return response()->json(['error' => 'Invalid X-Timestamp header'], 401);
        }

        $timestamp = (int) $timestampHeader;
        if (abs(time() - $timestamp) > self::MAX_CLOCK_SKEW_SECONDS) {
            return response()->json(['error' => 'Request timestamp outside allowed replay window'], 401);
        }

        $rawBody = $request->getContent();
        $signedPayload = $timestampHeader . '.' . $rawBody;
        $expectedSignature = hash_hmac('sha256', $signedPayload, $secret);

        if (!hash_equals($expectedSignature, strtolower(trim($providedSignature)))) {
            return response()->json(['error' => 'Invalid HMAC signature'], 401);
        }

        return $next($request);
    }
}
