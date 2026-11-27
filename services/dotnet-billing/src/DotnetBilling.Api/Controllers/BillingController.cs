using System.Globalization;
using System.Security.Claims;
using System.Text;
using System.Text.Json;
using System.Text.RegularExpressions;
using DotnetBilling.Api.Contracts;
using DotnetBilling.Api.Data;
using DotnetBilling.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace DotnetBilling.Api.Controllers;

[ApiController]
[Route("api/billing")]
public sealed class BillingController : ControllerBase
{
    private readonly BillingDbContext _db;
    private readonly IBillingService _billingService;
    private readonly string _invoicesRoot;

    public BillingController(BillingDbContext db, IBillingService billingService, IConfiguration config)
    {
        _db = db;
        _billingService = billingService;
        var root = Path.GetFullPath(config["Storage:InvoicesPath"] ?? "/app/storage/invoices");
        _invoicesRoot = root.EndsWith(Path.DirectorySeparatorChar)
            ? root
            : root + Path.DirectorySeparatorChar;
    }

    [HttpGet("health")]
    [AllowAnonymous]
    public IActionResult Health() => Ok(new { status = "ok", service = "dotnet-billing" });

    [HttpPost("process")]
    [AllowAnonymous] // Protected by HmacAuthMiddleware + IdempotencyMiddleware
    public async Task<IActionResult> Process([FromBody] OrderCreatedEvent orderEvent, CancellationToken ct)
    {
        if (orderEvent.OrderId == Guid.Empty || orderEvent.Items == null || orderEvent.Items.Count == 0)
        {
            return BadRequest(new { error = "Invalid order payload: order_id and items are required." });
        }

        var idempotencyKey = HttpContext.Items["IdempotencyKey"]?.ToString() ?? orderEvent.OrderId.ToString();
        var outcome = await _billingService.ProcessOrderAsync(orderEvent, idempotencyKey, ct);

        return new ContentResult
        {
            StatusCode = outcome.StatusCode,
            ContentType = "application/json",
            Content = outcome.ResponseJson
        };
    }

    [HttpPost("inventory/initialize")]
    [AllowAnonymous] // Protected by HmacAuthMiddleware
    public async Task<IActionResult> InitializeInventory([FromBody] InitializeInventoryRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Sku) || request.InitialQty < 0 || request.InitialQty > 1_000_000)
        {
            return BadRequest(new { error = "Valid SKU and initial_qty between 0 and 1,000,000 are required." });
        }

        var sku = request.Sku.Trim().ToUpperInvariant();
        await using var tx = await _db.Database.BeginTransactionAsync(ct);

        var existing = await _db.InventoryStocks
            .FromSqlRaw("SELECT sku, available_qty, reserved_qty, low_stock_threshold, updated_at, xmin FROM inventory_stock WHERE sku = {0} FOR UPDATE", sku)
            .FirstOrDefaultAsync(ct);

        if (existing == null)
        {
            existing = new InventoryStock
            {
                Sku = sku,
                AvailableQty = request.InitialQty,
                ReservedQty = 0,
                LowStockThreshold = Math.Max(0, request.LowStockThreshold),
                UpdatedAt = DateTime.UtcNow
            };
            _db.InventoryStocks.Add(existing);
            await _db.SaveChangesAsync(ct);
        }

        await tx.CommitAsync(ct);

        return Ok(new
        {
            sku = existing.Sku,
            available_qty = existing.AvailableQty,
            reserved_qty = existing.ReservedQty,
            low_stock_threshold = existing.LowStockThreshold,
            updated_at = existing.UpdatedAt
        });
    }

    [HttpGet("invoices/{orderId:guid}/pdf")]
    [Authorize]
    public async Task<IActionResult> DownloadInvoicePdf(Guid orderId, CancellationToken ct)
    {
        var invoice = await _db.Invoices
            .AsNoTracking()
            .FirstOrDefaultAsync(x => x.OrderId == orderId, ct);

        if (invoice == null)
        {
            return NotFound(new { error = "Invoice not found for order." });
        }

        var role = User.FindFirstValue("role") ?? string.Empty;
        var sub = User.FindFirstValue("sub") ?? string.Empty;
        if (!string.Equals(role, "ADMIN", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(role, "FINANCE", StringComparison.OrdinalIgnoreCase) &&
            !string.Equals(sub, invoice.UserId.ToString(), StringComparison.Ordinal))
        {
            return Forbid();
        }

        var fullPath = Path.GetFullPath(invoice.PdfPath);
        if (!fullPath.StartsWith(_invoicesRoot, StringComparison.Ordinal))
        {
            return Forbid();
        }

        if (!System.IO.File.Exists(fullPath))
        {
            return NotFound(new { error = "Invoice PDF file missing on disk." });
        }

        var safeName = Regex.Replace(invoice.InvoiceNumber.Replace('/', '_'), @"[^A-Za-z0-9_.-]", "_") + ".pdf";
        return PhysicalFile(fullPath, "application/pdf", safeName);
    }

    [HttpGet("inventory")]
    [Authorize(Roles = "ADMIN,FINANCE")]
    public async Task<IActionResult> GetInventory(CancellationToken ct)
    {
        var items = await _db.InventoryStocks
            .AsNoTracking()
            .OrderBy(x => x.Sku)
            .Select(x => new
            {
                sku = x.Sku,
                available_qty = x.AvailableQty,
                reserved_qty = x.ReservedQty,
                low_stock_threshold = x.LowStockThreshold,
                is_low_stock = x.AvailableQty <= x.LowStockThreshold,
                updated_at = x.UpdatedAt
            })
            .ToListAsync(ct);

        return Ok(new { data = items });
    }

    [HttpPost("inventory/restock")]
    [Authorize(Roles = "ADMIN")]
    public async Task<IActionResult> Restock([FromBody] RestockRequest request, CancellationToken ct)
    {
        if (string.IsNullOrWhiteSpace(request.Sku) || request.Quantity <= 0 || request.Quantity > 1_000_000)
        {
            return BadRequest(new { error = "Valid SKU and quantity between 1 and 1,000,000 are required." });
        }

        var sku = request.Sku.Trim().ToUpperInvariant();

        await using var tx = await _db.Database.BeginTransactionAsync(ct);
        var stock = await _db.InventoryStocks
            .FromSqlRaw("SELECT sku, available_qty, reserved_qty, low_stock_threshold, updated_at, xmin FROM inventory_stock WHERE sku = {0} FOR UPDATE", sku)
            .FirstOrDefaultAsync(ct);

        if (stock == null)
        {
            stock = new InventoryStock
            {
                Sku = sku,
                AvailableQty = request.Quantity,
                ReservedQty = 0,
                LowStockThreshold = 5,
                UpdatedAt = DateTime.UtcNow
            };
            _db.InventoryStocks.Add(stock);
        }
        else
        {
            stock.AvailableQty += request.Quantity;
            stock.UpdatedAt = DateTime.UtcNow;
        }

        await _db.SaveChangesAsync(ct);
        await tx.CommitAsync(ct);

        return Ok(new
        {
            sku = stock.Sku,
            available_qty = stock.AvailableQty,
            reserved_qty = stock.ReservedQty,
            low_stock_threshold = stock.LowStockThreshold,
            updated_at = stock.UpdatedAt
        });
    }

    [HttpGet("reports/gst-summary")]
    [Authorize(Roles = "ADMIN,FINANCE")]
    public async Task<IActionResult> GetGstSummary(CancellationToken ct)
    {
        var invoices = await _db.Invoices
            .AsNoTracking()
            .OrderByDescending(i => i.IssuedAt)
            .ToListAsync(ct);

        var monthly = invoices
            .GroupBy(i => new { i.IssuedAt.Year, i.IssuedAt.Month })
            .OrderByDescending(g => g.Key.Year)
            .ThenByDescending(g => g.Key.Month)
            .Select(g => new
            {
                month = $"{g.Key.Year:D4}-{g.Key.Month:D2}",
                invoice_count = g.Count(),
                taxable_amount = g.Sum(x => x.TaxableAmount),
                cgst = g.Sum(x => x.Cgst),
                sgst = g.Sum(x => x.Sgst),
                igst = g.Sum(x => x.Igst),
                grand_total = g.Sum(x => x.GrandTotal)
            })
            .ToList();

        var totals = new
        {
            invoice_count = invoices.Count,
            taxable_amount = invoices.Sum(x => x.TaxableAmount),
            cgst = invoices.Sum(x => x.Cgst),
            sgst = invoices.Sum(x => x.Sgst),
            igst = invoices.Sum(x => x.Igst),
            grand_total = invoices.Sum(x => x.GrandTotal)
        };

        return Ok(new { data = new { totals, monthly } });
    }

    [HttpGet("reports/dashboard")]
    [Authorize(Roles = "ADMIN,FINANCE")]
    public async Task<IActionResult> GetDashboard([FromQuery] string? granularity, CancellationToken ct)
    {
        var nowUtc = DateTime.UtcNow;
        var monthStart = new DateTime(nowUtc.Year, nowUtc.Month, 1, 0, 0, 0, DateTimeKind.Utc);
        var mode = (granularity ?? "day").Trim().ToLowerInvariant();

        var invoices = await _db.Invoices.AsNoTracking().ToListAsync(ct);
        var thisMonth = invoices.Where(i => i.IssuedAt >= monthStart).ToList();

        var revenueSeries = new List<object>();
        if (mode == "year")
        {
            var startYear = nowUtc.Year - 4;
            var yearMap = invoices
                .Where(i => i.IssuedAt.Year >= startYear)
                .GroupBy(i => i.IssuedAt.Year)
                .ToDictionary(g => g.Key, g => g.ToList());

            for (int y = startYear; y <= nowUtc.Year; y++)
            {
                yearMap.TryGetValue(y, out var list);
                list ??= [];
                revenueSeries.Add(new
                {
                    period = y.ToString(CultureInfo.InvariantCulture),
                    label = y.ToString(CultureInfo.InvariantCulture),
                    revenue = list.Sum(x => x.GrandTotal),
                    taxable = list.Sum(x => x.TaxableAmount),
                    gst = list.Sum(x => x.Cgst + x.Sgst + x.Igst),
                    invoices = list.Count
                });
            }
        }
        else if (mode == "month")
        {
            var firstMonth = new DateTime(nowUtc.Year, nowUtc.Month, 1, 0, 0, 0, DateTimeKind.Utc).AddMonths(-11);
            var monthMap = invoices
                .Where(i => i.IssuedAt >= firstMonth)
                .GroupBy(i => new { i.IssuedAt.Year, i.IssuedAt.Month })
                .ToDictionary(g => (g.Key.Year, g.Key.Month), g => g.ToList());

            for (int m = 0; m < 12; m++)
            {
                var cur = firstMonth.AddMonths(m);
                monthMap.TryGetValue((cur.Year, cur.Month), out var list);
                list ??= [];
                revenueSeries.Add(new
                {
                    period = cur.ToString("yyyy-MM", CultureInfo.InvariantCulture),
                    label = cur.ToString("MMM yy", CultureInfo.InvariantCulture),
                    revenue = list.Sum(x => x.GrandTotal),
                    taxable = list.Sum(x => x.TaxableAmount),
                    gst = list.Sum(x => x.Cgst + x.Sgst + x.Igst),
                    invoices = list.Count
                });
            }
        }
        else
        {
            var windowStart = nowUtc.Date.AddDays(-29);
            var dailyMap = invoices
                .Where(i => i.IssuedAt >= windowStart)
                .GroupBy(i => i.IssuedAt.Date)
                .ToDictionary(g => g.Key, g => g.ToList());

            for (int offset = 0; offset < 30; offset++)
            {
                var day = windowStart.AddDays(offset);
                dailyMap.TryGetValue(day, out var list);
                list ??= [];
                revenueSeries.Add(new
                {
                    period = day.ToString("yyyy-MM-dd", CultureInfo.InvariantCulture),
                    label = day.ToString("dd MMM", CultureInfo.InvariantCulture),
                    revenue = list.Sum(x => x.GrandTotal),
                    taxable = list.Sum(x => x.TaxableAmount),
                    gst = list.Sum(x => x.Cgst + x.Sgst + x.Igst),
                    invoices = list.Count
                });
            }
        }

        var lowStocks = await _db.InventoryStocks
            .AsNoTracking()
            .Where(s => s.AvailableQty <= s.LowStockThreshold)
            .OrderBy(s => s.AvailableQty)
            .Select(s => new
            {
                sku = s.Sku,
                available_qty = s.AvailableQty,
                low_stock_threshold = s.LowStockThreshold
            })
            .ToListAsync(ct);

        return Ok(new
        {
            data = new
            {
                granularity = mode,
                this_month = new
                {
                    invoice_count = thisMonth.Count,
                    gross_revenue = thisMonth.Sum(x => x.GrandTotal),
                    taxable_value = thisMonth.Sum(x => x.TaxableAmount),
                    cgst = thisMonth.Sum(x => x.Cgst),
                    sgst = thisMonth.Sum(x => x.Sgst),
                    igst = thisMonth.Sum(x => x.Igst),
                    total_gst = thisMonth.Sum(x => x.Cgst + x.Sgst + x.Igst)
                },
                all_time = new
                {
                    invoice_count = invoices.Count,
                    gross_revenue = invoices.Sum(x => x.GrandTotal),
                    taxable_value = invoices.Sum(x => x.TaxableAmount),
                    cgst = invoices.Sum(x => x.Cgst),
                    sgst = invoices.Sum(x => x.Sgst),
                    igst = invoices.Sum(x => x.Igst),
                    total_gst = invoices.Sum(x => x.Cgst + x.Sgst + x.Igst)
                },
                revenue_series = revenueSeries,
                daily_revenue = revenueSeries,
                low_stock_count = lowStocks.Count,
                low_stock_skus = lowStocks,
                supply_mix = new
                {
                    intra_state = new
                    {
                        count = invoices.Count(i => i.BuyerStateCode != GstCalculatorService.ExportStateCode && i.SellerStateCode == i.BuyerStateCode),
                        revenue = invoices.Where(i => i.BuyerStateCode != GstCalculatorService.ExportStateCode && i.SellerStateCode == i.BuyerStateCode).Sum(i => i.GrandTotal)
                    },
                    inter_state = new
                    {
                        count = invoices.Count(i => i.BuyerStateCode != GstCalculatorService.ExportStateCode && i.SellerStateCode != i.BuyerStateCode),
                        revenue = invoices.Where(i => i.BuyerStateCode != GstCalculatorService.ExportStateCode && i.SellerStateCode != i.BuyerStateCode).Sum(i => i.GrandTotal)
                    },
                    international = new
                    {
                        count = invoices.Count(i => i.BuyerStateCode == GstCalculatorService.ExportStateCode),
                        revenue = invoices.Where(i => i.BuyerStateCode == GstCalculatorService.ExportStateCode).Sum(i => i.GrandTotal)
                    }
                }
            }
        });
    }

    [HttpGet("reports/gst-detailed")]
    [Authorize(Roles = "ADMIN,FINANCE")]
    public async Task<IActionResult> GetGstDetailed(
        [FromQuery] string? month,
        [FromQuery] string? from,
        [FromQuery] string? to,
        [FromQuery] string? format,
        CancellationToken ct)
    {
        var query = _db.Invoices.AsNoTracking().AsQueryable();

        if (!string.IsNullOrWhiteSpace(month) &&
            DateTime.TryParseExact(month + "-01", "yyyy-MM-dd", CultureInfo.InvariantCulture, DateTimeStyles.AssumeUniversal, out var mStart))
        {
            mStart = DateTime.SpecifyKind(mStart, DateTimeKind.Utc);
            var mEnd = mStart.AddMonths(1);
            query = query.Where(i => i.IssuedAt >= mStart && i.IssuedAt < mEnd);
        }
        else
        {
            if (!string.IsNullOrWhiteSpace(from) && DateTime.TryParse(from, out var fromDate))
            {
                var fromUtc = DateTime.SpecifyKind(fromDate.Date, DateTimeKind.Utc);
                query = query.Where(i => i.IssuedAt >= fromUtc);
            }
            if (!string.IsNullOrWhiteSpace(to) && DateTime.TryParse(to, out var toDate))
            {
                var toUtc = DateTime.SpecifyKind(toDate.Date.AddDays(1), DateTimeKind.Utc);
                query = query.Where(i => i.IssuedAt < toUtc);
            }
        }

        var invoices = await query.OrderByDescending(i => i.IssuedAt).ToListAsync(ct);

        var b2bList = invoices.Where(i => i.IsB2b || !string.IsNullOrWhiteSpace(i.BuyerGstin)).ToList();
        var b2cList = invoices.Where(i => !i.IsB2b && string.IsNullOrWhiteSpace(i.BuyerGstin)).ToList();

        static object SummarizeBucket(List<Invoice> list) => new
        {
            invoice_count = list.Count,
            taxable_amount = list.Sum(x => x.TaxableAmount),
            cgst = list.Sum(x => x.Cgst),
            sgst = list.Sum(x => x.Sgst),
            igst = list.Sum(x => x.Igst),
            grand_total = list.Sum(x => x.GrandTotal)
        };

        var hsnMap = new Dictionary<string, (int Qty, decimal Taxable, decimal Cgst, decimal Sgst, decimal Igst, decimal Total)>(StringComparer.Ordinal);
        foreach (var inv in invoices)
        {
            var hsnLines = ExtractHsnLines(inv);
            foreach (var h in hsnLines)
            {
                hsnMap.TryGetValue(h.HsnCode, out var cur);
                hsnMap[h.HsnCode] = (
                    cur.Qty + h.TotalQty,
                    cur.Taxable + h.TaxableAmount,
                    cur.Cgst + h.Cgst,
                    cur.Sgst + h.Sgst,
                    cur.Igst + h.Igst,
                    cur.Total + h.GrandTotal
                );
            }
        }

        var hsnSummary = hsnMap
            .OrderBy(kv => kv.Key, StringComparer.Ordinal)
            .Select(kv => new
            {
                hsn_code = kv.Key,
                total_qty = kv.Value.Qty,
                taxable_amount = kv.Value.Taxable,
                cgst = kv.Value.Cgst,
                sgst = kv.Value.Sgst,
                igst = kv.Value.Igst,
                grand_total = kv.Value.Total
            })
            .ToList();

        if (string.Equals(format, "csv", StringComparison.OrdinalIgnoreCase))
        {
            var sb = new StringBuilder();
            sb.AppendLine("InvoiceNumber,OrderId,IssuedAtUTC,Type,BuyerName,BuyerGSTIN,BuyerState,TaxableAmount,CGST,SGST,IGST,GrandTotal");
            foreach (var inv in invoices)
            {
                var type = (inv.IsB2b || !string.IsNullOrWhiteSpace(inv.BuyerGstin)) ? "B2B" : "B2C";
                sb.AppendLine(string.Join(",",
                    EscapeCsvCell(inv.InvoiceNumber),
                    EscapeCsvCell(inv.OrderId.ToString()),
                    EscapeCsvCell(inv.IssuedAt.ToString("yyyy-MM-ddTHH:mm:ssZ", CultureInfo.InvariantCulture)),
                    EscapeCsvCell(type),
                    EscapeCsvCell(inv.BuyerName),
                    EscapeCsvCell(inv.BuyerGstin ?? string.Empty),
                    EscapeCsvCell(inv.BuyerStateCode),
                    inv.TaxableAmount.ToString("F2", CultureInfo.InvariantCulture),
                    inv.Cgst.ToString("F2", CultureInfo.InvariantCulture),
                    inv.Sgst.ToString("F2", CultureInfo.InvariantCulture),
                    inv.Igst.ToString("F2", CultureInfo.InvariantCulture),
                    inv.GrandTotal.ToString("F2", CultureInfo.InvariantCulture)));
            }

            var fileTag = !string.IsNullOrWhiteSpace(month) && Regex.IsMatch(month, @"^\d{4}-\d{2}$")
                ? month
                : DateTime.UtcNow.ToString("yyyy-MM", CultureInfo.InvariantCulture);
            return File(Encoding.UTF8.GetBytes(sb.ToString()), "text/csv", $"gstr1_report_{fileTag}.csv");
        }

        return Ok(new
        {
            data = new
            {
                totals = SummarizeBucket(invoices),
                b2b = SummarizeBucket(b2bList),
                b2c = SummarizeBucket(b2cList),
                hsn_summary = hsnSummary,
                invoices = invoices.Select(i => new
                {
                    invoice_number = i.InvoiceNumber,
                    order_id = i.OrderId,
                    issued_at = i.IssuedAt,
                    buyer_name = i.BuyerName,
                    buyer_gstin = i.BuyerGstin,
                    buyer_state_code = i.BuyerStateCode,
                    is_b2b = i.IsB2b || !string.IsNullOrWhiteSpace(i.BuyerGstin),
                    taxable_amount = i.TaxableAmount,
                    cgst = i.Cgst,
                    sgst = i.Sgst,
                    igst = i.Igst,
                    grand_total = i.GrandTotal
                })
            }
        });
    }

    public static string EscapeCsvCell(string? value)
    {
        var text = value ?? string.Empty;
        if (text.Length > 0 && (text[0] is '=' or '+' or '-' or '@' or '\t' or '\r'))
        {
            text = "'" + text;
        }
        return $"\"{text.Replace("\"", "\"\"")}\"";
    }

    private static List<HsnSummaryLine> ExtractHsnLines(Invoice inv)
    {
        if (!string.IsNullOrWhiteSpace(inv.HsnSummaryJson) && inv.HsnSummaryJson != "[]")
        {
            try
            {
                var parsed = JsonSerializer.Deserialize<List<HsnSummaryLine>>(inv.HsnSummaryJson);
                if (parsed != null && parsed.Count > 0)
                {
                    return parsed;
                }
            }
            catch
            {
                // fall back to items_json
            }
        }

        if (!string.IsNullOrWhiteSpace(inv.ItemsJson) && inv.ItemsJson != "[]")
        {
            try
            {
                var lines = JsonSerializer.Deserialize<List<GstLineBreakdown>>(inv.ItemsJson);
                if (lines != null && lines.Count > 0)
                {
                    return lines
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
                }
            }
            catch
            {
                // ignore malformed json
            }
        }

        return
        [
            new HsnSummaryLine("GENERAL", 1, inv.TaxableAmount, inv.Cgst, inv.Sgst, inv.Igst, inv.GrandTotal)
        ];
    }
}
