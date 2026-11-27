<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Model;

class Product extends Model
{
    protected $fillable = [
        'category_id',
        'sku',
        'name',
        'slug',
        'brand',
        'short_description',
        'description',
        'hsn_code',
        'base_price',
        'mrp',
        'selling_price',
        'gst_rate',
        'tax_inclusive',
        'display_stock',
        'low_stock_threshold',
        'unit',
        'weight_kg',
        'dimensions_json',
        'attributes_json',
        'is_active',
        'status',
        'is_featured',
    ];

    protected $casts = [
        'base_price' => 'decimal:2',
        'mrp' => 'decimal:2',
        'selling_price' => 'decimal:2',
        'gst_rate' => 'decimal:2',
        'tax_inclusive' => 'boolean',
        'display_stock' => 'integer',
        'low_stock_threshold' => 'integer',
        'weight_kg' => 'decimal:2',
        'dimensions_json' => 'array',
        'attributes_json' => 'array',
        'is_active' => 'boolean',
        'is_featured' => 'boolean',
    ];

    protected $appends = ['primary_image_url', 'discount_percent'];

    public function category()
    {
        return $this->belongsTo(Category::class);
    }

    public function images()
    {
        return $this->hasMany(ProductImage::class)->orderByDesc('is_primary')->orderBy('sort_order')->orderBy('id');
    }

    public function getPrimaryImageUrlAttribute(): ?string
    {
        if ($this->relationLoaded('images') && $this->images->isNotEmpty()) {
            $primary = $this->images->firstWhere('is_primary', true) ?? $this->images->first();
            return $primary?->url;
        }
        return null;
    }

    public function getDiscountPercentAttribute(): int
    {
        $mrp = (float) ($this->mrp ?? 0);
        $selling = (float) ($this->selling_price ?? $this->base_price ?? 0);
        if ($mrp <= 0 || $selling >= $mrp) {
            return 0;
        }
        return (int) round((($mrp - $selling) / $mrp) * 100);
    }
}
