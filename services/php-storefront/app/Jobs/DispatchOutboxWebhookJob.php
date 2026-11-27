<?php

namespace App\Jobs;

use App\Models\Order;
use App\Models\WebhookOutbox;
use Illuminate\Bus\Queueable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Bus\Dispatchable;
use Illuminate\Queue\InteractsWithQueue;
use Illuminate\Queue\SerializesModels;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Throwable;

class DispatchOutboxWebhookJob implements ShouldQueue
{
    use Dispatchable, InteractsWithQueue, Queueable, SerializesModels;

    public int $tries = 5;

    public function __construct(public readonly string $outboxId)
    {
    }

    public function backoff(): array
    {
        return [2, 5, 10, 20, 30];
    }

    public function handle(): void
    {
        $outbox = WebhookOutbox::find($this->outboxId);
        if (!$outbox || $outbox->status === 'SENT') {
            return;
        }

        $rawPayload = json_encode($outbox->payload, JSON_UNESCAPED_SLASHES | JSON_UNESCAPED_UNICODE);
        $secret = (string) config('services.webhook.secret');
        if ($secret === '') {
            throw new \RuntimeException('Webhook secret is not configured');
        }
        $timestamp = (string) time();
        $signature = hash_hmac('sha256', $timestamp . '.' . $rawPayload, $secret);
        $webhookUrl = $outbox->event_type === 'product.created'
            ? config('services.webhook.n8n_inventory_url')
            : config('services.webhook.n8n_url');

        $outbox->attempts += 1;

        try {
            $response = Http::withHeaders([
                'X-Signature' => $signature,
                'X-Timestamp' => $timestamp,
                'X-Event-Type' => $outbox->event_type,
                'X-Outbox-Id' => $outbox->id,
            ])
                ->timeout(15)
                ->withBody($rawPayload, 'application/json')
                ->post($webhookUrl);

            if ($response->successful()) {
                $outbox->status = 'SENT';
                $outbox->last_error = null;
                $outbox->processed_at = now();
                $outbox->save();

                if ($outbox->event_type === 'order.created' && !empty($outbox->payload['order_id'])) {
                    Order::where('id', $outbox->payload['order_id'])
                        ->where('status', 'PENDING')
                        ->update(['status' => 'PROCESSING']);
                }

                Log::info('Outbox webhook delivered to n8n', [
                    'outbox_id' => $outbox->id,
                    'event_type' => $outbox->event_type,
                    'status_code' => $response->status(),
                ]);
                return;
            }

            $error = sprintf('HTTP %d: %s', $response->status(), substr($response->body(), 0, 500));
            $outbox->last_error = $error;
            if ($outbox->attempts >= $this->tries) {
                $outbox->status = 'FAILED';
            }
            $outbox->save();

            throw new \RuntimeException($error);
        } catch (Throwable $e) {
            $outbox->last_error = substr($e->getMessage(), 0, 1000);
            if ($outbox->attempts >= $this->tries) {
                $outbox->status = 'FAILED';
            }
            $outbox->save();

            Log::warning('Outbox webhook delivery failed', [
                'outbox_id' => $outbox->id,
                'event_type' => $outbox->event_type,
                'attempt' => $outbox->attempts,
                'error' => $e->getMessage(),
            ]);

            throw $e;
        }
    }
}
