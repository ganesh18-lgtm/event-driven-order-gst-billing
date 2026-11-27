import { Link, useParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  CheckCircle2,
  Clock,
  AlertTriangle,
  FileDown,
  ArrowLeft,
  PackageCheck,
  Truck,
  ShoppingBag,
  Store,
} from 'lucide-react';
import { api } from '../../api';
import type { FulfillmentStatus } from '../../types';

const TIMELINE_STEPS: Array<{
  key: FulfillmentStatus;
  label: string;
  subtitle: string;
  icon: typeof ShoppingBag;
}> = [
  { key: 'ORDER_PLACED', label: 'Order Placed', subtitle: 'Received by store', icon: ShoppingBag },
  { key: 'SELLER_CONFIRMED', label: 'Confirming Order by Seller', subtitle: 'Stock & invoice verified', icon: Store },
  { key: 'SHIPMENT_PROCESSING', label: 'Shipment Processing', subtitle: 'Packed & dispatched', icon: Truck },
  { key: 'ORDER_RECEIVED', label: 'Order Received', subtitle: 'Delivered to buyer', icon: PackageCheck },
];

function getStepIndex(status: string, fulfillment?: FulfillmentStatus): number {
  if (status === 'FAILED' || status === 'MANUAL_REVIEW' || status === 'CANCELLED') {
    return 0;
  }
  if (fulfillment === 'ORDER_RECEIVED') return 3;
  if (fulfillment === 'SHIPMENT_PROCESSING') return 2;
  if (status === 'CONFIRMED' || fulfillment === 'SELLER_CONFIRMED') return 1;
  return 0;
}

export function OrderTrackingPage() {
  const { id } = useParams();

  const orderQuery = useQuery({
    queryKey: ['order-status', id],
    queryFn: () => api.getOrder(id!).then((r) => r.data),
    enabled: Boolean(id),
    refetchInterval: (query) => {
      const status = query.state.data?.status;
      if (!status || status === 'PENDING' || status === 'PROCESSING') {
        return 2000;
      }
      return false;
    },
  });

  const order = orderQuery.data;
  if (orderQuery.isLoading) {
    return <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-slate-500">Loading order details...</div>;
  }
  if (!order) {
    return <div className="mx-auto max-w-4xl px-4 py-16 text-center text-sm text-rose-600">Order not found.</div>;
  }

  const isFailed = order.status === 'FAILED' || order.status === 'MANUAL_REVIEW' || order.status === 'CANCELLED';
  const isInFlight = order.status === 'PENDING' || order.status === 'PROCESSING';
  const currentStepIdx = getStepIndex(order.status, order.fulfillment_status);

  const headline = isFailed
    ? 'Order Could Not Be Confirmed'
    : order.fulfillment_status === 'ORDER_RECEIVED'
      ? 'Order Delivered & Received'
      : order.fulfillment_status === 'SHIPMENT_PROCESSING'
        ? 'Shipment in Progress'
        : order.status === 'CONFIRMED'
          ? 'Order Confirmed & Tax Invoice Ready'
          : 'Confirming Order with Seller...';

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6 space-y-6">
      <Link to="/account" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to My Orders
      </Link>

      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            {isFailed ? (
              <AlertTriangle className="mt-0.5 h-7 w-7 text-rose-600" />
            ) : isInFlight ? (
              <Clock className="mt-0.5 h-7 w-7 animate-spin text-indigo-600" />
            ) : (
              <CheckCircle2 className="mt-0.5 h-7 w-7 text-emerald-600" />
            )}
            <div>
              <h1 className="text-xl font-bold text-slate-900">{headline}</h1>
              <p className="mt-1 text-xs text-slate-500">
                Order ID: <span className="font-mono text-slate-700">{order.id}</span>
                {order.invoice_number && (
                  <>
                    {' '}• Invoice: <span className="font-mono font-semibold text-emerald-700">{order.invoice_number}</span>
                  </>
                )}
              </p>
            </div>
          </div>

          {order.status === 'CONFIRMED' && (
            <button
              type="button"
              onClick={() => {
                api.downloadInvoicePdf(order.id).catch((err) => {
                  alert(err instanceof Error ? err.message : 'Failed to download PDF');
                });
              }}
              className="inline-flex items-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              <FileDown className="h-4 w-4" />
              Download GST Invoice PDF
            </button>
          )}
        </div>

        {/* 4-Step Commercial Order Timeline */}
        {!isFailed && (
          <div className="rounded-2xl border border-slate-100 bg-slate-50 p-5">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
              {TIMELINE_STEPS.map((step, idx) => {
                const Icon = step.icon;
                const completed = idx <= currentStepIdx && (!isInFlight || idx === 0);
                const active = (isInFlight && idx === 1) || (!isInFlight && idx === currentStepIdx);
                return (
                  <div key={step.key} className="relative flex flex-col items-start sm:items-center sm:text-center">
                    <div
                      className={`flex h-10 w-10 items-center justify-center rounded-full border-2 transition ${
                        completed
                          ? 'border-emerald-600 bg-emerald-600 text-white'
                          : active
                            ? 'border-indigo-600 bg-indigo-50 text-indigo-600'
                            : 'border-slate-300 bg-white text-slate-400'
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    <p
                      className={`mt-2 text-xs font-bold ${
                        completed ? 'text-emerald-800' : active ? 'text-indigo-700' : 'text-slate-400'
                      }`}
                    >
                      {step.label}
                    </p>
                    <p className="text-[11px] text-slate-500">{step.subtitle}</p>
                  </div>
                );
              })}
            </div>
          </div>
        )}

        {order.failure_reason && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 p-4 text-xs text-rose-800">
            <strong>Status Update:</strong> {order.failure_reason}
          </div>
        )}

        {/* Shipping & Payment Info */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs space-y-1">
            <p className="font-bold uppercase tracking-wide text-slate-500">Delivery Address</p>
            {order.shipping_address_json ? (
              <>
                <p className="font-semibold text-slate-900">{order.shipping_address_json.full_name}</p>
                <p className="text-slate-600">{order.shipping_address_json.address_line1}</p>
                <p className="text-slate-600">
                  {order.shipping_address_json.city}, State {order.shipping_state_code} — {order.shipping_address_json.pincode}
                </p>
                <p className="text-slate-500">{order.shipping_address_json.phone}</p>
              </>
            ) : (
              <p className="text-slate-600">Delivery State Code: {order.shipping_state_code}</p>
            )}
          </div>

          <div className="rounded-xl border border-slate-100 bg-slate-50 p-4 text-xs space-y-1">
            <p className="font-bold uppercase tracking-wide text-slate-500">Billing & Payment</p>
            <p className="text-slate-700">
              Payment Method: <strong className="text-slate-900">{order.payment_method || 'UPI'}</strong>
            </p>
            <p className="text-slate-700">
              Taxable Subtotal: <strong className="text-slate-900">₹{Number(order.subtotal).toLocaleString('en-IN')}</strong>
            </p>
            {order.buyer_gstin && (
              <p className="text-slate-700">
                B2B GSTIN: <span className="font-mono font-semibold text-indigo-700">{order.buyer_gstin}</span>
              </p>
            )}
          </div>
        </div>

        {/* Ordered Items */}
        <div className="divide-y divide-slate-100 border-t border-slate-100 text-sm">
          {(order.items ?? []).map((item) => (
            <div key={item.id} className="flex justify-between py-3">
              <div>
                <p className="font-mono text-xs font-bold text-slate-800">{item.sku}</p>
                <p className="text-xs text-slate-500">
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
  );
}
