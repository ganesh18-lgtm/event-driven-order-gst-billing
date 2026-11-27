<?php

namespace App\Http\Controllers;

use App\Jobs\DispatchOutboxWebhookJob;
use App\Models\Category;
use App\Models\Product;
use App\Models\ProductImage;
use App\Models\WebhookOutbox;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;
use Illuminate\Validation\Rule;

class ProductController extends Controller
{
    private const CACHE_KEY = 'products:active';

    public function index(Request $request): JsonResponse
    {
        $hasFilters = $request->hasAny([
            'search', 'category', 'brand', 'min_price', 'max_price',
            'gst_rate', 'in_stock', 'featured', 'sort', 'page', 'per_page',
        ]);

        if (!$hasFilters) {
            $products = Cache::remember(self::CACHE_KEY, 60, function () {
                return Product::with(['category:id,name,slug', 'images'])
                    ->where('is_active', true)
                    ->where('status', 'ACTIVE')
                    ->orderBy('id')
                    ->get();
            });

            $brands = $products->pluck('brand')->filter()->unique()->values();
            return response()->json([
                'data' => $products,
                'meta' => [
                    'current_page' => 1,
                    'last_page' => 1,
                    'total' => $products->count(),
                    'brands' => $brands,
                ],
            ]);
        }

        $query = Product::with(['category:id,name,slug', 'images'])
            ->where('is_active', true)
            ->where('status', 'ACTIVE');

        if ($request->filled('search')) {
            $rawTerm = mb_substr(trim($request->string('search')->toString()), 0, 120);
            $escaped = str_replace(['\\', '%', '_'], ['\\\\', '\\%', '\\_'], $rawTerm);
            $term = '%' . $escaped . '%';
            $query->where(function ($q) use ($term) {
                $q->where('name', 'ilike', $term)
                    ->orWhere('sku', 'ilike', $term)
                    ->orWhere('brand', 'ilike', $term)
                    ->orWhere('short_description', 'ilike', $term)
                    ->orWhereHas('category', fn ($cq) => $cq->where('name', 'ilike', $term));
            });
        }

        if ($request->filled('category')) {
            $cat = $request->string('category')->toString();
            if (is_numeric($cat)) {
                $query->where('category_id', (int) $cat);
            } else {
                $catIds = Category::where('slug', $cat)->pluck('id');
                $query->whereIn('category_id', $catIds);
            }
        }

        if ($request->filled('brand')) {
            $brands = array_filter(array_map('trim', explode(',', $request->string('brand')->toString())));
            if (!empty($brands)) {
                $query->whereIn('brand', $brands);
            }
        }

        if ($request->filled('min_price')) {
            $query->where('selling_price', '>=', (float) $request->input('min_price'));
        }
        if ($request->filled('max_price')) {
            $query->where('selling_price', '<=', (float) $request->input('max_price'));
        }

        if ($request->filled('gst_rate')) {
            $rates = array_filter(array_map('floatval', explode(',', $request->string('gst_rate')->toString())), fn ($r) => $r >= 0);
            if (!empty($rates)) {
                $query->whereIn('gst_rate', $rates);
            }
        }

        if ($request->boolean('in_stock')) {
            $query->where('display_stock', '>', 0);
        }

        if ($request->boolean('featured')) {
            $query->where('is_featured', true);
        }

        $sort = $request->string('sort', 'relevance')->toString();
        match ($sort) {
            'price_asc' => $query->orderBy('selling_price', 'asc'),
            'price_desc' => $query->orderBy('selling_price', 'desc'),
            'newest' => $query->orderByDesc('created_at')->orderByDesc('id'),
            default => $query->orderByDesc('is_featured')->orderBy('id'),
        };

        $perPage = min(max((int) $request->input('per_page', 24), 1), 60);
        $paginated = $query->paginate($perPage);

        $allBrands = Product::where('is_active', true)
            ->where('status', 'ACTIVE')
            ->distinct()
            ->pluck('brand')
            ->filter()
            ->values();

        return response()->json([
            'data' => $paginated->items(),
            'meta' => [
                'current_page' => $paginated->currentPage(),
                'last_page' => $paginated->lastPage(),
                'total' => $paginated->total(),
                'brands' => $allBrands,
            ],
        ]);
    }

    public function show(string $slugOrId): JsonResponse
    {
        $query = Product::with(['category:id,name,slug', 'images']);
        $product = is_numeric($slugOrId)
            ? $query->where('id', (int) $slugOrId)->firstOrFail()
            : $query->where('slug', $slugOrId)->firstOrFail();

        return response()->json(['data' => $product]);
    }

    public function adminIndex(Request $request): JsonResponse
    {
        $query = Product::with(['category:id,name,slug', 'images'])->orderByDesc('id');
        if ($request->filled('search')) {
            $term = '%' . trim($request->string('search')) . '%';
            $query->where(fn ($q) => $q->where('name', 'ilike', $term)->orWhere('sku', 'ilike', $term)->orWhere('brand', 'ilike', $term));
        }
        if ($request->filled('status') && $request->string('status')->toString() !== 'ALL') {
            $query->where('status', strtoupper($request->string('status')->toString()));
        }

        return response()->json(['data' => $query->get()]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'sku' => ['required', 'string', 'max:64', 'unique:products,sku'],
            'name' => ['required', 'string', 'max:180'],
            'slug' => ['nullable', 'string', 'max:200', 'unique:products,slug'],
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'brand' => ['nullable', 'string', 'max:100'],
            'short_description' => ['nullable', 'string', 'max:300'],
            'description' => ['nullable', 'string'],
            'hsn_code' => ['required', 'string', 'min:4', 'max:12'],
            'mrp' => ['nullable', 'numeric', 'min:0.01'],
            'selling_price' => ['nullable', 'numeric', 'min:0.01'],
            'base_price' => ['nullable', 'numeric', 'min:0.01'],
            'gst_rate' => ['required', Rule::in([0, 5, 12, 18, 28, '0', '5', '12', '18', '28', '0.00', '5.00', '12.00', '18.00', '28.00'])],
            'tax_inclusive' => ['sometimes'],
            'initial_stock' => ['nullable', 'integer', 'min:0'],
            'display_stock' => ['nullable', 'integer', 'min:0'],
            'low_stock_threshold' => ['sometimes', 'integer', 'min:0'],
            'unit' => ['sometimes', 'string', 'max:20'],
            'weight_kg' => ['nullable', 'numeric', 'min:0'],
            'dimensions_json' => ['nullable'],
            'attributes_json' => ['nullable'],
            'status' => ['sometimes', Rule::in(['DRAFT', 'ACTIVE', 'ARCHIVED'])],
            'is_featured' => ['sometimes'],
            'is_active' => ['sometimes'],
            'images' => ['nullable', 'array', 'max:6'],
            'images.*' => ['file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        $sellingPrice = (float) ($validated['selling_price'] ?? $validated['base_price'] ?? 0);
        if ($sellingPrice <= 0) {
            return response()->json(['error' => 'selling_price or base_price is required'], 422);
        }

        $mrp = (float) ($validated['mrp'] ?? $sellingPrice);
        $gstRate = (float) $validated['gst_rate'];
        $taxInclusive = filter_var($validated['tax_inclusive'] ?? false, FILTER_VALIDATE_BOOLEAN);
        // base_price passed to .NET GST engine is always pre-tax unit price
        $basePrice = $taxInclusive && $gstRate > 0
            ? round($sellingPrice / (1 + ($gstRate / 100)), 2)
            : round($sellingPrice, 2);

        $initialStock = (int) ($validated['initial_stock'] ?? $validated['display_stock'] ?? 0);
        $lowThreshold = (int) ($validated['low_stock_threshold'] ?? 5);
        $status = $validated['status'] ?? 'ACTIVE';
        $isActive = array_key_exists('is_active', $validated)
            ? filter_var($validated['is_active'], FILTER_VALIDATE_BOOLEAN)
            : ($status === 'ACTIVE');

        $slug = !empty($validated['slug'])
            ? Str::slug($validated['slug'])
            : Str::slug($validated['name'] . '-' . $validated['sku']);
        if (Product::where('slug', $slug)->exists()) {
            $slug .= '-' . substr(Str::uuid()->toString(), 0, 4);
        }

        $dimensions = $this->decodeJsonField($request->input('dimensions_json'));
        $attributes = $this->decodeJsonField($request->input('attributes_json'));

        $product = DB::transaction(function () use (
            $request, $validated, $slug, $mrp, $sellingPrice, $basePrice,
            $gstRate, $taxInclusive, $initialStock, $lowThreshold, $status, $isActive,
            $dimensions, $attributes
        ) {
            $sku = strtoupper(trim($validated['sku']));
            $product = Product::create([
                'category_id' => $validated['category_id'] ?? null,
                'sku' => $sku,
                'name' => $validated['name'],
                'slug' => $slug,
                'brand' => $validated['brand'] ?? 'BharatCore',
                'short_description' => $validated['short_description'] ?? null,
                'description' => $validated['description'] ?? null,
                'hsn_code' => $validated['hsn_code'],
                'base_price' => number_format($basePrice, 2, '.', ''),
                'mrp' => number_format($mrp, 2, '.', ''),
                'selling_price' => number_format($sellingPrice, 2, '.', ''),
                'gst_rate' => number_format($gstRate, 2, '.', ''),
                'tax_inclusive' => $taxInclusive,
                'display_stock' => $initialStock,
                'low_stock_threshold' => $lowThreshold,
                'unit' => strtoupper($validated['unit'] ?? 'PCS'),
                'weight_kg' => $validated['weight_kg'] ?? null,
                'dimensions_json' => $dimensions,
                'attributes_json' => $attributes,
                'is_active' => $isActive,
                'status' => $status,
                'is_featured' => filter_var($validated['is_featured'] ?? false, FILTER_VALIDATE_BOOLEAN),
            ]);

            if ($request->hasFile('images')) {
                foreach ($request->file('images') as $idx => $file) {
                    $path = $file->store('products', 'public');
                    ProductImage::create([
                        'product_id' => $product->id,
                        'image_path' => $path,
                        'is_primary' => $idx === 0,
                        'sort_order' => $idx,
                    ]);
                }
            }

            // Transactional Outbox: emit product.created so n8n initializes billing_db.inventory_stock
            $outboxId = (string) Str::uuid();
            $outbox = WebhookOutbox::create([
                'id' => $outboxId,
                'event_type' => 'product.created',
                'payload' => [
                    'event_id' => $outboxId,
                    'event_type' => 'product.created',
                    'occurred_at' => now()->toIso8601ZuluString(),
                    'product_id' => $product->id,
                    'sku' => $product->sku,
                    'initial_qty' => $initialStock,
                    'low_stock_threshold' => $lowThreshold,
                ],
                'status' => 'PENDING',
                'attempts' => 0,
                'created_at' => now(),
            ]);

            DB::afterCommit(function () use ($outbox) {
                DispatchOutboxWebhookJob::dispatch($outbox->id);
            });

            return $product->load(['category:id,name,slug', 'images']);
        });

        Cache::forget(self::CACHE_KEY);
        Cache::forget('categories:active');

        return response()->json(['data' => $product], 201);
    }

    public function update(Request $request, int $id): JsonResponse
    {
        $product = Product::findOrFail($id);

        $validated = $request->validate([
            'name' => ['sometimes', 'string', 'max:180'],
            'slug' => ['sometimes', 'string', 'max:200', Rule::unique('products', 'slug')->ignore($product->id)],
            'category_id' => ['nullable', 'integer', 'exists:categories,id'],
            'brand' => ['sometimes', 'string', 'max:100'],
            'short_description' => ['nullable', 'string', 'max:300'],
            'description' => ['nullable', 'string'],
            'hsn_code' => ['sometimes', 'string', 'max:12'],
            'mrp' => ['sometimes', 'numeric', 'min:0.01'],
            'selling_price' => ['sometimes', 'numeric', 'min:0.01'],
            'base_price' => ['sometimes', 'numeric', 'min:0.01'],
            'gst_rate' => ['sometimes', 'numeric', 'min:0', 'max:28'],
            'tax_inclusive' => ['sometimes'],
            'display_stock' => ['sometimes', 'integer', 'min:0'],
            'low_stock_threshold' => ['sometimes', 'integer', 'min:0'],
            'unit' => ['sometimes', 'string', 'max:20'],
            'weight_kg' => ['nullable', 'numeric', 'min:0'],
            'dimensions_json' => ['nullable'],
            'attributes_json' => ['nullable'],
            'status' => ['sometimes', Rule::in(['DRAFT', 'ACTIVE', 'ARCHIVED'])],
            'is_featured' => ['sometimes'],
            'is_active' => ['sometimes'],
            'images' => ['nullable', 'array', 'max:6'],
            'images.*' => ['file', 'image', 'mimes:jpg,jpeg,png,webp', 'max:5120'],
        ]);

        if (isset($validated['selling_price']) || isset($validated['gst_rate']) || isset($validated['tax_inclusive'])) {
            $selling = (float) ($validated['selling_price'] ?? $product->selling_price ?? $product->base_price);
            $gst = (float) ($validated['gst_rate'] ?? $product->gst_rate);
            $inc = array_key_exists('tax_inclusive', $validated)
                ? filter_var($validated['tax_inclusive'], FILTER_VALIDATE_BOOLEAN)
                : (bool) $product->tax_inclusive;
            $validated['tax_inclusive'] = $inc;
            $validated['base_price'] = $inc && $gst > 0
                ? round($selling / (1 + ($gst / 100)), 2)
                : round($selling, 2);
        }

        if (isset($validated['status'])) {
            $validated['is_active'] = $validated['status'] === 'ACTIVE';
        }
        if (array_key_exists('is_featured', $validated)) {
            $validated['is_featured'] = filter_var($validated['is_featured'], FILTER_VALIDATE_BOOLEAN);
        }
        if ($request->has('dimensions_json')) {
            $validated['dimensions_json'] = $this->decodeJsonField($request->input('dimensions_json'));
        }
        if ($request->has('attributes_json')) {
            $validated['attributes_json'] = $this->decodeJsonField($request->input('attributes_json'));
        }

        $product->update($validated);

        if ($request->hasFile('images')) {
            $existingCount = $product->images()->count();
            foreach ($request->file('images') as $idx => $file) {
                $path = $file->store('products', 'public');
                ProductImage::create([
                    'product_id' => $product->id,
                    'image_path' => $path,
                    'is_primary' => $existingCount === 0 && $idx === 0,
                    'sort_order' => $existingCount + $idx,
                ]);
            }
        }

        Cache::forget(self::CACHE_KEY);
        Cache::forget('categories:active');

        return response()->json(['data' => $product->fresh()->load(['category:id,name,slug', 'images'])]);
    }

    public function syncStock(Request $request, string $sku): JsonResponse
    {
        $validated = $request->validate([
            'available_qty' => ['required', 'integer', 'min:0'],
        ]);

        $product = Product::where('sku', strtoupper($sku))->first();
        if (!$product) {
            return response()->json(['status' => 'ignored', 'reason' => 'SKU not in storefront catalogue'], 200);
        }

        $product->display_stock = $validated['available_qty'];
        $product->save();

        Cache::forget(self::CACHE_KEY);

        return response()->json(['data' => $product]);
    }

    public function destroy(int $id): JsonResponse
    {
        $product = Product::findOrFail($id);
        $hasOrders = DB::table('order_items')->where('product_id', $product->id)->exists();

        if ($hasOrders) {
            $product->status = 'ARCHIVED';
            $product->is_active = false;
            $product->save();
        } else {
            foreach ($product->images as $img) {
                if (!str_starts_with($img->image_path, 'http')) {
                    Storage::disk('public')->delete($img->image_path);
                }
            }
            $product->delete();
        }

        Cache::forget(self::CACHE_KEY);
        Cache::forget('categories:active');

        return response()->json(['deleted' => true]);
    }

    private function decodeJsonField(mixed $value): ?array
    {
        if (is_array($value)) {
            return $value;
        }
        if (is_string($value) && trim($value) !== '') {
            $decoded = json_decode($value, true);
            return is_array($decoded) ? $decoded : null;
        }
        return null;
    }
}
