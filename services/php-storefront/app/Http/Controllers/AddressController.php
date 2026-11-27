<?php

namespace App\Http\Controllers;

use App\Models\UserAddress;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;

class AddressController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $addresses = UserAddress::where('user_id', $request->user()->id)
            ->orderByDesc('is_default')
            ->orderByDesc('id')
            ->get();

        return response()->json(['data' => $addresses]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'full_name' => ['required', 'string', 'max:120'],
            'phone' => ['required', 'string', 'max:20'],
            'address_line1' => ['required', 'string', 'max:250'],
            'address_line2' => ['nullable', 'string', 'max:250'],
            'city' => ['required', 'string', 'max:100'],
            'state_code' => ['required', 'string', 'size:2', 'regex:/^[0-9]{2}$/'],
            'pincode' => ['required', 'string', 'max:10'],
            'is_default' => ['sometimes', 'boolean'],
        ]);

        $user = $request->user();

        $address = DB::transaction(function () use ($user, $validated) {
            $isFirst = UserAddress::where('user_id', $user->id)->count() === 0;
            $makeDefault = ($validated['is_default'] ?? false) || $isFirst;

            if ($makeDefault) {
                UserAddress::where('user_id', $user->id)->update(['is_default' => false]);
            }

            return UserAddress::create([
                'user_id' => $user->id,
                'full_name' => $validated['full_name'],
                'phone' => $validated['phone'],
                'address_line1' => $validated['address_line1'],
                'address_line2' => $validated['address_line2'] ?? null,
                'city' => $validated['city'],
                'state_code' => $validated['state_code'],
                'pincode' => $validated['pincode'],
                'is_default' => $makeDefault,
            ]);
        });

        return response()->json(['data' => $address], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $address = UserAddress::where('user_id', $request->user()->id)->findOrFail($id);

        $validated = $request->validate([
            'full_name' => ['sometimes', 'string', 'max:120'],
            'phone' => ['sometimes', 'string', 'max:20'],
            'address_line1' => ['sometimes', 'string', 'max:250'],
            'address_line2' => ['nullable', 'string', 'max:250'],
            'city' => ['sometimes', 'string', 'max:100'],
            'state_code' => ['sometimes', 'string', 'size:2', 'regex:/^[0-9]{2}$/'],
            'pincode' => ['sometimes', 'string', 'max:10'],
            'is_default' => ['sometimes', 'boolean'],
        ]);

        DB::transaction(function () use ($request, $address, $validated) {
            if (!empty($validated['is_default'])) {
                UserAddress::where('user_id', $request->user()->id)
                    ->where('id', '!=', $address->id)
                    ->update(['is_default' => false]);
            }
            $address->update($validated);
        });

        return response()->json(['data' => $address->fresh()]);
    }

    public function destroy(Request $request, int $id): JsonResponse
    {
        $address = UserAddress::where('user_id', $request->user()->id)->findOrFail($id);
        $address->delete();

        return response()->json(['deleted' => true]);
    }
}
