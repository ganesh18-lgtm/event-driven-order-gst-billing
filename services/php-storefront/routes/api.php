<?php

use App\Http\Controllers\AddressController;
use App\Http\Controllers\AuthController;
use App\Http\Controllers\CategoryController;
use App\Http\Controllers\InternalOrderController;
use App\Http\Controllers\OrderController;
use App\Http\Controllers\ProductController;
use Illuminate\Support\Facades\Route;

// Public routes
Route::get('/health', fn () => response()->json(['status' => 'ok', 'service' => 'php-storefront']));

Route::prefix('auth')->group(function () {
    Route::post('/register', [AuthController::class, 'register'])->middleware('throttle:auth');
    Route::post('/login', [AuthController::class, 'login'])->middleware('throttle:auth');
    Route::post('/refresh', [AuthController::class, 'refresh'])->middleware('throttle:refresh');
    Route::post('/logout', [AuthController::class, 'logout']);
});

Route::get('/categories', [CategoryController::class, 'index']);
Route::get('/products', [ProductController::class, 'index']);
Route::get('/products/{slug}', [ProductController::class, 'show']);

// Authenticated routes (JWT)
Route::middleware('jwt.auth')->group(function () {
    Route::get('/auth/me', [AuthController::class, 'me']);
    Route::put('/auth/profile', [AuthController::class, 'updateProfile']);

    // Customer saved addresses
    Route::get('/addresses', [AddressController::class, 'index']);
    Route::post('/addresses', [AddressController::class, 'store']);
    Route::put('/addresses/{id}', [AddressController::class, 'update']);
    Route::delete('/addresses/{id}', [AddressController::class, 'destroy']);

    // Customer & Admin order operations
    Route::get('/orders', [OrderController::class, 'index']);
    Route::post('/orders', [OrderController::class, 'store'])->middleware(['role:CUSTOMER,ADMIN', 'throttle:orders']);
    Route::get('/orders/{id}', [OrderController::class, 'show']);

    // Admin & Finance read operations
    Route::prefix('admin')->middleware('role:ADMIN,FINANCE')->group(function () {
        Route::get('/orders', [OrderController::class, 'index']);
        Route::get('/dashboard/orders', [OrderController::class, 'adminDashboard']);
        Route::get('/products', [ProductController::class, 'adminIndex']);
    });

    // Admin write operations
    Route::prefix('admin')->middleware('role:ADMIN')->group(function () {
        Route::post('/categories', [CategoryController::class, 'store']);
        Route::post('/products', [ProductController::class, 'store']);
        Route::put('/products/{id}', [ProductController::class, 'update']);
        Route::post('/products/{id}', [ProductController::class, 'update']);
        Route::delete('/products/{id}', [ProductController::class, 'destroy']);
        Route::patch('/products/{sku}/stock', [ProductController::class, 'syncStock']);
        Route::post('/orders/{id}/retry', [OrderController::class, 'retry']);
        Route::patch('/orders/{id}/fulfillment', [OrderController::class, 'updateFulfillment']);
    });
});

// Service-to-service internal callbacks (HMAC-SHA256 verified)
Route::middleware('hmac.verify')->prefix('internal')->group(function () {
    Route::patch('/orders/{id}/status', [InternalOrderController::class, 'updateStatus']);
    Route::patch('/products/{sku}/stock', [ProductController::class, 'syncStock']);
});
