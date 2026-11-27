<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

return new class extends Migration {
    public function up(): void
    {
        Schema::create('webhook_outbox', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('event_type', 80);
            $table->jsonb('payload');
            $table->enum('status', ['PENDING', 'SENT', 'FAILED'])->default('PENDING')->index();
            $table->integer('attempts')->default(0);
            $table->text('last_error')->nullable();
            $table->timestamp('created_at')->useCurrent();
            $table->timestamp('processed_at')->nullable();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('webhook_outbox');
    }
};
