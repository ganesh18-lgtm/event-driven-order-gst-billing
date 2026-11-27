using DotnetBilling.Api.Data;
using QuestPDF.Fluent;
using QuestPDF.Helpers;
using QuestPDF.Infrastructure;

namespace DotnetBilling.Api.Services;

public interface IInvoicePdfService
{
    string GenerateTaxInvoicePdf(
        Invoice invoice,
        GstCalculationResult gst,
        SellerSettings seller,
        string outputDirectory);
}

public record SellerSettings(string Name, string Gstin, string StateCode, string Address);

public sealed class InvoicePdfService : IInvoicePdfService
{
    public string GenerateTaxInvoicePdf(
        Invoice invoice,
        GstCalculationResult gst,
        SellerSettings seller,
        string outputDirectory)
    {
        Directory.CreateDirectory(outputDirectory);
        var filePath = Path.Combine(outputDirectory, $"{invoice.OrderId}.pdf");

        Document.Create(container =>
        {
            container.Page(page =>
            {
                page.Size(PageSizes.A4);
                page.Margin(28);
                page.DefaultTextStyle(x => x.FontSize(9).FontColor(Colors.Grey.Darken4));

                page.Header().Column(col =>
                {
                    col.Item().Row(row =>
                    {
                        row.RelativeItem().Column(left =>
                        {
                            left.Item().Text("TAX INVOICE").FontSize(18).Bold().FontColor(Colors.Indigo.Darken3);
                            left.Item().Text(seller.Name).FontSize(11).SemiBold();
                            left.Item().Text(seller.Address);
                            left.Item().Text($"GSTIN: {seller.Gstin} | State Code: {seller.StateCode}").SemiBold();
                        });

                        row.ConstantItem(200).AlignRight().Column(right =>
                        {
                            right.Item().Text($"Invoice No: {invoice.InvoiceNumber}").FontSize(10).Bold();
                            right.Item().Text($"Issued: {invoice.IssuedAt:dd-MMM-yyyy HH:mm} UTC");
                            right.Item().Text($"Order ID: {invoice.OrderId.ToString()[..8].ToUpperInvariant()}...");
                            right.Item().Text(gst.IsExport
                                    ? "Supply Type: International Export (Zero-Rated LUT)"
                                    : gst.IsIntraState
                                        ? "Supply Type: Intra-State (CGST + SGST)"
                                        : "Supply Type: Inter-State (IGST)")
                                .SemiBold()
                                .FontColor(Colors.Indigo.Medium);
                        });
                    });

                    col.Item().PaddingVertical(8).LineHorizontal(1).LineColor(Colors.Grey.Lighten2);
                });

                page.Content().Column(col =>
                {
                    col.Item().PaddingBottom(12).Background(Colors.Grey.Lighten4).Padding(10).Row(row =>
                    {
                        row.RelativeItem().Column(buyer =>
                        {
                            buyer.Item().Text("Billed To:").SemiBold().FontColor(Colors.Grey.Darken2);
                            buyer.Item().Text(invoice.BuyerName).FontSize(10).Bold();
                            buyer.Item().Text($"Buyer GSTIN: {invoice.BuyerGstin ?? "Unregistered (B2C)"}");
                            buyer.Item().Text($"Place of Supply (State Code): {invoice.BuyerStateCode}");
                        });
                    });

                    col.Item().Table(table =>
                    {
                        table.ColumnsDefinition(columns =>
                        {
                            columns.ConstantColumn(28);
                            columns.RelativeColumn(3);
                            columns.ConstantColumn(55);
                            columns.ConstantColumn(35);
                            columns.ConstantColumn(65);
                            columns.ConstantColumn(45);
                            columns.ConstantColumn(70);
                            columns.ConstantColumn(75);
                        });

                        table.Header(header =>
                        {
                            static void HeaderCell(IContainer cell, string text, bool right = false)
                            {
                                var styled = cell.Background(Colors.Indigo.Darken3).Padding(5);
                                var txt = right ? styled.AlignRight().Text(text) : styled.Text(text);
                                txt.FontColor(Colors.White).SemiBold().FontSize(8);
                            }

                            HeaderCell(header.Cell(), "#");
                            HeaderCell(header.Cell(), "Item & SKU");
                            HeaderCell(header.Cell(), "HSN");
                            HeaderCell(header.Cell(), "Qty", true);
                            HeaderCell(header.Cell(), "Rate (INR)", true);
                            HeaderCell(header.Cell(), "GST %", true);
                            HeaderCell(header.Cell(), "Taxable", true);
                            HeaderCell(header.Cell(), "Total", true);
                        });

                        int index = 1;
                        foreach (var line in gst.Lines)
                        {
                            var bg = index % 2 == 0 ? Colors.Grey.Lighten5 : Colors.White;

                            table.Cell().Background(bg).BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(5).Text(index.ToString());
                            table.Cell().Background(bg).BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(5).Column(c =>
                            {
                                c.Item().Text(line.Name).SemiBold();
                                c.Item().Text(line.Sku).FontSize(7.5f).FontColor(Colors.Grey.Darken1);
                            });
                            table.Cell().Background(bg).BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(5).Text(line.HsnCode);
                            table.Cell().Background(bg).BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(5).AlignRight().Text(line.Quantity.ToString());
                            table.Cell().Background(bg).BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(5).AlignRight().Text($"{line.UnitPrice:N2}");
                            table.Cell().Background(bg).BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(5).AlignRight().Text($"{line.GstRate:0.##}%");
                            table.Cell().Background(bg).BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(5).AlignRight().Text($"{line.TaxableValue:N2}");
                            table.Cell().Background(bg).BorderBottom(0.5f).BorderColor(Colors.Grey.Lighten2).Padding(5).AlignRight().Text($"{line.LineTotal:N2}").SemiBold();
                            index++;
                        }
                    });

                    col.Item().PaddingTop(14).AlignRight().Width(240).Table(summary =>
                    {
                        summary.ColumnsDefinition(c =>
                        {
                            c.RelativeColumn();
                            c.ConstantColumn(95);
                        });

                        static void SummaryRow(TableDescriptor t, string label, decimal amount, bool bold = false)
                        {
                            var c1 = t.Cell().PaddingVertical(3).Text(label);
                            var c2 = t.Cell().PaddingVertical(3).AlignRight().Text($"INR {amount:N2}");
                            if (bold)
                            {
                                c1.Bold().FontSize(10.5f);
                                c2.Bold().FontSize(10.5f).FontColor(Colors.Indigo.Darken3);
                            }
                        }

                        SummaryRow(summary, "Taxable Value", gst.TaxableAmount);
                        if (gst.IsExport)
                        {
                            SummaryRow(summary, "Export IGST (Zero-Rated LUT)", 0m);
                        }
                        else if (gst.IsIntraState)
                        {
                            SummaryRow(summary, "CGST", gst.Cgst);
                            SummaryRow(summary, "SGST", gst.Sgst);
                        }
                        else
                        {
                            SummaryRow(summary, "IGST", gst.Igst);
                        }

                        summary.Cell().ColumnSpan(2).PaddingVertical(2).LineHorizontal(1).LineColor(Colors.Grey.Lighten1);
                        SummaryRow(summary, "Grand Total", gst.GrandTotal, true);
                    });
                });

                page.Footer().AlignCenter().Text(text =>
                {
                    text.Span("Computer-generated GST Tax Invoice • ").FontSize(8).FontColor(Colors.Grey.Darken1);
                    text.Span(seller.Name).FontSize(8).SemiBold().FontColor(Colors.Grey.Darken1);
                });
            });
        }).GeneratePdf(filePath);

        return filePath;
    }
}
