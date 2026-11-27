import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Boxes, Plus, X } from 'lucide-react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';

export function AdminInventoryTab() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const queryClient = useQueryClient();

  const [restockSku, setRestockSku] = useState<string | null>(null);
  const [restockQty, setRestockQty] = useState('10');
  const [restockNote, setRestockNote] = useState('Supplier shipment received');
  const [banner, setBanner] = useState<string | null>(null);

  const inventoryQuery = useQuery({
    queryKey: ['billing-inventory'],
    queryFn: () => api.getBillingInventory().then((r) => r.data),
    refetchInterval: 5000,
  });

  const restockMutation = useMutation({
    mutationFn: async ({ sku, qty }: { sku: string; qty: number }) => {
      const updated = await api.restockBillingInventory({ sku, quantity: qty });
      await api.syncProductStock(sku, updated.available_qty).catch(() => null);
      return updated;
    },
    onSuccess: (updated) => {
      setBanner(
        `Restocked ${updated.sku} (${restockNote}). Authoritative .NET stock: ${updated.available_qty}.`
      );
      setRestockSku(null);
      queryClient.invalidateQueries({ queryKey: ['billing-inventory'] });
      queryClient.invalidateQueries({ queryKey: ['admin-products'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
    },
    onError: (err) => setBanner(err instanceof Error ? err.message : 'Restock failed'),
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Inventory & Restock (.NET Source of Truth)</h1>
        <p className="text-sm text-slate-500">
          Authoritative stock levels stored in billing_db and synced back to PHP display_stock
        </p>
      </div>

      {banner && (
        <div className="flex items-center justify-between rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-sm text-emerald-800">
          <span>{banner}</span>
          <button type="button" onClick={() => setBanner(null)} className="text-xs font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <th className="px-4 py-3">SKU</th>
              <th className="px-4 py-3">Available Qty</th>
              <th className="px-4 py-3">Reserved Qty</th>
              <th className="px-4 py-3">Alert Threshold</th>
              <th className="px-4 py-3">Health</th>
              <th className="px-4 py-3">Last Updated</th>
              {isAdmin && <th className="px-4 py-3 text-right">Action</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(inventoryQuery.data ?? []).map((item) => (
              <tr key={item.sku} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono text-xs font-bold text-slate-900">{item.sku}</td>
                <td className="px-4 py-3 text-base font-bold text-slate-900">{item.available_qty}</td>
                <td className="px-4 py-3 text-slate-500">{item.reserved_qty}</td>
                <td className="px-4 py-3 text-xs text-slate-500">{item.low_stock_threshold}</td>
                <td className="px-4 py-3">
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      item.available_qty === 0
                        ? 'bg-rose-100 text-rose-800'
                        : item.is_low_stock
                          ? 'bg-amber-100 text-amber-800'
                          : 'bg-emerald-100 text-emerald-800'
                    }`}
                  >
                    {item.available_qty === 0 ? 'OUT OF STOCK' : item.is_low_stock ? 'LOW STOCK' : 'HEALTHY'}
                  </span>
                </td>
                <td className="px-4 py-3 text-xs text-slate-500">
                  {new Date(item.updated_at).toLocaleString()}
                </td>
                {isAdmin && (
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => {
                        setRestockSku(item.sku);
                        setRestockQty('10');
                      }}
                      className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-600"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add Stock
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Inline Restock Modal */}
      {restockSku && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 p-4">
          <div className="w-full max-w-sm rounded-2xl bg-white p-6 shadow-xl space-y-4">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Boxes className="h-5 w-5 text-indigo-600" />
                <h3 className="text-base font-bold text-slate-900">Restock {restockSku}</h3>
              </div>
              <button type="button" onClick={() => setRestockSku(null)}>
                <X className="h-4 w-4 text-slate-500" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Quantity to Add</label>
              <input
                type="number"
                min={1}
                value={restockQty}
                onChange={(e) => setRestockQty(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold text-slate-700">Restock Note</label>
              <input
                value={restockNote}
                onChange={(e) => setRestockNote(e.target.value)}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setRestockSku(null)}
                className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={restockMutation.isPending}
                onClick={() => restockMutation.mutate({ sku: restockSku, qty: Math.max(1, Number(restockQty)) })}
                className="rounded-lg bg-indigo-600 px-4 py-1.5 text-xs font-semibold text-white"
              >
                {restockMutation.isPending ? 'Updating...' : 'Confirm Restock'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
