<?php

namespace App\Http\Controllers;

use App\Models\Category;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Str;

class CategoryController extends Controller
{
    public function index(): JsonResponse
    {
        $categories = Cache::remember('categories:active', 60, function () {
            return Category::where('is_active', true)
                ->withCount(['products' => fn ($q) => $q->where('is_active', true)->where('status', 'ACTIVE')])
                ->orderBy('name')
                ->get();
        });

        return response()->json(['data' => $categories]);
    }

    public function store(Request $request): JsonResponse
    {
        $validated = $request->validate([
            'name' => ['required', 'string', 'max:120'],
            'slug' => ['nullable', 'string', 'max:140', 'unique:categories,slug'],
            'parent_id' => ['nullable', 'integer', 'exists:categories,id'],
            'image_url' => ['nullable', 'string', 'max:500', 'regex:/^(https?:\/\/|\/storage\/)/i'],
        ]);

        $slug = !empty($validated['slug']) ? Str::slug($validated['slug']) : Str::slug($validated['name']);
        if (Category::where('slug', $slug)->exists()) {
            $slug .= '-' . substr(Str::uuid()->toString(), 0, 4);
        }

        $category = Category::create([
            'name' => $validated['name'],
            'slug' => $slug,
            'parent_id' => $validated['parent_id'] ?? null,
            'image_url' => $validated['image_url'] ?? null,
            'is_active' => true,
        ]);

        Cache::forget('categories:active');

        return response()->json(['data' => $category], 201);
    }
}
