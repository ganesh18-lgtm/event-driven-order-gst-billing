using DotnetBilling.Api.Services;
using Xunit;

namespace DotnetBilling.Tests;

public class GstCalculatorServiceTests
{
    private readonly GstCalculatorService _sut = new();

    [Fact]
    public void Calculate_IntraState_SplitsTaxEquallyBetweenCgstAndSgst()
    {
        var items = new[]
        {
            new GstLineItemInput("SKU-LAPTOP-001", "ThinkPad Dock", "8471", 1, 10000.00m, 18.00m)
        };

        var result = _sut.Calculate("33", "33", items);

        Assert.True(result.IsIntraState);
        Assert.Equal(10000.00m, result.TaxableAmount);
        Assert.Equal(900.00m, result.Cgst);
        Assert.Equal(900.00m, result.Sgst);
        Assert.Equal(0.00m, result.Igst);
        Assert.Equal(11800.00m, result.GrandTotal);
    }

    [Fact]
    public void Calculate_InterState_AppliesFullTaxToIgst()
    {
        var items = new[]
        {
            new GstLineItemInput("SKU-MONITOR-002", "UltraSharp 4K", "8528", 2, 34999.00m, 28.00m)
        };

        var result = _sut.Calculate("33", "29", items);

        Assert.False(result.IsIntraState);
        Assert.Equal(69998.00m, result.TaxableAmount);
        Assert.Equal(0.00m, result.Cgst);
        Assert.Equal(0.00m, result.Sgst);
        Assert.Equal(19599.44m, result.Igst);
        Assert.Equal(89597.44m, result.GrandTotal);
    }

    [Fact]
    public void Calculate_MultiItemMixedSlabs_ComputesExactDecimalTotals()
    {
        var items = new[]
        {
            new GstLineItemInput("SKU-CABLE-005", "Thunderbolt Cable", "8544", 3, 1499.00m, 12.00m),
            new GstLineItemInput("SKU-PAPER-006", "Receipt Rolls", "4802", 2, 599.00m, 5.00m)
        };

        var result = _sut.Calculate("33", "33", items);

        // Line 1: 4497.00 * 12% = 539.64 -> CGST 269.82, SGST 269.82
        // Line 2: 1198.00 * 5%  = 59.90  -> CGST 29.95, SGST 29.95
        Assert.Equal(5695.00m, result.TaxableAmount);
        Assert.Equal(299.77m, result.Cgst);
        Assert.Equal(299.77m, result.Sgst);
        Assert.Equal(0.00m, result.Igst);
        Assert.Equal(6294.54m, result.GrandTotal);
    }

    [Fact]
    public void Calculate_PaiseRoundingEdgeCase_UsesMidpointAwayFromZero()
    {
        // 10.05 * 5% = 0.5025 -> rounds to 0.50; half = 0.25
        // 10.10 * 5% = 0.505 -> MidpointRounding.AwayFromZero -> 0.51; half = 0.255 -> 0.26 each
        var items = new[]
        {
            new GstLineItemInput("SKU-ROUND-001", "Rounding Test Item", "4802", 1, 10.10m, 5.00m)
        };

        var result = _sut.Calculate("33", "33", items);

        Assert.Equal(10.10m, result.TaxableAmount);
        Assert.Equal(0.26m, result.Cgst);
        Assert.Equal(0.26m, result.Sgst);
        Assert.Equal(10.62m, result.GrandTotal);
    }

    [Fact]
    public void FormatFinancialYearInvoiceNumber_BeforeAndAfterApril_FormatsCorrectFy()
    {
        var marchDate = new DateTime(2026, 3, 15, 10, 0, 0, DateTimeKind.Utc);
        var aprilDate = new DateTime(2026, 4, 2, 10, 0, 0, DateTimeKind.Utc);

        Assert.Equal("INV/2025-26/0007", BillingService.FormatFinancialYearInvoiceNumber(7, marchDate));
        Assert.Equal("INV/2026-27/0001", BillingService.FormatFinancialYearInvoiceNumber(1, aprilDate));
    }

    [Fact]
    public void Calculate_InternationalExport_AppliesZeroRatedGst()
    {
        var items = new[]
        {
            new GstLineItemInput("SKU-MONITOR-002", "UltraSharp 4K", "8528", 1, 34999.00m, 28.00m)
        };

        var result = _sut.Calculate("33", "96", items);

        Assert.True(result.IsExport);
        Assert.False(result.IsIntraState);
        Assert.Equal(34999.00m, result.TaxableAmount);
        Assert.Equal(0.00m, result.Cgst);
        Assert.Equal(0.00m, result.Sgst);
        Assert.Equal(0.00m, result.Igst);
        Assert.Equal(34999.00m, result.GrandTotal);
    }
}
