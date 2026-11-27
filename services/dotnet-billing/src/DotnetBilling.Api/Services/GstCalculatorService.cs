namespace DotnetBilling.Api.Services;

public record GstLineItemInput(
    string Sku,
    string Name,
    string HsnCode,
    int Quantity,
    decimal UnitPrice,
    decimal GstRate
);

public record GstLineBreakdown(
    string Sku,
    string Name,
    string HsnCode,
    int Quantity,
    decimal UnitPrice,
    decimal GstRate,
    decimal TaxableValue,
    decimal Cgst,
    decimal Sgst,
    decimal Igst,
    decimal LineTotal
);

public record GstCalculationResult(
    string SellerStateCode,
    string BuyerStateCode,
    bool IsIntraState,
    bool IsExport,
    decimal TaxableAmount,
    decimal Cgst,
    decimal Sgst,
    decimal Igst,
    decimal GrandTotal,
    IReadOnlyList<GstLineBreakdown> Lines
);

public interface IGstCalculatorService
{
    GstCalculationResult Calculate(
        string sellerStateCode,
        string buyerStateCode,
        IEnumerable<GstLineItemInput> items);
}

public sealed class GstCalculatorService : IGstCalculatorService
{
    public const string ExportStateCode = "96";

    public GstCalculationResult Calculate(
        string sellerStateCode,
        string buyerStateCode,
        IEnumerable<GstLineItemInput> items)
    {
        if (string.IsNullOrWhiteSpace(sellerStateCode))
            throw new ArgumentException("Seller state code is required.", nameof(sellerStateCode));
        if (string.IsNullOrWhiteSpace(buyerStateCode))
            throw new ArgumentException("Buyer state code is required.", nameof(buyerStateCode));

        var normalizedSeller = sellerStateCode.Trim();
        var normalizedBuyer = buyerStateCode.Trim();
        var isExport = string.Equals(normalizedBuyer, ExportStateCode, StringComparison.Ordinal);
        var isIntraState = !isExport && string.Equals(normalizedSeller, normalizedBuyer, StringComparison.Ordinal);

        var lineResults = new List<GstLineBreakdown>();
        decimal totalTaxable = 0m;
        decimal totalCgst = 0m;
        decimal totalSgst = 0m;
        decimal totalIgst = 0m;

        foreach (var item in items)
        {
            if (item.Quantity <= 0)
                throw new ArgumentException($"Quantity must be positive for SKU {item.Sku}.");
            if (item.UnitPrice < 0m)
                throw new ArgumentException($"Unit price cannot be negative for SKU {item.Sku}.");
            if (item.GstRate < 0m || item.GstRate > 28m)
                throw new ArgumentException($"Invalid GST rate {item.GstRate} for SKU {item.Sku}.");

            decimal taxable = decimal.Round(item.UnitPrice * item.Quantity, 2, MidpointRounding.AwayFromZero);
            decimal totalTax = isExport
                ? 0m
                : decimal.Round(taxable * (item.GstRate / 100m), 2, MidpointRounding.AwayFromZero);

            decimal cgst = 0m;
            decimal sgst = 0m;
            decimal igst = 0m;

            if (!isExport)
            {
                if (isIntraState)
                {
                    cgst = decimal.Round(totalTax / 2m, 2, MidpointRounding.AwayFromZero);
                    sgst = decimal.Round(totalTax / 2m, 2, MidpointRounding.AwayFromZero);
                }
                else
                {
                    igst = totalTax;
                }
            }

            decimal lineTotal = taxable + cgst + sgst + igst;

            totalTaxable += taxable;
            totalCgst += cgst;
            totalSgst += sgst;
            totalIgst += igst;

            lineResults.Add(new GstLineBreakdown(
                item.Sku,
                item.Name,
                item.HsnCode,
                item.Quantity,
                decimal.Round(item.UnitPrice, 2, MidpointRounding.AwayFromZero),
                isExport ? 0m : decimal.Round(item.GstRate, 2, MidpointRounding.AwayFromZero),
                taxable,
                cgst,
                sgst,
                igst,
                lineTotal
            ));
        }

        decimal grandTotal = totalTaxable + totalCgst + totalSgst + totalIgst;

        return new GstCalculationResult(
            normalizedSeller,
            normalizedBuyer,
            isIntraState,
            isExport,
            totalTaxable,
            totalCgst,
            totalSgst,
            totalIgst,
            grandTotal,
            lineResults
        );
    }
}
