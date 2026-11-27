# BharatCore — Event-Driven E-Commerce & GST Billing Engine

[![Stack](https://img.shields.io/badge/Architecture-Event--Driven%20Microservices-4f46e5)]()
[![Backend](https://img.shields.io/badge/PHP%208.3-Laravel%2011-777bb4)]()
[![Billing](https://img.shields.io/badge/.NET%208-ASP.NET%20Core%20%2B%20QuestPDF-512bd4)]()
[![Orchestration](https://img.shields.io/badge/n8n-Queue%20Mode-ea4b71)]()
[![Frontend](https://img.shields.io/badge/Frontend-React%20%2B%20TypeScript%20%2B%20Tailwind-06b6d4)]()
[![Security](https://img.shields.io/badge/Security-OWASP%20Hardened-10b981)]()

An enterprise, polyglot **event-driven order management and Indian GST tax-billing platform** built across **PHP 8.3 (Laravel 11)**, **.NET 8 (ASP.NET Core Web API + EF Core + QuestPDF)**, **n8n (Self-Hosted Queue Mode)**, and **React + TypeScript**, backed by isolated **PostgreSQL 16** databases, **Redis**, **Nginx**, and **Mailpit**.

Designed to eliminate checkout latency, prevent inventory overselling under flash-sale concurrency, compute compliant **CGST / SGST / IGST / Zero-Rated Export** tax invoices, and enforce defense-in-depth security across every service boundary.

---

## Live Application Showcase

### Storefront & Dark Theme Catalogue

| Storefront Landing (Light Theme) | Featured Enterprise Hardware |
| :---: | :---: |
| ![Storefront Home Light](docs/screenshots/01-storefront-home-light.png) | ![Storefront Featured Products](docs/screenshots/02-storefront-products.png) |

| Filtered Catalogue (Dark Theme) | Commercial 4-Step Order Tracking & PDF Invoice |
| :---: | :---: |
| ![Catalogue Dark Mode](docs/screenshots/03-shop-catalogue-dark.png) | ![Order Tracking Timeline](docs/screenshots/04-order-tracking-timeline.png) |

### Operations Command Center & GST Compliance Reporting

| Revenue & GST Analytics (Day / Month / Year) | GSTR-1 Style B2B/B2C & HSN Ledger |
| :---: | :---: |
| ![Admin Revenue Dashboard](docs/screenshots/05-admin-analytics-dashboard.png) | ![Admin GST Reports](docs/screenshots/06-admin-gst-reports.png) |

---

## System Architecture

```text
                        ┌────────────────────────────────────┐
                        │     Nginx Gateway (:8080 / :80)    │
                        │  - Strict CSP & Security Headers   │
                        │  - Blocks External /internal/*     │
                        │  - /           -> frontend         │
                        │  - /api/store/ -> php-storefront   │
                        │  - /api/billing/-> dotnet-billing  │
                        └────────┬──────────────────┬────────┘
                                 │                  │
                 ┌───────────────▼──┐          ┌────▼──────────────────┐
                 │  php-storefront  │          │    dotnet-billing     │
                 │   (Laravel 11)   │          │   (ASP.NET Core 8)    │
                 │  - JWT + Redis   │          │  - Row Stock Lock     │
                 │    Revocation    │          │    (FOR UPDATE)       │
                 │  - Catalogue &   │          │  - GST Tax Engine     │
                 │    Outbox Queue  │          │  - Ledger + QuestPDF  │
                 └────────┬─────────┘          └────▲──────────────────┘
                          │                         │
                   (Redis Queue +            (HMAC-SHA256 +
                    Outbox Sweeper)           X-Timestamp +
                          │                   Idempotency-Key)
                 ┌────────▼─────────────────────────┴────────┐
                 │     n8n-main + n8n-worker (Queue Mode)    │
                 │  - order-processing                       │
                 │  - inventory-sync                         │
                 │  - ops-error-handler (MANUAL_REVIEW DLQ)  │
                 └────────────────────┬──────────────────────┘
                                      │
                              ┌───────▼───────┐
                              │ Mailpit SMTP  │
                              │   (127.0.0.1) │
                              └───────────────┘
```

### Database-per-Service Isolation (`PostgreSQL 16`)
- **`store_db`** *(PHP Storefront)*: `users`, `categories`, `products`, `product_images`, `user_addresses`, `orders`, `order_items`, `webhook_outbox`.
- **`billing_db`** *(.NET Billing)*: `inventory_stock`, `invoices`, `ledger_entries`, `idempotency_keys`, `invoice_seq`.
- **`n8n_db`** *(n8n Queue Mode)*: workflow definitions, execution state, and queue metadata.

---

## Key Features & Engineering Patterns

1. **Transactional Outbox Pattern (`php-storefront`)**
   - `POST /api/store/orders` persists `orders`, `order_items`, and `webhook_outbox` atomically inside a single PostgreSQL transaction (`202 Accepted`), eliminating dual-write drift before `DispatchOutboxWebhookJob` and `outbox:sweep` deliver signed events to n8n.
2. **Pessimistic Row Locking & Idempotency (`dotnet-billing`)**
   - `POST /api/billing/process` locks inventory rows via `SELECT ... FOR UPDATE` in deterministic SKU sort order to prevent deadlocks and overselling.
   - Generates sequential financial-year invoice numbers (`INV/YYYY-YY/XXXX`), writes double-entry `ledger_entries`, renders A4 PDF tax invoices via **QuestPDF**, and caches responses in `idempotency_keys`.
3. **Indian GST Compliance Engine (`GstCalculatorService`)**
   - Uses exact `decimal` arithmetic with `MidpointRounding.AwayFromZero`:
     - **Intra-State Supply (`Seller State == Buyer State`, e.g., `33` -> `33`)**: Splits tax 50/50 into **CGST + SGST**.
     - **Inter-State Supply (`Seller State != Buyer State`)**: Applies 100% tax to **IGST**.
     - **International Export (`State Code == 96`)**: Zero-rated under LUT (`0%` CGST/SGST/IGST) with HSN tracking.
   - GSTR-1 style reporting aggregates **B2B (GSTIN)** vs **B2C**, **HSN-wise summaries**, multi-granularity revenue charts (**By Date / By Month / By Year**), and CSV export.
4. **Commercial Storefront & Admin Operations Portal (`React + TypeScript`)**
   - Multi-category catalogue filtering (price, brand, GST tax slab, stock availability, search), shopping cart, saved addresses, GSTIN validation, 4-step fulfillment tracker, and Light/Dark theme persistence.
   - Role-based Admin & Finance portal (`ADMIN`, `FINANCE`) with revenue KPIs, product CRUD + multipart image upload, live inventory restocking, order retry recovery (`FAILED` / `MANUAL_REVIEW`), and tax exports.

---

## Security & Privacy Architecture

Hardened across application, gateway, and container layers:

- **Zero-Trust Inter-Service HMAC & Anti-Replay:** All internal webhooks sign `"{unix_timestamp}.{raw_body}"` with `HMAC-SHA256`, verify via constant-time comparison (`hash_equals` / `CryptographicOperations.FixedTimeEquals`), and enforce a strict `±300s` `X-Timestamp` freshness window.
- **API Gateway Route Isolation:** Nginx explicitly returns `403 Forbidden` to external requests targeting internal webhook/billing endpoints (`/api/store/internal/*`, `/api/billing/process`, `/api/billing/inventory/initialize`).
- **JWT Lifecycle & Revocation:** Short-lived bearer tokens (`Authorization: Bearer` header only — query-string `?token=` auth disabled), strict `iss`/`aud` validation, refresh-token rotation, and immediate Redis `jti` blocklist revocation on `POST /api/store/auth/logout`.
- **XSS, Upload & Header Hardening:** Strict Content-Security-Policy (`script-src 'self'` without `'unsafe-inline'`), `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, raster-only product image uploads (`jpg/jpeg/png/webp`), sandboxed `/storage/` CSP, and URL scheme checks on category assets.
- **Injection & Export Safety:** Parameterized ORM/SQL updates everywhere, rate limiting (`throttle:auth`, `throttle:refresh`, `throttle:orders`), canonical invoice PDF path containment, and **CSV formula neutralization** (`=`, `+`, `-`, `@`, `\t`, `\r` prefix escaping) on GSTR-1 exports.
- **Network & Secret Hygiene:** Debug modes disabled (`APP_DEBUG=false`, `ASPNETCORE_ENVIRONMENT=Production`), internal services (`postgres`, `redis`, `n8n`, `mailpit`) bound strictly to `127.0.0.1`, and `.env` excluded via `.gitignore`.

---

## Repository Layout

```text
.
├── docker-compose.yml              # Multi-container orchestration (localhost-bound internal ports)
├── .env.example                    # Environment configuration template (no secrets committed)
├── .gitignore                      # Excludes .env, keys, vendor, node_modules, build artifacts, uploads
├── docs/screenshots/               # Live UI & Admin dashboard captures for documentation
├── frontend/                       # React + Vite + TypeScript + Tailwind CSS + Recharts
├── services/
│   ├── php-storefront/             # Laravel 11 API + Transactional Outbox + Redis Queue Worker
│   └── dotnet-billing/             # ASP.NET Core 8 Web API + EF Core + QuestPDF + xUnit Tests
├── infra/
│   ├── nginx/default.conf          # Hardened Nginx reverse proxy & strict CSP gateway
│   ├── postgres/init.sql           # Isolates store_db, billing_db, and n8n_db
│   ├── n8n/                        # Workflow definitions, Mailpit credential & import script
│   └── contracts/                  # API contract specifications & Postman collection
└── tests/
    ├── k6/concurrency-test.js      # 50-VU overselling prevention load test
    ├── chaos/                      # Outage -> MANUAL_REVIEW -> Recovery scripts
    └── seed-analytics/             # Historical multi-year GST order generator
```

---

## Quick Start (Local Docker Setup)

### 1. Configure Environment Secrets
Create your local `.env` file from the template and replace every `CHANGE_ME_*` placeholder with strong, unique random values:

```bash
cp .env.example .env
```

Required variables in `.env`:
- `POSTGRES_PASSWORD`
- `WEBHOOK_SECRET` *(e.g. 64-char hex string)*
- `JWT_SECRET` *(minimum 32 characters)*
- `N8N_ENCRYPTION_KEY` *(32 characters)*
- `SEED_ADMIN_PASSWORD`, `SEED_FINANCE_PASSWORD`, `SEED_CUSTOMER_PASSWORD` *(for initial local database seeding)*

### 2. Build & Boot the Stack
```bash
docker compose up -d --build
```

### 3. Import & Publish n8n Workflows (First Boot)
```bash
bash infra/n8n/import-workflows.sh
```
Or on Windows PowerShell:
```powershell
docker exec gst-n8n-main n8n import:credentials --input=/opt/n8n-workflows/credentials.json
docker exec gst-n8n-main n8n import:workflow --input=/opt/n8n-workflows/ops-error-handler.json
docker exec gst-n8n-main n8n import:workflow --input=/opt/n8n-workflows/order-processing.json
docker exec gst-n8n-main n8n import:workflow --input=/opt/n8n-workflows/inventory-sync.json
docker exec gst-n8n-main n8n publish:workflow --id=ops-error-handler-001
docker exec gst-n8n-main n8n publish:workflow --id=order-processing-001
docker exec gst-n8n-main n8n publish:workflow --id=inventory-sync-001
```

### 4. Local Access URLs
| Service | Local URL | Binding |
| :--- | :--- | :--- |
| **Storefront & Admin Portal** | `http://localhost:8080` | Gateway (`:8080`) |
| **Gateway Healthcheck** | `http://localhost:8080/healthz` | Gateway (`:8080`) |
| **n8n Workflow UI** | `http://localhost:5678` | `127.0.0.1` only |
| **Mailpit Email UI** | `http://localhost:8025` | `127.0.0.1` only |

---

## Testing & Verification

```bash
# .NET GST calculation & security middleware tests (xUnit)
dotnet test services/dotnet-billing/DotnetBilling.sln

# PHP storefront security & validation unit tests (PHPUnit)
docker exec gst-php-storefront vendor/bin/phpunit

# Frontend TypeScript & Vite production build
cd frontend && npm install && npm run build

# 50-VU overselling prevention load test (pass seeded password via env)
k6 run -e CUSTOMER_PASSWORD=<your-seeded-password> tests/k6/concurrency-test.js
```
