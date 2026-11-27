<?php

namespace App\Console\Commands;

use App\Jobs\DispatchOutboxWebhookJob;
use App\Models\WebhookOutbox;
use Illuminate\Console\Command;

class SweepOutboxCommand extends Command
{
    protected $signature = 'outbox:sweep';
    protected $description = 'Dispatches any stale PENDING transactional outbox events to the Redis queue';

    public function handle(): int
    {
        $stale = WebhookOutbox::where('status', 'PENDING')
            ->where('created_at', '<=', now()->subSeconds(5))
            ->orderBy('created_at')
            ->limit(50)
            ->get();

        foreach ($stale as $row) {
            DispatchOutboxWebhookJob::dispatch($row->id);
        }

        if ($stale->isNotEmpty()) {
            $this->info("Swept {$stale->count()} pending outbox event(s).");
        }

        return self::SUCCESS;
    }
}
