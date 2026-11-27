# Locked API & Event Contracts

## 1. `order.created` Outbox Event (PHP -> n8n -> .NET)

Signed via `X-Signature: <hex(HMAC-SHA256(raw_json_body, WEBHOOK_SECRET))>`.

```json
{
  "event_id": "550e8400-e29b-41d4-a716-446655440000",
  "event_type": "order.created",
  "occurred_at": "2026-11-26T07:30:00Z",
  "order_id": "7f3c9b12-4e1a-4b8d-9c21-8d4e5f6a7b8c",
  "shipping_state_code": "33",
  "subtotal": 12999.00,
  "user": {
    "id": 2,
    "name": "Priya Sundaram",
    "email": "priya@example.com",
    "gstin": "33AAACP1234A1Z2",
    "state_code": "33"
  },
  "items": [
    {
      "product_id": 1,
      "sku": "SKU-LAPTOP-001",
      "name": "ThinkPad Pro Dock",
      "hsn_code": "8471",
      "quantity": 1,
      "unit_price": 12999.00,
      "gst_rate": 18.00
    }
  ]
}
```

## 2. `POST /api/billing/process` (.NET Response)

- **200 OK**:
```json
{
  "invoice_id": "a1b2c3d4-e5f6-7890-abcd-ef1234567890",
  "invoice_number": "INV/2026-27/0001",
  "order_id": "7f3c9b12-4e1a-4b8d-9c21-8d4e5f6a7b8c",
  "seller_state_code": "33",
  "buyer_state_code": "33",
  "tax_type": "INTRA_STATE",
  "taxable_amount": 12999.00,
  "cgst": 1169.91,
  "sgst": 1169.91,
  "igst": 0.00,
  "grand_total": 15338.82,
  "pdf_url": "/api/billing/invoices/7f3c9b12-4e1a-4b8d-9c21-8d4e5f6a7b8c/pdf",
  "issued_at": "2026-11-26T07:30:02Z"
}
```

- **409 Conflict**:
```json
{
  "error": "INSUFFICIENT_STOCK",
  "message": "Insufficient stock for SKU SKU-LAPTOP-001 (requested 1, available 0).",
  "sku": "SKU-LAPTOP-001",
  "requested": 1,
  "available": 0
}
```

## 3. `PATCH /api/store/internal/orders/{id}/status` (n8n -> PHP)

Signed via `X-Signature`.

```json
{
  "status": "CONFIRMED",
  "invoice_number": "INV/2026-27/0001",
  "failure_reason": null
}
```
