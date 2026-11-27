import http from 'k6/http';
import { check, sleep } from 'k6';
import { Counter } from 'k6/metrics';

/**
 * Step 22: Concurrency & Overselling Prevention Test (k6)
 *
 * Precondition: SKU-ROUTER-004 starts with available_qty = 10 in billing_db.
 * Fires 50 simultaneous VUs ordering 1 unit each of SKU-ROUTER-004.
 *
 * Expected Result:
 *  - All 50 POST /api/store/orders requests return 202 Accepted immediately.
 *  - After async n8n + .NET processing:
 *      * Exactly 10 orders reach CONFIRMED
 *      * Exactly 40 orders reach FAILED (Insufficient stock)
 *      * billing_db.inventory_stock.available_qty == 0 (never negative)
 */

export const options = {
  scenarios: {
    flash_sale_burst: {
      executor: 'per-vu-iterations',
      vus: 50,
      iterations: 1,
      maxDuration: '60s',
    },
  },
};

const BASE_URL = __ENV.BASE_URL || 'http://localhost:8080';
const CUSTOMER_EMAIL = __ENV.CUSTOMER_EMAIL || 'priya@example.com';
const CUSTOMER_PASSWORD = __ENV.CUSTOMER_PASSWORD;
if (!CUSTOMER_PASSWORD) {
  throw new Error('Set CUSTOMER_PASSWORD via k6 -e CUSTOMER_PASSWORD=...');
}
const TARGET_SKU = __ENV.TARGET_SKU || 'SKU-ROUTER-004';

const acceptedOrders = new Counter('orders_accepted_202');

export function setup() {
  const loginRes = http.post(
    `${BASE_URL}/api/store/auth/login`,
    JSON.stringify({ email: CUSTOMER_EMAIL, password: CUSTOMER_PASSWORD }),
    { headers: { 'Content-Type': 'application/json' } }
  );

  check(loginRes, {
    'login succeeded (200)': (r) => r.status === 200,
  });

  const body = JSON.parse(loginRes.body);
  return { token: body.access_token };
}

export default function (data) {
  const payload = JSON.stringify({
    shipping_state_code: '33',
    items: [{ sku: TARGET_SKU, quantity: 1 }],
  });

  const res = http.post(`${BASE_URL}/api/store/orders`, payload, {
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${data.token}`,
    },
  });

  const ok = check(res, {
    'order accepted (202)': (r) => r.status === 202,
  });

  if (ok) {
    acceptedOrders.add(1);
  }
}

export function teardown(data) {
  // Wait briefly for n8n workers & .NET billing to finish all 50 queued jobs
  sleep(10);

  const ordersRes = http.get(`${BASE_URL}/api/store/orders`, {
    headers: { Authorization: `Bearer ${data.token}` },
  });

  if (ordersRes.status === 200) {
    const orders = JSON.parse(ordersRes.body).data || [];
    const confirmed = orders.filter((o) => o.status === 'CONFIRMED').length;
    const failed = orders.filter((o) => o.status === 'FAILED').length;
    const pending = orders.filter((o) => o.status === 'PENDING' || o.status === 'PROCESSING').length;
    console.log(
      `[k6 Summary] Recent orders -> CONFIRMED: ${confirmed}, FAILED: ${failed}, IN-FLIGHT: ${pending}`
    );
  }
}
