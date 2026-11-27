<?php

namespace App\Http\Controllers;

use App\Jobs\DispatchOutboxWebhookJob;
use App\Models\Order;
use App\Models\OrderItem;
use App\Models\Product;
use App\Models\UserAddress;
use App\Models\WebhookOutbox;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class OrderController extends Controller
{
    public function index(Request $request): JsonResponse
    {
        $user = $request->user();
        $query = Order::with('items', 'user:id,name,email,gstin,state_code')
            ->orderByDesc('created_at');

        if (!in_array($user->role, ['ADMIN', 'FINANCE'], true)) {
            $query->where('user_id', $user->id);
        } else {
            if ($request->filled('status') && strtoupper($request->string('status')) !== 'ALL') {
                $query->where('status', strtoupper($request->string('status')));
            }
            if ($request->filled('search')) {
                $rawTerm = mb_substr(trim($request->string('search')->toString()), 0, 120);
                $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $rawTerm);
                $term = '%' . $escaped . '%';
                $query->where(function ($q) use ($term) {
                    $q->whereRaw('CAST(id AS TEXT) ILIKE ?', [$term])
                        ->orWhere('invoice_number', 'ilike', $term)
                        ->orWhereHas('user', fn ($uq) => $uq->where('email', 'ilike', $term)->orWhere('name', 'ilike', $term));
                });
            }
            if ($request->filled('from')) {
                $fromDate = \DateTimeImmutable::createFromFormat('Y-m-d', $request->string('from')->toString());
                if ($fromDate) {
                    $query->whereDate('created_at', '>=', $fromDate->format('Y-m-d'));
                }
            }
            if ($request->filled('to')) {
                $toDate = \DateTimeImmutable::createFromFormat('Y-m-d', $request->string('to')->toString());
                if ($toDate) {
                    $query->whereDate('created_at', '<=', $toDate->format('Y-m-d'));
                }
            }
        }

        return response()->json(['data' => $query->limit(100)->get()]);
    }

    public function show(Request $request, string $id): JsonResponse
    {
        $user = $request->user();
        $order = Order::with('items', 'user:id,name,email,gstin,state_code')->findOrFail($id);

        if (!in_array($user->role, ['ADMIN', 'FINANCE'], true) && $order->user_id !== $user->id) {
            return response()->json(['error' => 'Forbidden'], 403);
        }

        return response()->json(['data' => $order]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'shipping_state_code' => ['required', 'string', 'size:2', 'regex:/^[0-9]{2}$/'],
            'address_id' => ['nullable', 'integer'],
            'shipping_address' => ['nullable', 'array', 'max:10'],
            'shipping_address.full_name' => ['required_with:shipping_address', 'string', 'max:120'],
            'shipping_address.phone' => ['required_with:shipping_address', 'string', 'max:20'],
            'shipping_address.address_line1' => ['required_with:shipping_address', 'string', 'max:250'],
            'shipping_address.address_line2' => ['nullable', 'string', 'max:250'],
            'shipping_address.city' => ['required_with:shipping_address', 'string', 'max:100'],
            'shipping_address.state_code' => ['required_with:shipping_address', 'string', 'size:2', 'regex:/^[0-9]{2}$/'],
            'shipping_address.pincode' => ['required_with:shipping_address', 'string', 'max:10'],
            'buyer_gstin' => [
                'nullable',
                'string',
                'size:15',
                'regex:/^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/',
            ],
            'payment_method' => ['sometimes', Rule::in(['UPI', 'CARD', 'NETBANKING', 'COD'])],
            'items' => ['required', 'array', 'min:1'],
            'items.*.sku' => ['required', 'string', 'max:64'],
            'items.*.quantity' => ['required', 'integer', 'min:1', 'max:1000'],
        ]);

        $user = $request->user();

        $shippingAddressSnapshot = $validated['shipping_address'] ?? null;
        if (!$shippingAddressSnapshot && !empty($validated['address_id'])) {
            $addr = UserAddress::where('user_id', $user->id)->find($validated['address_id']);
            if ($addr) {
                $shippingAddressSnapshot = $addr->only([
                    'full_name', 'phone', 'address_line1', 'address_line2', 'city', 'state_code', 'pincode',
                ]);
            }
        }

        $buyerGstin = !empty($validated['buyer_gstin'])
            ? strtoupper($validated['buyer_gstin'])
            : $user->gstin;

        $requestedSkus = collect($validated['items'])->pluck('sku')->map(fn ($s) => strtoupper($s))->unique()->values();
        $products = Product::whereIn('sku', $requestedSkus)
            ->where('is_active', true)
            ->get()
            ->keyBy('sku');

        if ($products->count() !== $requestedSkus->count()) {
            $missing = $requestedSkus->diff($products->keys())->values();
            return response()->json([
                'error' => 'One or more SKUs are invalid or inactive',
                'missing_skus' => $missing,
            ], 422);
        }

        $mergedItems = [];
        foreach ($validated['items'] as $line) {
            $sku = strtoupper($line['sku']);
            $mergedItems[$sku] = ($mergedItems[$sku] ?? 0) + (int) $line['quantity'];
        }

        $result = DB::transaction(function () use ($user, $validated, $shippingAddressSnapshot, $buyerGstin, $mergedItems, $products) {
            $orderId = (string) Str::uuid();
            $outboxId = (string) Str::uuid();
            $subtotal = 0.0;
            $eventItems = [];

            $order = Order::create([
                'id' => $orderId,
                'user_id' => $user->id,
                'status' => 'PENDING',
                'fulfillment_status' => 'ORDER_PLACED',
                'subtotal' => '0.00',
                'shipping_state_code' => $validated['shipping_state_code'],
                'shipping_address_json' => $shippingAddressSnapshot,
                'buyer_gstin' => $buyerGstin,
                'payment_method' => $validated['payment_method'] ?? 'UPI',
            ]);

            foreach ($mergedItems as $sku => $qty) {
                $product = $products->get($sku);
                $lineTotal = round((float) $product->base_price * $qty, 2);
                $subtotal += $lineTotal;

                OrderItem::create([
                    'order_id' => $order->id,
                    'product_id' => $product->id,
                    'sku' => $product->sku,
                    'quantity' => $qty,
                    'unit_price' => $product->base_price,
                    'gst_rate' => $product->gst_rate,
                ]);

                $eventItems[] = [
                    'product_id' => $product->id,
                    'sku' => $product->sku,
                    'name' => $product->name,
                    'hsn_code' => $product->hsn_code,
                    'quantity' => $qty,
                    'unit_price' => (float) $product->base_price,
                    'gst_rate' => (float) $product->gst_rate,
                ];
            }

            $order->subtotal = number_format($subtotal, 2, '.', '');
            $order->save();

            $eventPayload = [
                'event_id' => $outboxId,
                'event_type' => 'order.created',
                'occurred_at' => now()->toIso8601ZuluString(),
                'order_id' => $order->id,
                'shipping_state_code' => $order->shipping_state_code,
                'subtotal' => round($subtotal, 2),
                'user' => [
                    'id' => $user->id,
                    'name' => $user->name,
                    'email' => $user->email,
                    'gstin' => $buyerGstin,
                    'state_code' => $user->state_code,
                ],
                'items' => $eventItems,
            ];

            $outbox = WebhookOutbox::create([
                'id' => $outboxId,
                'event_type' => 'order.created',
                'payload' => $eventPayload,
                'status' => 'PENDING',
                'attempts' => 0,
                'created_at' => now(),
            ]);

            DB::afterCommit(function () use ($outbox) {
                DispatchOutboxWebhookJob::dispatch($outbox->id);
            });

            return $order->load('items');
        });

        return response()->json(['data' => $result], 202);
    }

    public function retry(string $id): JsonResponse
    {
        $order = Order::with(['items.product', 'user'])->findOrFail($id);

        if (!in_array($order->status, ['FAILED', 'MANUAL_REVIEW', 'PENDING'], true)) {
            return response()->json([
                'error' => "Order in status {$order->status} cannot be retried",
            ], 409);
        }

        $outbox = DB::transaction(function () use ($order) {
            $order->status = 'PENDING';
            $order->failure_reason = null;
            $order->save();

            $outboxId = (string) Str::uuid();
            $eventItems = $order->items->map(fn ($item) => [
                'product_id' => $item->product_id,
                'sku' => $item->sku,
                'name' => $item->product?->name ?? $item->sku,
                'hsn_code' => $item->product?->hsn_code ?? '8471',
                'quantity' => $item->quantity,
                'unit_price' => (float) $item->unit_price,
                'gst_rate' => (float) $item->gst_rate,
            ])->values()->all();

            $payload = [
                'event_id' => $outboxId,
                'event_type' => 'order.created',
                'occurred_at' => now()->toIso8601ZuluString(),
                'order_id' => $order->id,
                'shipping_state_code' => $order->shipping_state_code,
                'subtotal' => (float) $order->subtotal,
                'user' => [
                    'id' => $order->user->id,
                    'name' => $order->user->name,
                    'email' => $order->user->email,
                    'gstin' => $order->buyer_gstin ?? $order->user->gstin,
                    'state_code' => $order->user->state_code,
                ],
                'items' => $eventItems,
            ];

            $outbox = WebhookOutbox::create([
                'id' => $outboxId,
                'event_type' => 'order.created',
                'payload' => $payload,
                'status' => 'PENDING',
                'attempts' => 0,
                'created_at' => now(),
            ]);

            DB::afterCommit(function () use ($outbox) {
                DispatchOutboxWebhookJob::dispatch($outbox->id);
            });

            return $outbox;
        });

        return response()->json([
            'message' => 'Order re-queued for billing',
            'order_id' => $order->id,
            'outbox_id' => $outbox->id,
            'status' => $order->status,
        ], 202);
    }

    public function updateFulfillment(Request $request, string $id): JsonResponse
    {
        $validated = $request->validate([
            'fulfillment_status' => ['required', Rule::in(['SELLER_CONFIRMED', 'SHIPMENT_PROCESSING', 'ORDER_RECEIVED'])],
        ]);

        $order = Order::findOrFail($id);
        if ($order->status !== 'CONFIRMED') {
            return response()->json(['error' => 'Only confirmed orders can advance fulfillment status'], 409);
        }

        $order->fulfillment_status = $validated['fulfillment_status'];
        if ($validated['fulfillment_status'] === 'SHIPMENT_PROCESSING' && !$order->shipped_at) {
            $order->shipped_at = now();
        }
        if ($validated['fulfillment_status'] === 'ORDER_RECEIVED') {
            if (!$order->shipped_at) {
                $order->shipped_at = now();
            }
            $order->delivered_at = now();
        }
        $order->save();

        return response()->json(['data' => $order->load('items', 'user:id,name,email,gstin,state_code')]);
    }

    public function adminDashboard(): JsonResponse
    {
        $statusCounts = Order::select('status', DB::raw('COUNT(*) as count'))
            ->groupBy('status')
            ->pluck('count', 'status');

        $dailyVolume = Order::select(
            DB::raw("TO_CHAR(created_at, 'YYYY-MM-DD') as date"),
            DB::raw('COUNT(*) as orders'),
            DB::raw("COALESCE(SUM(CASE WHEN status = 'CONFIRMED' THEN subtotal ELSE 0 END), 0) as confirmed_subtotal")
        )
            ->where('created_at', '>=', now()->subDays(30))
            ->groupBy(DB::raw("TO_CHAR(created_at, 'YYYY-MM-DD')"))
            ->orderBy('date')
            ->get();

        $recentOrders = Order::with('user:id,name,email')
            ->orderByDesc('created_at')
            ->limit(10)
            ->get();

        $attentionOrders = Order::with('user:id,name,email')
            ->whereIn('status', ['MANUAL_REVIEW', 'FAILED'])
            ->orderByDesc('updated_at')
            ->limit(10)
            ->get();

        return response()->json([
            'data' => [
                'status_counts' => [
                    'PENDING' => (int) ($statusCounts['PENDING'] ?? 0),
                    'PROCESSING' => (int) ($statusCounts['PROCESSING'] ?? 0),
                    'CONFIRMED' => (int) ($statusCounts['CONFIRMED'] ?? 0),
                    'FAILED' => (int) ($statusCounts['FAILED'] ?? 0),
                    'MANUAL_REVIEW' => (int) ($statusCounts['MANUAL_REVIEW'] ?? 0),
                    'CANCELLED' => (int) ($statusCounts['CANCELLED'] ?? 0),
                ],
                'total_orders' => (int) $statusCounts->sum(),
                'daily_volume' => $dailyVolume,
                'recent_orders' => $recentOrders,
                'attention_orders' => $attentionOrders,
            ],
        ]);
    }
}
