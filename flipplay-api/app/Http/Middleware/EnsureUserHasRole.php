<?php

namespace App\Http\Middleware;

use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

class EnsureUserHasRole
{
    /**
     * Handle an incoming request and verify authenticated user's role.
     */
    public function handle(Request $request, Closure $next, string ...$roles): Response
    {
        if (! auth('api')->check()) {
            return response()->json([
                'message' => 'Token tidak valid atau belum terautentikasi',
            ], 401);
        }

        $user = auth('api')->user();

        if (! in_array($user->role, $roles, true)) {
            return response()->json([
                'message' => 'Akses ditolak: fitur ini hanya dapat diakses oleh role ' . implode('/', $roles),
            ], 403);
        }

        return $next($request);
    }
}
