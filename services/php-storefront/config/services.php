<?php

return [
    'jwt' => [
        'secret' => env('JWT_SECRET', ''),
        'issuer' => env('JWT_ISSUER', 'gst-order-engine'),
        'audience' => env('JWT_AUDIENCE', 'gst-order-engine'),
        'ttl_minutes' => (int) env('JWT_TTL_MINUTES', 60),
        'refresh_ttl_minutes' => (int) env('JWT_REFRESH_TTL_MINUTES', 10080),
    ],
    'webhook' => [
        'secret' => env('WEBHOOK_SECRET', ''),
        'n8n_url' => env('N8N_WEBHOOK_URL', 'http://n8n-main:5678/webhook/order-created'),
        'n8n_inventory_url' => env('N8N_INVENTORY_WEBHOOK_URL', 'http://n8n-main:5678/webhook/inventory-sync'),
    ],
];
