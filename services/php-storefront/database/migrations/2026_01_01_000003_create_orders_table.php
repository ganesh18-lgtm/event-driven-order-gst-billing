<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('orders', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignId('user_id')->constrained('users')->cascadeOnDelete();
            $table->enum('status', [
                'PENDING',
                'PROCESSING',
                'CONFIRMED',
                'FAILED',
                'CANCELLED',
                'MANUAL_REVIEW',
            ])->default('PENDING')->index();
            $table->decimal('subtotal', 12, 2);
            $table->string('shipping_state_code', 2);
            $table->string('invoice_number', 40)->nullable();
            $table->text('failure_reason')->nullable();
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('orders');
    }
};
