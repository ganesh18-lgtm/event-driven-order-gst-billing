import { useState } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileDown, RefreshCw, Search, Eye, X, Truck, PackageCheck } from 'lucide-react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import type { FulfillmentStatus, Order, OrderStatus } from '../../types';
import { StatusBadge } from '../StatusBadge';

export function AdminOrdersTab() {
  const { user } = useAuth();
  const isAdmin = user?.role === 'ADMIN';
  const queryClient = useQueryClient();

  const [statusFilter, setStatusFilter] = useState<'ALL' | OrderStatus>('ALL');
  const [search, setSearch] = useState('');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const ordersQuery = useQuery({
    queryKey: ['admin-orders', statusFilter, search, fromDate, toDate],
    queryFn: () =>
      api
        .listOrders({ status: statusFilter, search, from: fromDate, to: toDate })
        .then((r) => r.data),
    refetchInterval: 4000,
  });

  const retryMutation = useMutation({
    mutationFn: (orderId: string) => api.retryOrder(orderId),
    onSuccess: (res) => {
      setToast(`Re-queued order ${res.order_id.slice(0, 8)} for billing.`);
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
      queryClient.invalidateQueries({ queryKey: ['admin-dashboard-orders'] });
    },
    onError: (err) => setToast(err instanceof Error ? err.message : 'Retry failed'),
  });

  const fulfillmentMutation = useMutation({
    mutationFn: ({ orderId, nextStatus }: { orderId: string; nextStatus: FulfillmentStatus }) =>
      api.updateOrderFulfillment(orderId, nextStatus),
    onSuccess: (res) => {
      setSelectedOrder(res.data);
      setToast(`Order ${res.data.id.slice(0, 8)} updated to ${res.data.fulfillment_status}.`);
      queryClient.invalidateQueries({ queryKey: ['admin-orders'] });
    },
    onError: (err) => setToast(err instanceof Error ? err.message : 'Fulfillment update failed'),
  });

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Orders & Failure Monitor (DLQ)</h1>
        <p className="text-sm text-slate-500">
          Inspect live asynchronous order execution, B2B GSTIN snapshots, and retry failed billing
        </p>
      </div>

      {toast && (
        <div className="flex items-center justify-between rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm text-indigo-800">
          <span>{toast}</span>
          <button type="button" onClick={() => setToast(null)} className="text-xs font-semibold underline">
            Dismiss
          </button>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative">
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Order ID, email, or invoice..."
              className="w-64 rounded-lg border border-slate-300 py-1.5 pl-9 pr-3 text-sm"
            />
          </div>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
          />
        </div>

        <div className="flex flex-wrap gap-1.5">
          {(['ALL', 'PENDING', 'PROCESSING', 'CONFIRMED', 'CANCELLED', 'FAILED', 'MANUAL_REVIEW'] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold ${
                statusFilter === st ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-600'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      {/* Table */}
      <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-sm">
        <table className="w-full text-left text-sm">
          <thead>
            <tr className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500">
              <th className="px-4 py-3">Order ID</th>
              <th className="px-4 py-3">Customer</th>
              <th className="px-4 py-3">State / GSTIN</th>
              <th className="px-4 py-3">Subtotal</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Invoice #</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {(ordersQuery.data ?? []).map((order) => (
              <tr key={order.id} className="hover:bg-slate-50">
                <td className="px-4 py-3 font-mono text-xs">{order.id.slice(0, 8)}...</td>
                <td className="px-4 py-3">
                  <p className="font-medium text-slate-900">{order.user?.name ?? `User #${order.user_id}`}</p>
                  <p className="text-xs text-slate-500">{order.user?.email}</p>
                </td>
                <td className="px-4 py-3 text-xs">
                  <span className="font-semibold">State {order.shipping_state_code}</span>
                  {(order.buyer_gstin || order.user?.gstin) && (
                    <p className="font-mono text-[11px] text-indigo-700">
                      {order.buyer_gstin ?? order.user?.gstin}
                    </p>
                  )}
                </td>
                <td className="px-4 py-3 font-semibold">₹{Number(order.subtotal).toLocaleString('en-IN')}</td>
                <td className="px-4 py-3">
                  <div className="flex flex-col items-start gap-1">
                    <StatusBadge status={order.status} />
                    {order.status === 'CONFIRMED' && order.fulfillment_status && (
                      <span className="text-[11px] font-medium text-slate-500">
                        {order.fulfillment_status.replace(/_/g, ' ')}
                      </span>
                    )}
                  </div>
                  {order.failure_reason && (
                    <p className="mt-1 max-w-xs truncate text-xs text-rose-600">{order.failure_reason}</p>
                  )}
                </td>
                <td className="px-4 py-3 font-mono text-xs">{order.invoice_number ?? '—'}</td>
                <td className="px-4 py-3 text-right">
                  <div className="inline-flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setSelectedOrder(order)}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 px-2.5 py-1 text-xs font-medium text-slate-700 hover:bg-slate-100"
                    >
                      <Eye className="h-3.5 w-3.5" /> Inspect
                    </button>
                    {isAdmin && (order.status === 'FAILED' || order.status === 'MANUAL_REVIEW') && (
                      <button
                        type="button"
                        disabled={retryMutation.isPending}
                        onClick={() => retryMutation.mutate(order.id)}
                        className="inline-flex items-center gap-1 rounded-md bg-amber-600 px-2.5 py-1 text-xs font-semibold text-white hover:bg-amber-700"
                      >
                        <RefreshCw className="h-3.5 w-3.5" /> Retry Billing
                      </button>
                    )}
                    {order.status === 'CONFIRMED' && (
                      <button
                        type="button"
                        onClick={() => api.downloadInvoicePdf(order.id)}
                        className="inline-flex items-center gap-1 rounded-md border border-emerald-300 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 hover:bg-emerald-100"
                      >
                        <FileDown className="h-3.5 w-3.5" /> PDF
                      </button>
                    )}
                  </div>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Slide-over Order Inspector */}
      {selectedOrder && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/40">
          <div className="flex h-full w-full max-w-lg flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4">
              <div>
                <h3 className="text-base font-bold text-slate-900">Order Inspector</h3>
                <p className="font-mono text-xs text-slate-500">{selectedOrder.id}</p>
              </div>
              <button type="button" onClick={() => setSelectedOrder(null)}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-6 space-y-5 text-sm">
              <div className="flex items-center justify-between">
                <StatusBadge status={selectedOrder.status} />
                <span className="text-xs text-slate-500">
                  Payment: <strong className="text-slate-800">{selectedOrder.payment_method || 'UPI'}</strong>
                </span>
              </div>

              {isAdmin && selectedOrder.status === 'CONFIRMED' && (
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-3 text-xs">
                  <span>
                    Fulfillment: <strong>{(selectedOrder.fulfillment_status ?? 'SELLER_CONFIRMED').replace(/_/g, ' ')}</strong>
                  </span>
                  <div className="flex gap-2">
                    {(!selectedOrder.fulfillment_status || selectedOrder.fulfillment_status === 'SELLER_CONFIRMED') && (
                      <button
                        type="button"
                        disabled={fulfillmentMutation.isPending}
                        onClick={() =>
                          fulfillmentMutation.mutate({
                            orderId: selectedOrder.id,
                            nextStatus: 'SHIPMENT_PROCESSING',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-indigo-600 px-3 py-1.5 font-semibold text-white hover:bg-indigo-700"
                      >
                        <Truck className="h-3.5 w-3.5" /> Start Shipment
                      </button>
                    )}
                    {selectedOrder.fulfillment_status === 'SHIPMENT_PROCESSING' && (
                      <button
                        type="button"
                        disabled={fulfillmentMutation.isPending}
                        onClick={() =>
                          fulfillmentMutation.mutate({
                            orderId: selectedOrder.id,
                            nextStatus: 'ORDER_RECEIVED',
                          })
                        }
                        className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 font-semibold text-white hover:bg-emerald-700"
                      >
                        <PackageCheck className="h-3.5 w-3.5" /> Mark Delivered
                      </button>
                    )}
                  </div>
                </div>
              )}

              {selectedOrder.failure_reason && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-xs text-rose-800">
                  <strong>Failure Reason:</strong> {selectedOrder.failure_reason}
                </div>
              )}

              <div className="rounded-xl bg-slate-50 p-4 space-y-1 text-xs">
                <p className="font-bold text-slate-800">Shipping & B2B Details</p>
                {selectedOrder.shipping_address_json ? (
                  <>
                    <p>{selectedOrder.shipping_address_json.full_name} ({selectedOrder.shipping_address_json.phone})</p>
                    <p>{selectedOrder.shipping_address_json.address_line1}</p>
                    <p>
                      {selectedOrder.shipping_address_json.city}, State {selectedOrder.shipping_state_code} — {selectedOrder.shipping_address_json.pincode}
                    </p>
                  </>
                ) : (
                  <p>Destination State Code: {selectedOrder.shipping_state_code}</p>
                )}
                {(selectedOrder.buyer_gstin || selectedOrder.user?.gstin) && (
                  <p className="pt-1 font-mono font-semibold text-indigo-700">
                    B2B GSTIN: {selectedOrder.buyer_gstin ?? selectedOrder.user?.gstin}
                  </p>
                )}
              </div>

              <div>
                <p className="mb-2 text-xs font-bold uppercase text-slate-500">Line Items</p>
                <div className="divide-y divide-slate-100 rounded-xl border border-slate-200">
                  {(selectedOrder.items ?? []).map((item) => (
                    <div key={item.id} className="flex items-center justify-between p-3 text-xs">
                      <div>
                        <p className="font-mono font-semibold text-slate-900">{item.sku}</p>
                        <p className="text-slate-500">
                          ₹{Number(item.unit_price).toLocaleString('en-IN')} × {item.quantity} • GST {Number(item.gst_rate)}%
                        </p>
                      </div>
                      <span className="font-semibold text-slate-900">
                        ₹{(Number(item.unit_price) * item.quantity).toLocaleString('en-IN')}
                      </span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
