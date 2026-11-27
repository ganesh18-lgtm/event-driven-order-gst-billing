#!/usr/bin/env bash
set -euo pipefail

# Step 23: Chaos & Fault-Tolerance Verification Script
BASE_URL="${BASE_URL:-http://localhost:8080}"
CUSTOMER_PASSWORD="${CUSTOMER_PASSWORD:?Set CUSTOMER_PASSWORD}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:?Set ADMIN_PASSWORD}"

echo "1. Logging in as Customer (priya@example.com)..."
CUST_TOKEN=$(curl -sf -X POST "$BASE_URL/api/store/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"priya@example.com\",\"password\":\"$CUSTOMER_PASSWORD\"}" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(d.access_token)")

echo "2. Stopping dotnet-billing container to simulate downstream outage..."
docker compose stop dotnet-billing

echo "3. Placing an order while .NET billing is down..."
ORDER_ID=$(curl -sf -X POST "$BASE_URL/api/store/orders" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $CUST_TOKEN" \
  -d '{"shipping_state_code":"33","items":[{"sku":"SKU-LAPTOP-001","quantity":1}]}' | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(d.data.id)")

echo "Order ID: $ORDER_ID — waiting 15s for n8n retries + ops-error-handler..."
sleep 15

STATUS=$(curl -sf "$BASE_URL/api/store/orders/$ORDER_ID" \
  -H "Authorization: Bearer $CUST_TOKEN" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(d.data.status)")
echo "Current order status: $STATUS (expected MANUAL_REVIEW)"

echo "4. Restarting dotnet-billing container..."
docker compose start dotnet-billing
sleep 5

echo "5. Logging in as Admin and triggering Retry Billing..."
ADMIN_TOKEN=$(curl -sf -X POST "$BASE_URL/api/store/auth/login" \
  -H "Content-Type: application/json" \
  -d "{\"email\":\"admin@gstengine.in\",\"password\":\"$ADMIN_PASSWORD\"}" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(d.access_token)")

curl -sf -X POST "$BASE_URL/api/store/admin/orders/$ORDER_ID/retry" \
  -H "Authorization: Bearer $ADMIN_TOKEN"
echo ""

sleep 6
FINAL_STATUS=$(curl -sf "$BASE_URL/api/store/orders/$ORDER_ID" \
  -H "Authorization: Bearer $CUST_TOKEN" | node -e "const d=JSON.parse(require('fs').readFileSync(0,'utf8'));console.log(d.data.status + ' | Invoice: ' + d.data.invoice_number)")

echo "6. Final recovered order state: $FINAL_STATUS"
