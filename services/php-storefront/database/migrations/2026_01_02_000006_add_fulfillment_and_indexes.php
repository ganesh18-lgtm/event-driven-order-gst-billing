<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->string('fulfillment_status', 30)->default('ORDER_PLACED')->after('status');
            $table->timestamp('shipped_at')->nullable()->after('failure_reason');
            $table->timestamp('delivered_at')->nullable()->after('shipped_at');
            $table->index(['user_id', 'created_at'], 'orders_user_created_idx');
            $table->index(['status', 'fulfillment_status'], 'orders_status_fulfill_idx');
        });

        DB::table('orders')
            ->where('status', 'CONFIRMED')
            ->update(['fulfillment_status' => 'SELLER_CONFIRMED']);

        Schema::table('products', function (Blueprint $table) {
            $table->index(['is_active', 'status', 'category_id'], 'products_catalog_idx');
            $table->index('brand', 'products_brand_idx');
        });

        Schema::table('webhook_outbox', function (Blueprint $table) {
            $table->index(['status', 'created_at'], 'outbox_status_created_idx');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropIndex('orders_user_created_idx');
            $table->dropIndex('orders_status_fulfill_idx');
            $table->dropColumn(['fulfillment_status', 'shipped_at', 'delivered_at']);
        });

        Schema::table('products', function (Blueprint $table) {
            $table->dropIndex('products_catalog_idx');
            $table->dropIndex('products_brand_idx');
        });

        Schema::table('webhook_outbox', function (Blueprint $table) {
            $table->dropIndex('outbox_status_created_idx');
        });
    }
};
