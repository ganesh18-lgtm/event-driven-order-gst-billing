<?php

namespace App\Http\Controllers;

use App\Models\Order;
use App\Models\Product;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\Rule;

class InternalOrderController extends Controller
{
    public function updateStatus(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'status' => ['required', Rule::in(['PROCESSING', 'CONFIRMED', 'FAILED', 'CANCELLED', 'MANUAL_REVIEW'])],
            'invoice_number' => ['nullable', 'string', 'max:40'],
            'failure_reason' => ['nullable', 'string', 'max:1000'],
        ]);

        $order = DB::transaction(function () use ($id, $validated) {
            $order = Order::with('items')->lockForUpdate()->findOrFail($id);
            $previousStatus = $order->status;

            $order->status = $validated['status'];
            if ($order->status === 'CONFIRMED' && $order->fulfillment_status === 'ORDER_PLACED') {
                $order->fulfillment_status = 'SELLER_CONFIRMED';
            }
            if (array_key_exists('invoice_number', $validated)) {
                $order->invoice_number = $validated['invoice_number'];
            }
            if (array_key_exists('failure_reason', $validated)) {
                $order->failure_reason = $validated['failure_reason'];
            }
            $order->save();

            if ($previousStatus !== 'CONFIRMED' && $order->status === 'CONFIRMED') {
                foreach ($order->items as $item) {
                    DB::update(
                        'UPDATE products SET display_stock = GREATEST(0, display_stock - ?), updated_at = NOW() WHERE id = ?',
                        [(int) $item->quantity, $item->product_id]
                    );
                }
                Cache::forget('products:active');
            }

            return $order;
        });

        return response()->json([
            'id' => $order->id,
            'status' => $order->status,
            'invoice_number' => $order->invoice_number,
            'failure_reason' => $order->failure_reason,
            'updated_at' => $order->updated_at,
        ]);
    }
}
