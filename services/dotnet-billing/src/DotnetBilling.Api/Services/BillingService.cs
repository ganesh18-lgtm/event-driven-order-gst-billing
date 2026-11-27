using System.Data;
using System.Text.Json;
using DotnetBilling.Api.Contracts;
using DotnetBilling.Api.Data;
using Microsoft.EntityFrameworkCore;
using Npgsql;

namespace DotnetBilling.Api.Services;

public record BillingOutcome(int StatusCode, string ResponseJson);

public interface IBillingService
{
    Task<BillingOutcome> ProcessOrderAsync(OrderCreatedEvent orderEvent, string idempotencyKey, CancellationToken ct);
}

public sealed class BillingService : IBillingService
{
    private readonly BillingDbContext _db;
    private readonly IGstCalculatorService _gstCalculator;
    private readonly IInvoicePdfService _pdfService;
    private readonly IConfiguration _config;
    private readonly ILogger<BillingService> _logger;

    public BillingService(
        BillingDbContext db,
        IGstCalculatorService gstCalculator,
        IInvoicePdfService pdfService,
        IConfiguration config,
        ILogger<BillingService> logger)
    {
        _db = db;
        _gstCalculator = gstCalculator;
        _pdfService = pdfService;
        _config = config;
        _logger = logger;
    }

    public async Task<BillingOutcome> ProcessOrderAsync(
        OrderCreatedEvent orderEvent,
        string idempotencyKey,
        CancellationToken ct)
    {
        await using var tx = await _db.Database.BeginTransactionAsync(IsolationLevel.ReadCommitted, ct);

        var existingIdem = await _db.IdempotencyKeys
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.Key == idempotencyKey, ct);
        if (existingIdem != null)
        {
            return new BillingOutcome(existingIdem.ResponseStatus, existingIdem.ResponseBody);
        }

        var existingInvoice = await _db.Invoices
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.OrderId == orderEvent.OrderId, ct);
        if (existingInvoice != null)
        {
            var replayPayload = BuildResponse(existingInvoice, []);
            return new BillingOutcome(StatusCodes.Status200OK, JsonSerializer.Serialize(replayPayload));
        }

        var orderedItems = orderEvent.Items
            .GroupBy(i => i.Sku.ToUpperInvariant())
            .Select(g => new OrderLineInput(
                g.First().ProductId,
                g.Key,
                g.First().Name,
                g.First().HsnCode,
                g.Sum(x => x.Quantity),
                g.First().UnitPrice,
                g.First().GstRate
            ))
            .OrderBy(i => i.Sku, StringComparer.Ordinal)
            .ToList();

        var updatedStocks = new List<StockSnapshotDto>();
        foreach (var item in orderedItems)
        {
            var stock = await _db.InventoryStocks
                .FromSqlRaw("SELECT sku, available_qty, reserved_qty, low_stock_threshold, updated_at, xmin FROM inventory_stock WHERE sku = {0} FOR UPDATE", item.Sku)
                .FirstOrDefaultAsync(ct);

            if (stock == null)
            {
                await tx.RollbackAsync(ct);
                var notFoundJson = JsonSerializer.Serialize(new
                {
                    error = "SKU_NOT_FOUND",
                    message = $"Inventory record missing for SKU {item.Sku}.",
                    sku = item.Sku,
                    requested = item.Quantity,
                    available = 0
                });
                return new BillingOutcome(StatusCodes.Status409Conflict, notFoundJson);
            }

            if (stock.AvailableQty < item.Quantity)
            {
                await tx.RollbackAsync(ct);
                var conflictJson = JsonSerializer.Serialize(new
                {
                    error = "INSUFFICIENT_STOCK",
                    message = $"Insufficient stock for SKU {item.Sku} (requested {item.Quantity}, available {stock.AvailableQty}).",
                    sku = item.Sku,
                    requested = item.Quantity,
                    available = stock.AvailableQty
                });
                return new BillingOutcome(StatusCodes.Status409Conflict, conflictJson);
            }

            stock.AvailableQty -= item.Quantity;
            stock.UpdatedAt = DateTime.UtcNow;
            updatedStocks.Add(new StockSnapshotDto(stock.Sku, stock.AvailableQty));
        }

        var seller = new SellerSettings(
            _config["Seller:Name"] ?? "BharatCore Tech Supplies Pvt Ltd",
            _config["Seller:Gstin"] ?? "33AABCG1234F1Z5",
            _config["Seller:StateCode"] ?? "33",
            _config["Seller:Address"] ?? "42 Anna Salai, Chennai, Tamil Nadu 600002"
        );

        var buyerStateCode = string.IsNullOrWhiteSpace(orderEvent.ShippingStateCode)
            ? orderEvent.User.StateCode
            : orderEvent.ShippingStateCode;

        var gstResult = _gstCalculator.Calculate(
            seller.StateCode,
            buyerStateCode,
            orderedItems.Select(i => new GstLineItemInput(i.Sku, i.Name, i.HsnCode, i.Quantity, i.UnitPrice, i.GstRate))
        );

        var hsnSummary = gstResult.Lines
            .GroupBy(l => l.HsnCode)
            .Select(g => new HsnSummaryLine(
                g.Key,
                g.Sum(x => x.Quantity),
                g.Sum(x => x.TaxableValue),
                g.Sum(x => x.Cgst),
                g.Sum(x => x.Sgst),
                g.Sum(x => x.Igst),
                g.Sum(x => x.LineTotal)
            ))
            .ToList();

        var seqNumber = await GetNextInvoiceSequenceAsync(ct);
        var invoiceNumber = FormatFinancialYearInvoiceNumber(seqNumber, DateTime.UtcNow);
        var invoiceId = Guid.NewGuid();
        var issuedAt = DateTime.UtcNow;

        var invoice = new Invoice
        {
            Id = invoiceId,
            InvoiceNumber = invoiceNumber,
            OrderId = orderEvent.OrderId,
            UserId = orderEvent.User.Id,
            SellerStateCode = seller.StateCode,
            BuyerStateCode = buyerStateCode,
            BuyerName = orderEvent.User.Name,
            BuyerGstin = string.IsNullOrWhiteSpace(orderEvent.User.Gstin) ? null : orderEvent.User.Gstin.Trim().ToUpperInvariant(),
            IsB2b = !string.IsNullOrWhiteSpace(orderEvent.User.Gstin),
            TaxableAmount = gstResult.TaxableAmount,
            Cgst = gstResult.Cgst,
            Sgst = gstResult.Sgst,
            Igst = gstResult.Igst,
            GrandTotal = gstResult.GrandTotal,
            ItemsJson = JsonSerializer.Serialize(gstResult.Lines),
            HsnSummaryJson = JsonSerializer.Serialize(hsnSummary),
            IssuedAt = issuedAt
        };

        var storagePath = _config["Storage:InvoicesPath"] ?? "/app/storage/invoices";
        invoice.PdfPath = _pdfService.GenerateTaxInvoicePdf(invoice, gstResult, seller, storagePath);

        _db.Invoices.Add(invoice);

        _db.LedgerEntries.Add(new LedgerEntry
        {
            InvoiceId = invoice.Id,
            EntryType = "DEBIT",
            Amount = invoice.GrandTotal,
            Description = $"Accounts Receivable for {invoice.InvoiceNumber} (Order {invoice.OrderId})",
            CreatedAt = issuedAt
        });
        _db.LedgerEntries.Add(new LedgerEntry
        {
            InvoiceId = invoice.Id,
            EntryType = "CREDIT",
            Amount = invoice.TaxableAmount,
            Description = $"Sales Revenue for {invoice.InvoiceNumber}",
            CreatedAt = issuedAt
        });

        var totalTax = invoice.Cgst + invoice.Sgst + invoice.Igst;
        if (totalTax > 0m)
        {
            _db.LedgerEntries.Add(new LedgerEntry
            {
                InvoiceId = invoice.Id,
                EntryType = "CREDIT",
                Amount = totalTax,
                Description = $"GST Output Tax Payable (CGST {invoice.Cgst}, SGST {invoice.Sgst}, IGST {invoice.Igst})",
                CreatedAt = issuedAt
            });
        }

        var responseDto = BuildResponse(invoice, updatedStocks);
        var responseJson = JsonSerializer.Serialize(responseDto);

        _db.IdempotencyKeys.Add(new IdempotencyKeyRecord
        {
            Key = idempotencyKey,
            ResponseStatus = StatusCodes.Status200OK,
            ResponseBody = responseJson,
            CreatedAt = issuedAt
        });

        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        _logger.LogInformation(
            "Billed order {OrderId} -> {InvoiceNumber} (GrandTotal={GrandTotal})",
            invoice.OrderId, invoice.InvoiceNumber, invoice.GrandTotal);

        return new BillingOutcome(StatusCodes.Status200OK, responseJson);
    }

    private async Task<long> GetNextInvoiceSequenceAsync(CancellationToken ct)
    {
        var conn = (NpgsqlConnection)_db.Database.GetDbConnection();
        if (conn.State != ConnectionState.Open)
        {
            await conn.OpenAsync(ct);
        }

        await using var cmd = conn.CreateCommand();
        cmd.CommandText = "SELECT nextval('invoice_seq');";
        var result = await cmd.ExecuteScalarAsync(ct);
        return Convert.ToInt64(result);
    }

    public static string FormatFinancialYearInvoiceNumber(long sequence, DateTime utcNow)
    {
        var istNow = utcNow.AddHours(5.5);
        int startYear = istNow.Month >= 4 ? istNow.Year : istNow.Year - 1;
        int endYearShort = (startYear + 1) % 100;
        return $"INV/{startYear}-{endYearShort:D2}/{sequence:D4}";
    }

    private static BillingProcessResponse BuildResponse(Invoice invoice, List<StockSnapshotDto> updatedStocks)
    {
        var taxType = invoice.BuyerStateCode == GstCalculatorService.ExportStateCode
            ? "EXPORT_ZERO_RATED"
            : invoice.Igst > 0 ? "INTER_STATE" : "INTRA_STATE";

        return new BillingProcessResponse(
            invoice.Id,
            invoice.InvoiceNumber,
            invoice.OrderId,
            invoice.SellerStateCode,
            invoice.BuyerStateCode,
            taxType,
            invoice.TaxableAmount,
            invoice.Cgst,
            invoice.Sgst,
            invoice.Igst,
            invoice.GrandTotal,
            $"/api/billing/invoices/{invoice.OrderId}/pdf",
            invoice.IssuedAt,
            updatedStocks
        );
    }
}
