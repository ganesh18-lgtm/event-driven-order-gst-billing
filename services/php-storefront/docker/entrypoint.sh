#!/usr/bin/env bash
set -e

if [ ! -f .env ]; then
  cp .env.example .env
fi

if [ -z "$APP_KEY" ] && ! grep -q "APP_KEY=base64:" .env; then
  php artisan key:generate --force
fi

echo "[php-storefront] Running migrations..."
php artisan migrate --force

echo "[php-storefront] Seeding initial catalogue & users..."
php artisan db:seed --force

if [ ! -L /var/www/html/public/storage ]; then
  php artisan storage:link
fi

echo "[php-storefront] Starting PHP-FPM & Nginx on :8000..."
php-fpm -D
exec nginx -g "daemon off;"
