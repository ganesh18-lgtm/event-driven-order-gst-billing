using System.Text.Json.Serialization;

namespace DotnetBilling.Api.Contracts;

public record OrderCreatedEvent(
    [property: JsonPropertyName("event_id")] string EventId,
    [property: JsonPropertyName("event_type")] string EventType,
    [property: JsonPropertyName("order_id")] Guid OrderId,
    [property: JsonPropertyName("shipping_state_code")] string ShippingStateCode,
    [property: JsonPropertyName("user")] BuyerInfo User,
    [property: JsonPropertyName("items")] List<OrderLineInput> Items
);

public record BuyerInfo(
    [property: JsonPropertyName("id")] long Id,
    [property: JsonPropertyName("name")] string Name,
    [property: JsonPropertyName("email")] string Email,
    [property: JsonPropertyName("gstin")] string? Gstin,
    [property: JsonPropertyName("state_code")] string StateCode
);

public record OrderLineInput(
    [property: JsonPropertyName("product_id")] long ProductId,
    [property: JsonPropertyName("sku")] string Sku,
    [property: JsonPropertyName("name")] string Name,
    [property: JsonPropertyName("hsn_code")] string HsnCode,
    [property: JsonPropertyName("quantity")] int Quantity,
    [property: JsonPropertyName("unit_price")] decimal UnitPrice,
    [property: JsonPropertyName("gst_rate")] decimal GstRate
);

public record StockSnapshotDto(
    [property: JsonPropertyName("sku")] string Sku,
    [property: JsonPropertyName("available_qty")] int AvailableQty
);

public record HsnSummaryLine(
    [property: JsonPropertyName("hsn_code")] string HsnCode,
    [property: JsonPropertyName("total_qty")] int TotalQty,
    [property: JsonPropertyName("taxable_amount")] decimal TaxableAmount,
    [property: JsonPropertyName("cgst")] decimal Cgst,
    [property: JsonPropertyName("sgst")] decimal Sgst,
    [property: JsonPropertyName("igst")] decimal Igst,
    [property: JsonPropertyName("grand_total")] decimal GrandTotal
);

public record BillingProcessResponse(
    [property: JsonPropertyName("invoice_id")] Guid InvoiceId,
    [property: JsonPropertyName("invoice_number")] string InvoiceNumber,
    [property: JsonPropertyName("order_id")] Guid OrderId,
    [property: JsonPropertyName("seller_state_code")] string SellerStateCode,
    [property: JsonPropertyName("buyer_state_code")] string BuyerStateCode,
    [property: JsonPropertyName("tax_type")] string TaxType,
    [property: JsonPropertyName("taxable_amount")] decimal TaxableAmount,
    [property: JsonPropertyName("cgst")] decimal Cgst,
    [property: JsonPropertyName("sgst")] decimal Sgst,
    [property: JsonPropertyName("igst")] decimal Igst,
    [property: JsonPropertyName("grand_total")] decimal GrandTotal,
    [property: JsonPropertyName("pdf_url")] string PdfUrl,
    [property: JsonPropertyName("issued_at")] DateTime IssuedAt,
    [property: JsonPropertyName("updated_stocks")] List<StockSnapshotDto> UpdatedStocks
);

public record RestockRequest(
    [property: JsonPropertyName("sku")] string Sku,
    [property: JsonPropertyName("quantity")] int Quantity
);

public record InitializeInventoryRequest(
    [property: JsonPropertyName("sku")] string Sku,
    [property: JsonPropertyName("initial_qty")] int InitialQty,
    [property: JsonPropertyName("low_stock_threshold")] int LowStockThreshold = 5
);
