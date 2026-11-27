# n8n Queue Mode Workflows

This directory contains version-controlled n8n workflows and Mailpit SMTP credentials:

- `order-processing.json`: Main webhook-driven order orchestration workflow:
  1. Receives `POST /webhook/order-created` from PHP outbox worker.
  2. Verifies `X-Signature` HMAC-SHA256 in a Code node.
  3. Calls `.NET` `POST /api/billing/process` with `Idempotency-Key` and `Retry On Fail` (3 attempts, 2000ms).
  4. Routes `200 OK` -> PHP `CONFIRMED` callback + Mailpit customer GST invoice email.
  5. Routes `409 Conflict` -> PHP `FAILED` callback + Mailpit insufficient-stock notification.
- `ops-error-handler.json`: Global Error Workflow linked to `order-processing`:
  1. Fires if `.NET` is unreachable after all retries or throws 5xx.
  2. Marks the order `MANUAL_REVIEW` in PHP via signed `PATCH /api/store/internal/orders/{id}/status`.
  3. Dispatches an Ops Alert email to `ops-alerts@gstengine.in` in Mailpit.

## Importing into Running Stack

After `docker compose up -d`:

```bash
bash infra/n8n/import-workflows.sh
```

Or on PowerShell:
```powershell
docker exec gst-n8n-main n8n import:credentials --input=/opt/n8n-workflows/credentials.json
docker exec gst-n8n-main n8n import:workflow --input=/opt/n8n-workflows/ops-error-handler.json
docker exec gst-n8n-main n8n import:workflow --input=/opt/n8n-workflows/order-processing.json
docker exec gst-n8n-main n8n update:workflow --id=ops-error-handler-001 --active=true
docker exec gst-n8n-main n8n update:workflow --id=order-processing-001 --active=true
```
