<?php

namespace App\Models;

use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;

class WebhookOutbox extends Model
{
    use HasUuids;

    protected $table = 'webhook_outbox';
    public $incrementing = false;
    protected $keyType = 'string';
    public $timestamps = false;

    protected $fillable = [
        'id',
        'event_type',
        'payload',
        'status',
        'attempts',
        'last_error',
        'created_at',
        'processed_at',
    ];

    protected $casts = [
        'payload' => 'array',
        'attempts' => 'integer',
        'created_at' => 'datetime',
        'processed_at' => 'datetime',
    ];
}
