#!/usr/bin/env bash
set -e

if [ ! -f .env ]; then
  cp .env.example .env
fi

echo "[php-worker] Waiting for migrations to complete..."
sleep 5

# Background outbox sweeper guarantees delivery even if Redis had a transient drop
(
  while true; do
    php artisan outbox:sweep --quiet || true
    sleep 10
  done
) &

echo "[php-worker] Starting Laravel Queue Worker on Redis..."
exec php artisan queue:work redis --tries=5 --backoff=3 --sleep=1 --timeout=30 --verbose
