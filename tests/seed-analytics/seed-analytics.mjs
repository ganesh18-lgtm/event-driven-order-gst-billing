import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';

const BASE_URL = process.env.BASE_URL || 'http://localhost:8080';
const WEBHOOK_SECRET = process.env.WEBHOOK_SECRET;
const CUSTOMER_PASS = process.env.SEED_CUSTOMER_PASSWORD;
const ADMIN_PASS = process.env.SEED_ADMIN_PASSWORD;
if (!WEBHOOK_SECRET || !CUSTOMER_PASS || !ADMIN_PASS) {
  throw new Error('Set WEBHOOK_SECRET, SEED_CUSTOMER_PASSWORD, and SEED_ADMIN_PASSWORD environment variables.');
}
const DOCKER_EXE = process.env.DOCKER_EXE || 'docker';

function signHmac(rawBody) {
  const ts = String(Math.floor(Date.now() / 1000));
  return {
    ts,
    sig: crypto.createHmac('sha256', WEBHOOK_SECRET).update(`${ts}.${rawBody}`).digest('hex'),
  };
}

function psql(db, sql) {
  execFileSync(
    DOCKER_EXE,
    ['exec', '-i', 'gst-postgres', 'psql', '-U', 'postgres', '-d', db, '-v', 'ON_ERROR_STOP=1'],
    { input: sql, stdio: ['pipe', 'pipe', 'pipe'] }
  );
}

async function apiJson(path, options = {}) {
  const res = await fetch(`${BASE_URL}${path}`, options);
  const text = await res.text();
  let json = {};
  try {
    json = text ? JSON.parse(text) : {};
  } catch {
    json = { raw: text };
  }
  if (!res.ok) {
    throw new Error(`${options.method || 'GET'} ${path} -> ${res.status}: ${text}`);
  }
  return json;
}

const CUSTOMERS = [
  { name: 'Priya Sundaram', email: 'priya@example.com', pass: CUSTOMER_PASS, state: '33', gstin: '33AAACP1234A1Z2', city: 'Chennai', line1: '18 Cathedral Road', pin: '600086' },
  { name: 'Karthik Subramanian', email: 'karthik.madurai@zoho-demo.in', pass: CUSTOMER_PASS, state: '33', gstin: '33AAACK8812M1Z4', city: 'Madurai', line1: '42 KK Nagar Main Rd', pin: '625020' },
  { name: 'Ananya Krishnan', email: 'ananya.cbe@psg-demo.in', pass: CUSTOMER_PASS, state: '33', gstin: null, city: 'Coimbatore', line1: '9 Race Course Road', pin: '641018' },
  { name: 'Rohan Deshmukh', email: 'rohan@example.com', pass: CUSTOMER_PASS, state: '29', gstin: '29AAACR5678B1Z9', city: 'Bengaluru', line1: '42 Indiranagar 100ft Rd', pin: '560038' },
  { name: 'Vikram Mehta', email: 'vikram.mum@tata-demo.in', pass: CUSTOMER_PASS, state: '27', gstin: '27AAACV4419P1Z1', city: 'Mumbai', line1: '101 Nariman Point', pin: '400021' },
  { name: 'Neha Kapoor', email: 'neha.del@hcl-demo.in', pass: CUSTOMER_PASS, state: '07', gstin: '07AAACN7721R1Z8', city: 'New Delhi', line1: '55 Connaught Place', pin: '110001' },
  { name: 'Siddharth Reddy', email: 'siddharth.hyd@cyient-demo.in', pass: CUSTOMER_PASS, state: '36', gstin: null, city: 'Hyderabad', line1: '14 HITEC City Phase 2', pin: '500081' },
  { name: 'Divya Patel', email: 'divya.amd@adani-demo.in', pass: CUSTOMER_PASS, state: '24', gstin: '24AAACD3310K1Z3', city: 'Ahmedabad', line1: '77 SG Highway', pin: '380054' },
  { name: 'Liam Tan (SG Export)', email: 'liam.sg@pacificcloud-demo.sg', pass: CUSTOMER_PASS, state: '96', gstin: null, city: 'Singapore', line1: '10 Marina Blvd #28-01', pin: '018983' },
  { name: 'Fatima Al-Mansoori (UAE)', email: 'fatima.uae@emiratesit-demo.ae', pass: CUSTOMER_PASS, state: '96', gstin: null, city: 'Dubai', line1: 'DIFC Gate Village 04', pin: '506712' },
  { name: 'Lukas Weber (DE Export)', email: 'lukas.de@berlinlabs-demo.de', pass: CUSTOMER_PASS, state: '96', gstin: null, city: 'Berlin', line1: 'Friedrichstrasse 114A', pin: '10117' },
];

async function ensureCustomer(c) {
  try {
    const login = await apiJson('/api/store/auth/login', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ email: c.email, password: c.pass }),
    });
    return { ...c, id: login.user.id, token: login.access_token };
  } catch {
    const reg = await apiJson('/api/store/auth/register', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: c.name,
        email: c.email,
        password: c.pass,
        gstin: c.gstin,
        state_code: c.state,
      }),
    });
    return { ...c, id: reg.user.id, token: reg.access_token };
  }
}

async function main() {
  console.log('1. Logging in as Admin & restocking SKUs for historical simulation...');
  const adminLogin = await apiJson('/api/store/auth/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: 'admin@gstengine.in', password: ADMIN_PASS }),
  });
  const adminToken = adminLogin.access_token;

  const productsRes = await apiJson('/api/store/products?per_page=40');
  const products = productsRes.data;
  const prodBySku = Object.fromEntries(products.map((p) => [p.sku, p]));

  for (const p of products) {
    await apiJson('/api/billing/inventory/restock', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ sku: p.sku, quantity: 120 }),
    });
  }

  console.log('2. Ensuring 11 domestic + international customer accounts...');
  const users = [];
  for (const c of CUSTOMERS) {
    users.push(await ensureCustomer(c));
  }

  const now = new Date('2026-11-26T14:00:00Z');
  const daysAgo = (d) => new Date(now.getTime() - d * 86400_000).toISOString();
  const monthsAgo = (m, day = 14) => {
    const dt = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - m, day, 11, 30, 0));
    return dt.toISOString();
  };
  const yearDate = (y, monthIdx, day) => new Date(Date.UTC(y, monthIdx, day, 12, 0, 0)).toISOString();

  // Real-world growing curve across Years -> Months -> Last 30 Days
  const scenarios = [
    // 2023 (Early traction)
    { u: 0, ts: yearDate(2023, 2, 18), items: [['SKU-KEYBOARD-003', 2], ['SKU-CABLE-005', 4]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'UPI' },
    { u: 3, ts: yearDate(2023, 5, 11), items: [['SKU-LAPTOP-001', 1], ['SKU-MOUSE-010', 2]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'CARD' },
    { u: 4, ts: yearDate(2023, 8, 22), items: [['SKU-ROUTER-004', 2]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'NETBANKING' },
    { u: 8, ts: yearDate(2023, 10, 9), items: [['SKU-MONITOR-002', 1]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'CARD' },

    // 2024 (Growth)
    { u: 1, ts: yearDate(2024, 1, 14), items: [['SKU-SWITCH-014', 1], ['SKU-CABLE-018', 3]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'NETBANKING' },
    { u: 5, ts: yearDate(2024, 3, 27), items: [['SKU-MONITOR-002', 2], ['SKU-STAND-009', 2]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'NETBANKING' },
    { u: 9, ts: yearDate(2024, 6, 15), items: [['SKU-DOCK-008', 2], ['SKU-HEADSET-012', 2]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'CARD' },
    { u: 2, ts: yearDate(2024, 8, 5), items: [['SKU-KEYBOARD-003', 1], ['SKU-PAPER-006', 5]], status: 'CANCELLED', reason: 'Customer cancelled prior to dispatch', pm: 'COD' },
    { u: 7, ts: yearDate(2024, 10, 20), items: [['SKU-AP-015', 3]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'UPI' },

    // 2025 (Scale-up)
    { u: 0, ts: yearDate(2025, 0, 19), items: [['SKU-MONITOR-007', 1], ['SKU-DOCK-008', 1]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'CARD' },
    { u: 3, ts: yearDate(2025, 2, 28), items: [['SKU-SWITCH-014', 2], ['SKU-SFP-017', 4]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'NETBANKING' },
    { u: 10, ts: yearDate(2025, 4, 16), items: [['SKU-MONITOR-007', 2]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'CARD' },
    { u: 4, ts: yearDate(2025, 7, 12), items: [['SKU-CAM-011', 3], ['SKU-HEADSET-012', 3]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'UPI' },
    { u: 6, ts: yearDate(2025, 9, 25), items: [['SKU-FIREWALL-016', 2], ['SKU-POWER-019', 4]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'NETBANKING' },
    { u: 1, ts: yearDate(2025, 10, 18), items: [['SKU-LAPTOP-001', 3], ['SKU-MOUSE-010', 3]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'UPI' },

    // Last 12 Months (Dec 2025 – Oct 2026)
    { u: 8, ts: monthsAgo(11, 12), items: [['SKU-DOCK-008', 2], ['SKU-CABLE-005', 5]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'CARD' },
    { u: 0, ts: monthsAgo(10, 16), items: [['SKU-MONITOR-002', 2], ['SKU-KEYPAD-013', 2]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'NETBANKING' },
    { u: 5, ts: monthsAgo(9, 10), items: [['SKU-ROUTER-004', 3], ['SKU-AP-015', 2]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'NETBANKING' },
    { u: 4, ts: monthsAgo(8, 24), items: [['SKU-SWITCH-014', 2], ['SKU-MONITOR-007', 1]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'NETBANKING' }, // FY-End March spike
    { u: 9, ts: monthsAgo(7, 15), items: [['SKU-CAM-011', 4], ['SKU-HEADSET-012', 4]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'CARD' },
    { u: 3, ts: monthsAgo(6, 18), items: [['SKU-LAPTOP-001', 4], ['SKU-STAND-009', 4]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'UPI' },
    { u: 7, ts: monthsAgo(5, 11), items: [['SKU-FIREWALL-016', 2], ['SKU-SFP-017', 5]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'NETBANKING' },
    { u: 1, ts: monthsAgo(4, 20), items: [['SKU-MONITOR-002', 3], ['SKU-KEYBOARD-003', 3]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'CARD' },
    { u: 10, ts: monthsAgo(3, 14), items: [['SKU-MONITOR-007', 2], ['SKU-DOCK-008', 2]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'CARD' },
    { u: 6, ts: monthsAgo(2, 9), items: [['SKU-PAPER-020', 8], ['SKU-PAPER-006', 10], ['SKU-POWER-019', 4]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'UPI' },
    { u: 4, ts: monthsAgo(1, 19), items: [['SKU-SWITCH-014', 3], ['SKU-AP-015', 4]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'NETBANKING' },

    // Last 30 Days (Daily realistic wave)
    { u: 0, ts: daysAgo(28), items: [['SKU-LAPTOP-001', 2], ['SKU-MOUSE-010', 2]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'UPI' },
    { u: 3, ts: daysAgo(26), items: [['SKU-MONITOR-002', 1], ['SKU-STAND-009', 1]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'CARD' },
    { u: 8, ts: daysAgo(24), items: [['SKU-DOCK-008', 3]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'CARD' },
    { u: 2, ts: daysAgo(23), items: [['SKU-KEYBOARD-003', 1]], status: 'CANCELLED', reason: 'Buyer changed shipping address — reordered', pm: 'UPI' },
    { u: 5, ts: daysAgo(21), items: [['SKU-SWITCH-014', 1], ['SKU-CABLE-018', 4]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'NETBANKING' },
    { u: 1, ts: daysAgo(19), items: [['SKU-HEADSET-012', 3], ['SKU-CAM-011', 2]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'UPI' },
    { u: 7, ts: daysAgo(17), items: [['SKU-MONITOR-007', 1], ['SKU-CABLE-005', 2]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'CARD' },
    { u: 6, ts: daysAgo(16), items: [['SKU-POWER-019', 3]], status: 'CANCELLED', reason: 'Cancelled by customer within 10 minutes', pm: 'COD' },
    { u: 4, ts: daysAgo(14), items: [['SKU-FIREWALL-016', 2], ['SKU-SFP-017', 2]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'NETBANKING' },
    { u: 9, ts: daysAgo(12), items: [['SKU-MONITOR-002', 2], ['SKU-KEYPAD-013', 2]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'CARD' },
    { u: 0, ts: daysAgo(10), items: [['SKU-AP-015', 3], ['SKU-ROUTER-004', 1]], status: 'CONFIRMED', ful: 'ORDER_RECEIVED', pm: 'UPI' },
    { u: 3, ts: daysAgo(9), items: [['SKU-LAPTOP-001', 2]], status: 'CANCELLED', reason: 'Duplicate order cancelled by buyer', pm: 'CARD' },
    { u: 5, ts: daysAgo(7), items: [['SKU-MONITOR-007', 2], ['SKU-DOCK-008', 2]], status: 'CONFIRMED', ful: 'SHIPMENT_PROCESSING', pm: 'NETBANKING' },
    { u: 10, ts: daysAgo(5), items: [['SKU-KEYBOARD-003', 4], ['SKU-MOUSE-010', 4]], status: 'CONFIRMED', ful: 'SHIPMENT_PROCESSING', pm: 'CARD' },
    { u: 1, ts: daysAgo(4), items: [['SKU-PAPER-020', 6], ['SKU-PAPER-006', 6]], status: 'CONFIRMED', ful: 'SHIPMENT_PROCESSING', pm: 'UPI' },
    { u: 7, ts: daysAgo(3), items: [['SKU-ROUTER-004', 2]], status: 'FAILED', reason: 'Insufficient stock during flash demand window', pm: 'UPI' },
    { u: 4, ts: daysAgo(2), items: [['SKU-SWITCH-014', 1], ['SKU-AP-015', 2]], status: 'CONFIRMED', ful: 'SELLER_CONFIRMED', pm: 'NETBANKING' },
    { u: 6, ts: daysAgo(1), items: [['SKU-CAM-011', 2]], status: 'CANCELLED', reason: 'Payment gateway authorization timed out', pm: 'CARD' },
    { u: 8, ts: daysAgo(0), items: [['SKU-MONITOR-007', 1], ['SKU-DOCK-008', 1]], status: 'CONFIRMED', ful: 'SELLER_CONFIRMED', pm: 'CARD' },
    { u: 2, ts: daysAgo(0), items: [['SKU-LAPTOP-001', 1]], status: 'MANUAL_REVIEW', reason: 'B2B GSTIN verification pending ops review', pm: 'NETBANKING' },
  ];

  console.log(`3. Generating ${scenarios.length} realistic orders across 2023–2026...`);

  for (let i = 0; i < scenarios.length; i++) {
    const s = scenarios[i];
    const buyer = users[s.u];
    const orderId = crypto.randomUUID();
    const outboxId = crypto.randomUUID();

    let subtotal = 0;
    const eventItems = [];
    const itemSqlParts = [];

    for (const [sku, qty] of s.items) {
      const prod = prodBySku[sku];
      if (!prod) throw new Error(`Missing seeded SKU ${sku}`);
      const unitPrice = Number(prod.base_price);
      const gstRate = Number(prod.gst_rate);
      subtotal += unitPrice * qty;

      eventItems.push({
        product_id: prod.id,
        sku: prod.sku,
        name: prod.name,
        hsn_code: prod.hsn_code,
        quantity: qty,
        unit_price: unitPrice,
        gst_rate: gstRate,
      });

      itemSqlParts.push(
        `('${orderId}', ${prod.id}, '${prod.sku}', ${qty}, ${unitPrice.toFixed(2)}, ${gstRate.toFixed(2)}, '${s.ts}', '${s.ts}')`
      );
    }

    const addrJson = JSON.stringify({
      full_name: buyer.name,
      phone: '+91 98400 99000',
      address_line1: buyer.line1,
      city: buyer.city,
      state_code: buyer.state,
      pincode: buyer.pin,
    }).replace(/'/g, "''");

    let invoiceNumber = null;

    if (s.status === 'CONFIRMED') {
      const billingBody = JSON.stringify({
        event_id: outboxId,
        event_type: 'order.created',
        occurred_at: s.ts,
        order_id: orderId,
        shipping_state_code: buyer.state,
        subtotal: Number(subtotal.toFixed(2)),
        user: {
          id: buyer.id,
          name: buyer.name,
          email: buyer.email,
          gstin: buyer.gstin,
          state_code: buyer.state,
        },
        items: eventItems,
      });

      const billRes = await apiJson('/api/billing/process', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Idempotency-Key': orderId,
          'X-Signature': signHmac(billingBody),
        },
        body: billingBody,
      });
      invoiceNumber = billRes.invoice_number;

      // Align invoice & ledger timestamps to historical simulation date
      psql(
        'billing_db',
        `UPDATE invoices SET issued_at = '${s.ts}' WHERE order_id = '${orderId}';
         UPDATE ledger_entries SET created_at = '${s.ts}' WHERE invoice_id = '${billRes.invoice_id}';`
      );
    }

    const gstinSql = buyer.gstin ? `'${buyer.gstin}'` : 'NULL';
    const invSql = invoiceNumber ? `'${invoiceNumber}'` : 'NULL';
    const reasonSql = s.reason ? `'${s.reason.replace(/'/g, "''")}'` : 'NULL';
    const fulSql = s.ful || 'ORDER_PLACED';
    const shippedSql = fulSql === 'SHIPMENT_PROCESSING' || fulSql === 'ORDER_RECEIVED' ? `'${s.ts}'` : 'NULL';
    const deliveredSql = fulSql === 'ORDER_RECEIVED' ? `'${s.ts}'` : 'NULL';

    psql(
      'store_db',
      `INSERT INTO orders (id, user_id, status, fulfillment_status, subtotal, shipping_state_code, shipping_address_json, buyer_gstin, payment_method, invoice_number, failure_reason, shipped_at, delivered_at, created_at, updated_at)
       VALUES ('${orderId}', ${buyer.id}, '${s.status}', '${fulSql}', ${subtotal.toFixed(2)}, '${buyer.state}', '${addrJson}'::jsonb, ${gstinSql}, '${s.pm}', ${invSql}, ${reasonSql}, ${shippedSql}, ${deliveredSql}, '${s.ts}', '${s.ts}');
       INSERT INTO order_items (order_id, product_id, sku, quantity, unit_price, gst_rate, created_at, updated_at)
       VALUES ${itemSqlParts.join(', ')};`
    );
  }

  console.log('4. Syncing display_stock back from .NET inventory...');
  const finalInv = await apiJson('/api/billing/inventory', {
    headers: { Authorization: `Bearer ${adminToken}` },
  });
  for (const row of finalInv.data) {
    await apiJson(`/api/store/admin/products/${encodeURIComponent(row.sku)}/stock`, {
      method: 'PATCH',
      headers: {
        'Content-Type': 'application/json',
        Authorization: `Bearer ${adminToken}`,
      },
      body: JSON.stringify({ available_qty: row.available_qty }),
    }).catch(() => null);
  }

  console.log('Done! Generated realistic multi-year, multi-month, 30-day Intra/Inter/Export/Cancelled analytics data.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
