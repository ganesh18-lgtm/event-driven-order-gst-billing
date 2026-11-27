<?php

namespace App\Http\Controllers;

use App\Models\User;
use App\Services\JwtService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Hash;
use Illuminate\Validation\Rule;
use Throwable;

class AuthController extends Controller
{
    public function __construct(private readonly JwtService $jwt)
    {
    }

    public function register(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'email' => ['required', 'email', 'max:160', 'unique:users,email'],
            'password' => ['required', 'string', 'min:8', 'max:100', 'regex:/^(?=.*[a-zA-Z])(?=.*\d).+$/'],
            'gstin' => [
                'nullable',
                'string',
                'size:15',
                'regex:/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/',
            ],
            'state_code' => ['required', 'string', 'size:2', 'regex:/^[0-9]{2}$/'],
        ], [
            'password.regex' => 'Password must contain at least one letter and one number.',
        ]);

        $user = User::create([
            'name' => trim($validated['name']),
            'email' => strtolower($validated['email']),
            'password_hash' => Hash::make($validated['password']),
            'role' => 'CUSTOMER',
            'gstin' => !empty($validated['gstin']) ? strtoupper($validated['gstin']) : null,
            'state_code' => $validated['state_code'],
        ]);

        return $this->respondWithTokens($request, $user, 201);
    }

    public function login(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'email' => ['required', 'email'],
            'password' => ['required', 'string'],
        ]);

        $user = User::where('email', strtolower($validated['email']))->first();
        if (!$user || !Hash::check($validated['password'], $user->password_hash)) {
            return response()->json(['error' => 'Invalid email or password'], 401);
        }

        return $this->respondWithTokens($request, $user, 200);
    }

    public function refresh(Request $request): JsonResponse
    {
        $refreshToken = $request->cookie('refresh_token') ?: $request->input('refresh_token');
        if (!$refreshToken) {
            return response()->json(['error' => 'Missing refresh token'], 401);
        }

        try {
            $claims = $this->jwt->decode($refreshToken);
            if (($claims->type ?? '') !== 'refresh') {
                return response()->json(['error' => 'Invalid refresh token'], 401);
            }
            if ($this->jwt->isRevoked($claims->jti ?? null)) {
                return response()->json(['error' => 'Refresh token has been revoked'], 401);
            }

            $user = User::find((int) $claims->sub);
            if (!$user) {
                return response()->json(['error' => 'User not found'], 401);
            }

            // Rotate refresh token so replayed refresh tokens cannot be reused
            $this->jwt->revoke($claims->jti ?? null, $claims->exp ?? null);

            return $this->respondWithTokens($request, $user, 200);
        } catch (Throwable $e) {
            return response()->json(['error' => 'Invalid or expired refresh token'], 401);
        }
    }

    public function logout(Request $request): JsonResponse
    {
        $accessToken = $request->bearerToken();
        if ($accessToken) {
            try {
                $claims = $this->jwt->decode($accessToken);
                $this->jwt->revoke($claims->jti ?? null, $claims->exp ?? null);
            } catch (Throwable $e) {
                // Token already invalid or expired; proceed to clear cookie
            }
        }

        $refreshToken = $request->cookie('refresh_token');
        if ($refreshToken) {
            try {
                $refreshClaims = $this->jwt->decode($refreshToken);
                $this->jwt->revoke($refreshClaims->jti ?? null, $refreshClaims->exp ?? null);
            } catch (Throwable $e) {
                // Ignore expired cookie token
            }
        }

        return response()->json(['logged_out' => true])
            ->withoutCookie('refresh_token', '/api/store/auth');
    }

    public function me(Request $request): JsonResponse
    {
        $user = $request->user();

        return response()->json([
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'gstin' => $user->gstin,
            'state_code' => $user->state_code,
            'created_at' => $user->created_at,
        ]);
    }

    public function updateProfile(Request $request): JsonResponse
    {
        $user = $request->user();
        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:120'],
            'state_code' => ['sometimes', 'string', 'size:2', 'regex:/^[0-9]{2}$/'],
            'gstin' => [
                'nullable',
                'string',
                'size:15',
                'regex:/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/',
            ],
        ]);

        if (array_key_exists('name', $validated)) {
            $user->name = $validated['name'];
        }
        if (array_key_exists('state_code', $validated)) {
            $user->state_code = $validated['state_code'];
        }
        if (array_key_exists('gstin', $validated)) {
            $user->gstin = !empty($validated['gstin']) ? strtoupper($validated['gstin']) : null;
        }
        $user->save();

        return response()->json([
            'id' => $user->id,
            'name' => $user->name,
            'email' => $user->email,
            'role' => $user->role,
            'gstin' => $user->gstin,
            'state_code' => $user->state_code,
        ]);
    }

    private function respondWithTokens(Request $request, User $user, int $status): JsonResponse
    {
        $accessToken = $this->jwt->issueAccessToken($user);
        $refreshToken = $this->jwt->issueRefreshToken($user);
        $refreshMinutes = config('services.jwt.refresh_ttl_minutes');

        return response()->json([
            'access_token' => $accessToken,
            'token_type' => 'Bearer',
            'expires_in' => config('services.jwt.ttl_minutes') * 60,
            'user' => [
                'id' => $user->id,
                'name' => $user->name,
                'email' => $user->email,
                'role' => $user->role,
                'gstin' => $user->gstin,
                'state_code' => $user->state_code,
            ],
        ], $status)->cookie(
            'refresh_token',
            $refreshToken,
            $refreshMinutes,
            '/api/store/auth',
            null,
            $request->isSecure(),
            true,
            false,
            'Lax'
        );
    }
}
