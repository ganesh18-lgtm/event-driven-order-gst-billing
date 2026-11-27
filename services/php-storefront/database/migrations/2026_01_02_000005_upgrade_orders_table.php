<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->jsonb('shipping_address_json')->nullable()->after('shipping_state_code');
            $table->string('buyer_gstin', 15)->nullable()->after('shipping_address_json');
            $table->string('payment_method', 30)->default('UPI')->after('buyer_gstin');
        });
    }

    public function down(): void
    {
        Schema::table('orders', function (Blueprint $table) {
            $table->dropColumn(['shipping_address_json', 'buyer_gstin', 'payment_method']);
        });
    }
};
