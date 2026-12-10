<?php

namespace App\Http\Controllers;

use App\Events\UiSync;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;

class SpotifySyncController extends Controller
{
    public function uiSync(Request $request): JsonResponse
    {
        $user = $request->user();
        if (! $user) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }

        $data = $request->validate([
            'ui' => ['required', 'array'],
            'source_id' => ['nullable', 'string', 'max:100'],
        ]);

        broadcast(new UiSync((int) $user->id, $data['ui'], $data['source_id'] ?? null))->toOthers();

        return response()->json(['ok' => true]);
    }
}
