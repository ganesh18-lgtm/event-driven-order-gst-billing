using Microsoft.EntityFrameworkCore;

namespace DotnetBilling.Api.Data;

public static class BillingSeeder
{
    public static async Task InitializeAndSeedAsync(BillingDbContext db)
    {
        await db.Database.EnsureCreatedAsync();

        // Idempotent schema upgrades for existing billing_db volumes
        await db.Database.ExecuteSqlRawAsync(@"
            CREATE SEQUENCE IF NOT EXISTS invoice_seq START 1 INCREMENT 1;
            ALTER TABLE inventory_stock ADD COLUMN IF NOT EXISTS low_stock_threshold integer NOT NULL DEFAULT 5;
            ALTER TABLE inventory_stock ADD COLUMN IF NOT EXISTS updated_at timestamptz NOT NULL DEFAULT NOW();
            ALTER TABLE invoices ADD COLUMN IF NOT EXISTS is_b2b boolean NOT NULL DEFAULT false;
            ALTER TABLE invoices ADD COLUMN IF NOT EXISTS hsn_summary_json jsonb NOT NULL DEFAULT '[]'::jsonb;
            UPDATE invoices SET is_b2b = true WHERE buyer_gstin IS NOT NULL AND buyer_gstin <> '' AND is_b2b = false;
        ");

        var initialStock = new[]
        {
            // Docks & Displays
            new InventoryStock { Sku = "SKU-LAPTOP-001", AvailableQty = 25, ReservedQty = 0, LowStockThreshold = 5 },
            new InventoryStock { Sku = "SKU-MONITOR-002", AvailableQty = 15, ReservedQty = 0, LowStockThreshold = 5 },
            new InventoryStock { Sku = "SKU-MONITOR-007", AvailableQty = 12, ReservedQty = 0, LowStockThreshold = 3 },
            new InventoryStock { Sku = "SKU-DOCK-008", AvailableQty = 18, ReservedQty = 0, LowStockThreshold = 4 },
            new InventoryStock { Sku = "SKU-STAND-009", AvailableQty = 30, ReservedQty = 0, LowStockThreshold = 5 },
            // Keyboards & Peripherals
            new InventoryStock { Sku = "SKU-KEYBOARD-003", AvailableQty = 40, ReservedQty = 0, LowStockThreshold = 8 },
            new InventoryStock { Sku = "SKU-MOUSE-010", AvailableQty = 55, ReservedQty = 0, LowStockThreshold = 10 },
            new InventoryStock { Sku = "SKU-CAM-011", AvailableQty = 22, ReservedQty = 0, LowStockThreshold = 5 },
            new InventoryStock { Sku = "SKU-HEADSET-012", AvailableQty = 28, ReservedQty = 0, LowStockThreshold = 5 },
            new InventoryStock { Sku = "SKU-KEYPAD-013", AvailableQty = 32, ReservedQty = 0, LowStockThreshold = 6 },
            // Enterprise Networking
            new InventoryStock { Sku = "SKU-ROUTER-004", AvailableQty = 10, ReservedQty = 0, LowStockThreshold = 5 },
            new InventoryStock { Sku = "SKU-SWITCH-014", AvailableQty = 14, ReservedQty = 0, LowStockThreshold = 3 },
            new InventoryStock { Sku = "SKU-AP-015", AvailableQty = 20, ReservedQty = 0, LowStockThreshold = 4 },
            new InventoryStock { Sku = "SKU-FIREWALL-016", AvailableQty = 16, ReservedQty = 0, LowStockThreshold = 4 },
            new InventoryStock { Sku = "SKU-SFP-017", AvailableQty = 45, ReservedQty = 0, LowStockThreshold = 8 },
            // Cables & Office Supplies
            new InventoryStock { Sku = "SKU-CABLE-005", AvailableQty = 100, ReservedQty = 0, LowStockThreshold = 15 },
            new InventoryStock { Sku = "SKU-PAPER-006", AvailableQty = 200, ReservedQty = 0, LowStockThreshold = 20 },
            new InventoryStock { Sku = "SKU-CABLE-018", AvailableQty = 75, ReservedQty = 0, LowStockThreshold = 10 },
            new InventoryStock { Sku = "SKU-POWER-019", AvailableQty = 60, ReservedQty = 0, LowStockThreshold = 10 },
            new InventoryStock { Sku = "SKU-PAPER-020", AvailableQty = 90, ReservedQty = 0, LowStockThreshold = 15 },
        };

        foreach (var stock in initialStock)
        {
            var exists = await db.InventoryStocks.AnyAsync(x => x.Sku == stock.Sku);
            if (!exists)
            {
                db.InventoryStocks.Add(stock);
            }
        }

        await db.SaveChangesAsync();
    }
}
