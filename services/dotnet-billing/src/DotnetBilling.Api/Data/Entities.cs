using System.ComponentModel.DataAnnotations;
using System.ComponentModel.DataAnnotations.Schema;

namespace DotnetBilling.Api.Data;

[Table("inventory_stock")]
public class InventoryStock
{
    [Key]
    [Column("sku")]
    [MaxLength(64)]
    public string Sku { get; set; } = string.Empty;

    [Column("available_qty")]
    public int AvailableQty { get; set; }

    [Column("reserved_qty")]
    public int ReservedQty { get; set; }

    [Column("low_stock_threshold")]
    public int LowStockThreshold { get; set; } = 5;

    [Column("updated_at")]
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;

    [Timestamp]
    [Column("xmin", TypeName = "xid")]
    public uint RowVersion { get; set; }
}

[Table("invoices")]
public class Invoice
{
    [Key]
    [Column("id")]
    public Guid Id { get; set; }

    [Column("invoice_number")]
    [MaxLength(40)]
    public string InvoiceNumber { get; set; } = string.Empty;

    [Column("order_id")]
    public Guid OrderId { get; set; }

    [Column("user_id")]
    public long UserId { get; set; }

    [Column("seller_state_code")]
    [MaxLength(2)]
    public string SellerStateCode { get; set; } = string.Empty;

    [Column("buyer_state_code")]
    [MaxLength(2)]
    public string BuyerStateCode { get; set; } = string.Empty;

    [Column("buyer_name")]
    [MaxLength(120)]
    public string BuyerName { get; set; } = string.Empty;

    [Column("buyer_gstin")]
    [MaxLength(15)]
    public string? BuyerGstin { get; set; }

    [Column("is_b2b")]
    public bool IsB2b { get; set; }

    [Column("taxable_amount", TypeName = "numeric(14,2)")]
    public decimal TaxableAmount { get; set; }

    [Column("cgst", TypeName = "numeric(14,2)")]
    public decimal Cgst { get; set; }

    [Column("sgst", TypeName = "numeric(14,2)")]
    public decimal Sgst { get; set; }

    [Column("igst", TypeName = "numeric(14,2)")]
    public decimal Igst { get; set; }

    [Column("grand_total", TypeName = "numeric(14,2)")]
    public decimal GrandTotal { get; set; }

    [Column("pdf_path")]
    [MaxLength(500)]
    public string PdfPath { get; set; } = string.Empty;

    [Column("items_json", TypeName = "jsonb")]
    public string ItemsJson { get; set; } = "[]";

    [Column("hsn_summary_json", TypeName = "jsonb")]
    public string HsnSummaryJson { get; set; } = "[]";

    [Column("issued_at")]
    public DateTime IssuedAt { get; set; }
}

[Table("ledger_entries")]
public class LedgerEntry
{
    [Key]
    [Column("id")]
    public long Id { get; set; }

    [Column("invoice_id")]
    public Guid InvoiceId { get; set; }

    [Column("entry_type")]
    [MaxLength(10)]
    public string EntryType { get; set; } = string.Empty;

    [Column("amount", TypeName = "numeric(14,2)")]
    public decimal Amount { get; set; }

    [Column("description")]
    [MaxLength(300)]
    public string Description { get; set; } = string.Empty;

    [Column("created_at")]
    public DateTime CreatedAt { get; set; }
}

[Table("idempotency_keys")]
public class IdempotencyKeyRecord
{
    [Key]
    [Column("key")]
    [MaxLength(128)]
    public string Key { get; set; } = string.Empty;

    [Column("response_status")]
    public int ResponseStatus { get; set; }

    [Column("response_body", TypeName = "jsonb")]
    public string ResponseBody { get; set; } = "{}";

    [Column("created_at")]
    public DateTime CreatedAt { get; set; }
}
