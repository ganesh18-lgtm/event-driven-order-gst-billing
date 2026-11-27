<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->foreignId('category_id')->nullable()->after('id')->constrained('categories')->nullOnDelete();
            $table->string('slug', 200)->nullable()->after('name');
            $table->string('brand', 100)->default('BharatCore')->after('slug');
            $table->string('short_description', 300)->nullable()->after('brand');
            $table->text('description')->nullable()->after('short_description');
            $table->decimal('mrp', 12, 2)->nullable()->after('base_price');
            $table->decimal('selling_price', 12, 2)->nullable()->after('mrp');
            $table->boolean('tax_inclusive')->default(false)->after('gst_rate');
            $table->integer('low_stock_threshold')->default(5)->after('display_stock');
            $table->string('unit', 20)->default('PCS')->after('low_stock_threshold');
            $table->decimal('weight_kg', 6, 2)->nullable()->after('unit');
            $table->jsonb('dimensions_json')->nullable()->after('weight_kg');
            $table->jsonb('attributes_json')->nullable()->after('dimensions_json');
            $table->string('status', 20)->default('ACTIVE')->after('is_active');
            $table->boolean('is_featured')->default(false)->after('status');
        });

        // Backfill existing products cleanly before adding unique slug constraint
        $existing = DB::table('products')->get();
        foreach ($existing as $row) {
            $slug = Str::slug($row->name . '-' . $row->sku);
            DB::table('products')->where('id', $row->id)->update([
                'slug' => $slug,
                'mrp' => $row->base_price,
                'selling_price' => $row->base_price,
                'status' => $row->is_active ? 'ACTIVE' : 'DRAFT',
            ]);
        }

        Schema::table('products', function (Blueprint $table) {
            $table->string('slug', 200)->nullable(false)->unique()->change();
        });
    }

    public function down(): void
    {
        Schema::table('products', function (Blueprint $table) {
            $table->dropForeign(['category_id']);
            $table->dropUnique(['slug']);
            $table->dropColumn([
                'category_id',
                'slug',
                'brand',
                'short_description',
                'description',
                'mrp',
                'selling_price',
                'tax_inclusive',
                'low_stock_threshold',
                'unit',
                'weight_kg',
                'dimensions_json',
                'attributes_json',
                'status',
                'is_featured',
            ]);
        });
    }
};
