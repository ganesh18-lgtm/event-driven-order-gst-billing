import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  CartesianGrid,
  Legend,
} from 'recharts';
import { AlertTriangle, ArrowRight, IndianRupee, Boxes, ShoppingBag, Globe2 } from 'lucide-react';
import { api } from '../../api';
import type { DashboardGranularity } from '../../types';
import { StatusBadge } from '../StatusBadge';

const STATUS_COLORS: Record<string, string> = {
  CONFIRMED: '#10b981',
  PENDING: '#f59e0b',
  PROCESSING: '#0ea5e9',
  FAILED: '#ef4444',
  MANUAL_REVIEW: '#a855f7',
  CANCELLED: '#64748b',
};

function formatCompactInr(val: number): string {
  if (val >= 100000) return `₹${(val / 100000).toFixed(1)}L`;
  if (val >= 1000) return `₹${(val / 1000).toFixed(0)}k`;
  return `₹${val}`;
}

export function AdminDashboardTab() {
  const [granularity, setGranularity] = useState<DashboardGranularity>('day');

  const ordersQuery = useQuery({
    queryKey: ['admin-dashboard-orders'],
    queryFn: () => api.getAdminDashboardOrders().then((r) => r.data),
    refetchInterval: 8000,
  });

  const billingQuery = useQuery({
    queryKey: ['admin-dashboard-billing', granularity],
    queryFn: () => api.getBillingDashboard(granularity).then((r) => r.data),
    refetchInterval: 8000,
  });

  const ordersData = ordersQuery.data;
  const billingData = billingQuery.data;

  const gstSplitData = [
    { name: 'CGST', value: billingData?.all_time.cgst ?? 0 },
    { name: 'SGST', value: billingData?.all_time.sgst ?? 0 },
    { name: 'IGST', value: billingData?.all_time.igst ?? 0 },
  ];

  const statusPieData = Object.entries(ordersData?.status_counts ?? {})
    .filter(([, v]) => v > 0)
    .map(([name, value]) => ({ name, value }));

  const attentionCount =
    (ordersData?.status_counts.FAILED ?? 0) + (ordersData?.status_counts.MANUAL_REVIEW ?? 0);
  const lowStockCount = billingData?.low_stock_count ?? 0;

  const supplyMix = billingData?.supply_mix;
  const totalSupplyOrders =
    (supplyMix?.intra_state.count ?? 0) +
    (supplyMix?.inter_state.count ?? 0) +
    (supplyMix?.international.count ?? 0);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Operations & GST Command Center</h1>
          <p className="text-sm text-slate-500">
            Real-time order pipeline, multi-period revenue analytics, and GST compliance metrics
          </p>
        </div>
        <Link
          to="/admin/products/new"
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          + Add Commercial Product
        </Link>
      </div>

      {/* 6 KPI Cards */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">Gross Revenue (This Month)</span>
            <IndianRupee className="h-4 w-4 text-indigo-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            ₹{(billingData?.this_month.gross_revenue ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            All-time: ₹{(billingData?.all_time.gross_revenue ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-xs font-semibold uppercase text-slate-500">Taxable Value (All-Time)</span>
          <p className="mt-2 text-2xl font-bold text-slate-900">
            ₹{(billingData?.all_time.taxable_value ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            This month: ₹{(billingData?.this_month.taxable_value ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })} ({billingData?.this_month.invoice_count ?? 0} invoices)
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <span className="text-xs font-semibold uppercase text-slate-500">Total GST Collected (All-Time)</span>
          <p className="mt-2 text-2xl font-bold text-indigo-700 dark:text-indigo-400">
            ₹{(billingData?.all_time.total_gst ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}
          </p>
          <p className="mt-1 text-xs text-slate-500">
            CGST ₹{(billingData?.all_time.cgst ?? 0).toFixed(0)} • SGST ₹{(billingData?.all_time.sgst ?? 0).toFixed(0)} • IGST ₹{(billingData?.all_time.igst ?? 0).toFixed(0)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-500">Total Orders & Outcomes</span>
            <ShoppingBag className="h-4 w-4 text-emerald-600" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900">{ordersData?.total_orders ?? 0}</p>
          <p className="mt-1 text-xs text-slate-500">
            {ordersData?.status_counts.CONFIRMED ?? 0} Confirmed • {ordersData?.status_counts.CANCELLED ?? 0} Cancelled • {(ordersData?.status_counts.PENDING ?? 0) + (ordersData?.status_counts.PROCESSING ?? 0)} Active
          </p>
        </div>

        <Link
          to="/admin/orders"
          className={`rounded-xl border p-5 shadow-sm transition ${
            attentionCount > 0
              ? 'border-rose-300 bg-rose-50 hover:bg-rose-100/70 dark:border-rose-900 dark:bg-rose-950/40'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-600">Failed / Manual Review</span>
            <AlertTriangle className={`h-4 w-4 ${attentionCount > 0 ? 'text-rose-600' : 'text-slate-400'}`} />
          </div>
          <p className={`mt-2 text-2xl font-bold ${attentionCount > 0 ? 'text-rose-700 dark:text-rose-400' : 'text-slate-900'}`}>
            {attentionCount}
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-slate-600">
            Inspect & Retry Billing <ArrowRight className="h-3 w-3" />
          </p>
        </Link>

        <Link
          to="/admin/inventory"
          className={`rounded-xl border p-5 shadow-sm transition ${
            lowStockCount > 0
              ? 'border-amber-300 bg-amber-50 hover:bg-amber-100/70 dark:border-amber-900 dark:bg-amber-950/40'
              : 'border-slate-200 bg-white hover:border-slate-300'
          }`}
        >
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold uppercase text-slate-600">Low Stock SKUs</span>
            <Boxes className={`h-4 w-4 ${lowStockCount > 0 ? 'text-amber-600' : 'text-slate-400'}`} />
          </div>
          <p className={`mt-2 text-2xl font-bold ${lowStockCount > 0 ? 'text-amber-800 dark:text-amber-400' : 'text-slate-900'}`}>
            {lowStockCount}
          </p>
          <p className="mt-1 inline-flex items-center gap-1 text-xs font-medium text-slate-600">
            Manage Inventory <ArrowRight className="h-3 w-3" />
          </p>
        </Link>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2 flex flex-col justify-between">
          <div>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
              <div>
                <h2 className="text-sm font-bold text-slate-800">
                  Revenue & GST Trend ({granularity === 'day' ? 'Last 30 Days' : granularity === 'month' ? 'Last 12 Months' : '5-Year Growth'})
                </h2>
                <p className="text-xs text-slate-500">Gross Revenue vs. GST Tax Collected (INR)</p>
              </div>
              <div className="flex rounded-lg border border-slate-200 bg-slate-100 p-0.5 text-xs font-semibold">
                {([
                  ['day', 'By Date'],
                  ['month', 'By Month'],
                  ['year', 'By Year'],
                ] as const).map(([mode, label]) => (
                  <button
                    key={mode}
                    type="button"
                    onClick={() => setGranularity(mode)}
                    className={`rounded-md px-3 py-1 transition ${
                      granularity === mode
                        ? 'bg-white text-indigo-700 shadow-sm dark:bg-indigo-600 dark:text-white'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>

            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={billingData?.revenue_series ?? []}>
                  <defs>
                    <linearGradient id="revFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#4f46e5" stopOpacity={0.35} />
                      <stop offset="95%" stopColor="#4f46e5" stopOpacity={0.02} />
                    </linearGradient>
                    <linearGradient id="gstFill" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0.02} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#94a3b8" strokeOpacity={0.25} />
                  <XAxis dataKey="label" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 11 }} tickFormatter={formatCompactInr} />
                  <Tooltip
                    formatter={(value, name) => [
                      `₹${Number(value ?? 0).toLocaleString('en-IN', { minimumFractionDigits: 2 })}`,
                      String(name ?? ''),
                    ]}
                  />
                  <Legend wrapperStyle={{ fontSize: '12px' }} />
                  <Area
                    type="monotone"
                    dataKey="revenue"
                    name="Gross Revenue"
                    stroke="#4f46e5"
                    fill="url(#revFill)"
                    strokeWidth={2.5}
                  />
                  <Area
                    type="monotone"
                    dataKey="gst"
                    name="GST Collected"
                    stroke="#10b981"
                    fill="url(#gstFill)"
                    strokeWidth={2}
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Supply Geography Mix Strip */}
          {supplyMix && (
            <div className="mt-4 grid grid-cols-1 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-3">
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600">Intra-State (TN 33)</span>
                  <span className="font-mono font-bold text-indigo-600">
                    {totalSupplyOrders > 0 ? Math.round((supplyMix.intra_state.count / totalSupplyOrders) * 100) : 0}%
                  </span>
                </div>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  ₹{supplyMix.intra_state.revenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </p>
                <p className="text-[11px] text-slate-500">{supplyMix.intra_state.count} invoices (CGST+SGST)</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-slate-600">Inter-State (Domestic)</span>
                  <span className="font-mono font-bold text-sky-600">
                    {totalSupplyOrders > 0 ? Math.round((supplyMix.inter_state.count / totalSupplyOrders) * 100) : 0}%
                  </span>
                </div>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  ₹{supplyMix.inter_state.revenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </p>
                <p className="text-[11px] text-slate-500">{supplyMix.inter_state.count} invoices (IGST)</p>
              </div>
              <div className="rounded-lg bg-slate-50 p-3">
                <div className="flex items-center justify-between text-xs">
                  <span className="inline-flex items-center gap-1 font-semibold text-slate-600">
                    <Globe2 className="h-3.5 w-3.5 text-emerald-600" /> International Exports
                  </span>
                  <span className="font-mono font-bold text-emerald-600">
                    {totalSupplyOrders > 0 ? Math.round((supplyMix.international.count / totalSupplyOrders) * 100) : 0}%
                  </span>
                </div>
                <p className="mt-1 text-sm font-bold text-slate-900">
                  ₹{supplyMix.international.revenue.toLocaleString('en-IN', { maximumFractionDigits: 0 })}
                </p>
                <p className="text-[11px] text-slate-500">{supplyMix.international.count} invoices (Zero-Rated LUT)</p>
              </div>
            </div>
          )}
        </div>

        <div className="space-y-6">
          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-3 text-sm font-bold text-slate-800">GST Tax Split (All-Time)</h2>
            <div className="h-40">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={gstSplitData}>
                  <XAxis dataKey="name" tick={{ fontSize: 11 }} />
                  <YAxis tick={{ fontSize: 10 }} tickFormatter={formatCompactInr} />
                  <Tooltip formatter={(v) => `₹${Number(v ?? 0).toLocaleString('en-IN')}`} />
                  <Bar dataKey="value" fill="#4f46e5" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="mb-2 text-sm font-bold text-slate-800">Order Status Distribution</h2>
            <div className="h-44">
              {statusPieData.length === 0 ? (
                <div className="flex h-full items-center justify-center text-xs text-slate-400">No orders yet</div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie data={statusPieData} dataKey="value" nameKey="name" innerRadius={32} outerRadius={56} paddingAngle={2}>
                      {statusPieData.map((entry) => (
                        <Cell key={entry.name} fill={STATUS_COLORS[entry.name] ?? '#64748b'} />
                      ))}
                    </Pie>
                    <Tooltip />
                    <Legend wrapperStyle={{ fontSize: '11px' }} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Bottom Actionable Widgets */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800">Recent Orders</h2>
            <Link to="/admin/orders" className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
              View All
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Order</th>
                  <th className="py-2 pr-3">Customer</th>
                  <th className="py-2 pr-3">State</th>
                  <th className="py-2 pr-3">Subtotal</th>
                  <th className="py-2 pr-3">Status</th>
                  <th className="py-2">Invoice</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {(ordersData?.recent_orders ?? []).map((o) => (
                  <tr key={o.id}>
                    <td className="py-2.5 pr-3 font-mono">{o.id.slice(0, 8)}...</td>
                    <td className="py-2.5 pr-3">{o.user?.name ?? `User #${o.user_id}`}</td>
                    <td className="py-2.5 pr-3">{o.shipping_state_code === '96' ? 'INTL (96)' : o.shipping_state_code}</td>
                    <td className="py-2.5 pr-3 font-semibold">₹{Number(o.subtotal).toLocaleString('en-IN')}</td>
                    <td className="py-2.5 pr-3">
                      <StatusBadge status={o.status} />
                    </td>
                    <td className="py-2.5 font-mono">{o.invoice_number ?? '—'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-800">Needs Attention (DLQ)</h2>
            <Link to="/admin/orders" className="text-xs font-semibold text-rose-600 hover:underline">
              Open Monitor
            </Link>
          </div>
          {(ordersData?.attention_orders ?? []).length === 0 ? (
            <p className="py-8 text-center text-xs text-slate-400">All clear — no stuck or failed orders.</p>
          ) : (
            <div className="space-y-3">
              {ordersData!.attention_orders.map((o) => (
                <div key={o.id} className="rounded-lg border border-rose-200 bg-rose-50 p-3 text-xs dark:border-rose-900 dark:bg-rose-950/40">
                  <div className="flex items-center justify-between">
                    <span className="font-mono font-semibold text-slate-800">{o.id.slice(0, 8)}...</span>
                    <StatusBadge status={o.status} />
                  </div>
                  <p className="mt-1 truncate text-rose-700 dark:text-rose-400">{o.failure_reason ?? 'Billing interrupted'}</p>
                  <Link
                    to="/admin/orders"
                    className="mt-2 inline-block font-semibold text-indigo-700 hover:underline dark:text-indigo-400"
                  >
                    Jump to Retry →
                  </Link>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
