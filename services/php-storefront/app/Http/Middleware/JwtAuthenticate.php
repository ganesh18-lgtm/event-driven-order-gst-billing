<?php

namespace App\Http\Middleware;

use App\Models\User;
use App\Services\JwtService;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class JwtAuthenticate
{
    public function __construct(private readonly JwtService $jwt)
    {
    }

    public function handle(Request $request, Closure $next): Response
    {
        $token = $request->bearerToken();
        if (!$token) {
            return response()->json(['error' => 'Missing bearer token'], 401);
        }

        try {
            $claims = $this->jwt->decode($token);
            if (($claims->type ?? '') !== 'access') {
                return response()->json(['error' => 'Invalid token type'], 401);
            }
            if ($this->jwt->isRevoked($claims->jti ?? null)) {
                return response()->json(['error' => 'Token has been revoked'], 401);
            }

            $user = User::find((int) $claims->sub);
            if (!$user) {
                return response()->json(['error' => 'User not found'], 401);
            }

            $request->attributes->set('auth_user', $user);
            $request->attributes->set('jwt_claims', $claims);
            $request->setUserResolver(fn () => $user);
        } catch (Throwable $e) {
            return response()->json(['error' => 'Invalid or expired token'], 401);
        }

        return $next($request);
    }
}
