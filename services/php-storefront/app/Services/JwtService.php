<?php

namespace App\Services;

use App\Models\User;
use Firebase\JWT\JWT;
use Firebase\JWT\Key;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class JwtService
{
    public function issueAccessToken(User $user): string
    {
        $now = time();
        $ttlSeconds = config('services.jwt.ttl_minutes') * 60;

        $payload = [
            'iss' => config('services.jwt.issuer'),
            'aud' => config('services.jwt.audience'),
            'iat' => $now,
            'exp' => $now + $ttlSeconds,
            'jti' => (string) Str::uuid(),
            'sub' => (string) $user->id,
            'email' => $user->email,
            'name' => $user->name,
            'role' => $user->role,
            'state_code' => $user->state_code,
            'gstin' => $user->gstin,
            'type' => 'access',
        ];

        return JWT::encode($payload, $this->requireSecret(), 'HS256');
    }

    public function issueRefreshToken(User $user): string
    {
        $now = time();
        $ttlSeconds = config('services.jwt.refresh_ttl_minutes') * 60;

        $payload = [
            'iss' => config('services.jwt.issuer'),
            'aud' => config('services.jwt.audience'),
            'iat' => $now,
            'exp' => $now + $ttlSeconds,
            'jti' => (string) Str::uuid(),
            'sub' => (string) $user->id,
            'type' => 'refresh',
        ];

        return JWT::encode($payload, $this->requireSecret(), 'HS256');
    }

    public function decode(string $token): object
    {
        $claims = JWT::decode($token, new Key($this->requireSecret(), 'HS256'));

        if (($claims->iss ?? null) !== config('services.jwt.issuer') ||
            ($claims->aud ?? null) !== config('services.jwt.audience')) {
            throw new \RuntimeException('Invalid JWT issuer or audience');
        }

        return $claims;
    }

    public function revoke(?string $jti, ?int $exp): void
    {
        if (!$jti) {
            return;
        }
        $ttl = $exp ? max(60, $exp - time()) : 3600;
        Cache::put('jwt:revoked:' . $jti, true, $ttl);
    }

    public function isRevoked(?string $jti): bool
    {
        if (!$jti) {
            return false;
        }
        return Cache::has('jwt:revoked:' . $jti);
    }

    private function requireSecret(): string
    {
        $secret = (string) config('services.jwt.secret');
        if (strlen($secret) < 32) {
            throw new \RuntimeException('JWT secret must be configured and at least 32 characters.');
        }
        return $secret;
    }
}
