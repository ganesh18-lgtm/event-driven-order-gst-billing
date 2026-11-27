import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Download, FileSpreadsheet } from 'lucide-react';
import { api } from '../../api';

export function AdminGstReportsTab() {
  const [month, setMonth] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');

  const reportQuery = useQuery({
    queryKey: ['gst-detailed', month, from, to],
    queryFn: () => api.getGstDetailed({ month: month || undefined, from: from || undefined, to: to || undefined }).then((r) => r.data),
  });

  const data = reportQuery.data;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">GSTR-1 Style Reports & HSN Ledger</h1>
          <p className="text-sm text-slate-500">
            B2B vs B2C invoice breakdown, HSN-wise tax summary, and CSV export from .NET billing_db
          </p>
        </div>

        <button
          type="button"
          onClick={() => api.downloadGstCsv({ month: month || undefined, from: from || undefined, to: to || undefined })}
          className="inline-flex items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-700"
        >
          <Download className="h-4 w-4" />
          Export CSV
        </button>
      </div>

      {/* Filters */}
      <div className="flex flex-wrap items-end gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">Filter by Month</label>
          <input
            type="month"
            value={month}
            onChange={(e) => {
              setMonth(e.target.value);
              setFrom('');
              setTo('');
            }}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">From Date</label>
          <input
            type="date"
            value={from}
            onChange={(e) => {
              setFrom(e.target.value);
              setMonth('');
            }}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
        <div>
          <label className="mb-1 block text-xs font-semibold text-slate-700">To Date</label>
          <input
            type="date"
            value={to}
            onChange={(e) => {
              setTo(e.target.value);
              setMonth('');
            }}
            className="rounded-lg border border-slate-300 px-3 py-1.5 text-sm"
          />
        </div>
        {(month || from || to) && (
          <button
            type="button"
            onClick={() => {
              setMonth('');
              setFrom('');
              setTo('');
            }}
            className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600"
          >
            Clear Filters
          </button>
        )}
      </div>

      {/* B2B vs B2C Summary */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        <div className="rounded-xl border border-indigo-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-indigo-900">B2B Supplies (Registered GSTIN)</h2>
            <span className="rounded-full bg-indigo-100 px-2.5 py-0.5 text-xs font-bold text-indigo-800">
              {data?.b2b.invoice_count ?? 0} Invoices
            </span>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2 text-xs">
            <div>
              <p className="text-slate-500">Taxable</p>
              <p className="font-bold">₹{(data?.b2b.taxable_amount ?? 0).toLocaleString('en-IN')}</p>
            </div>
            <div>
              <p className="text-slate-500">CGST</p>
              <p className="font-bold">₹{(data?.b2b.cgst ?? 0).toLocaleString('en-IN')}</p>
            </div>
            <div>
              <p className="text-slate-500">SGST</p>
              <p className="font-bold">₹{(data?.b2b.sgst ?? 0).toLocaleString('en-IN')}</p>
            </div>
            <div>
              <p className="text-slate-500">IGST</p>
              <p className="font-bold">₹{(data?.b2b.igst ?? 0).toLocaleString('en-IN')}</p>
            </div>
          </div>
        </div>

        <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-bold text-slate-900">B2C Supplies (Unregistered Buyers)</h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700">
              {data?.b2c.invoice_count ?? 0} Invoices
            </span>
          </div>
          <div className="mt-3 grid grid-cols-4 gap-2 text-xs">
            <div>
              <p className="text-slate-500">Taxable</p>
              <p className="font-bold">₹{(data?.b2c.taxable_amount ?? 0).toLocaleString('en-IN')}</p>
            </div>
            <div>
              <p className="text-slate-500">CGST</p>
              <p className="font-bold">₹{(data?.b2c.cgst ?? 0).toLocaleString('en-IN')}</p>
            </div>
            <div>
              <p className="text-slate-500">SGST</p>
              <p className="font-bold">₹{(data?.b2c.sgst ?? 0).toLocaleString('en-IN')}</p>
            </div>
            <div>
              <p className="text-slate-500">IGST</p>
              <p className="font-bold">₹{(data?.b2c.igst ?? 0).toLocaleString('en-IN')}</p>
            </div>
          </div>
        </div>
      </div>

      {/* HSN-Wise Tax Summary Table */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <FileSpreadsheet className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-bold text-slate-900">HSN-Wise Tax Summary</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="py-2 pr-4">HSN Code</th>
                <th className="py-2 pr-4">Total Qty</th>
                <th className="py-2 pr-4">Taxable Value</th>
                <th className="py-2 pr-4">CGST</th>
                <th className="py-2 pr-4">SGST</th>
                <th className="py-2 pr-4">IGST</th>
                <th className="py-2">Grand Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.hsn_summary ?? []).map((row) => (
                <tr key={row.hsn_code}>
                  <td className="py-2.5 pr-4 font-mono font-bold text-indigo-700">{row.hsn_code}</td>
                  <td className="py-2.5 pr-4">{row.total_qty}</td>
                  <td className="py-2.5 pr-4">₹{row.taxable_amount.toFixed(2)}</td>
                  <td className="py-2.5 pr-4">₹{row.cgst.toFixed(2)}</td>
                  <td className="py-2.5 pr-4">₹{row.sgst.toFixed(2)}</td>
                  <td className="py-2.5 pr-4">₹{row.igst.toFixed(2)}</td>
                  <td className="py-2.5 font-semibold">₹{row.grand_total.toFixed(2)}</td>
                </tr>
              ))}
              {(data?.hsn_summary ?? []).length === 0 && (
                <tr>
                  <td colSpan={7} className="py-6 text-center text-xs text-slate-400">
                    No invoices in selected period.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invoice Register */}
      <div className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="mb-3 text-base font-bold text-slate-900">Invoice Register</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 uppercase text-slate-500">
                <th className="py-2 pr-3">Invoice #</th>
                <th className="py-2 pr-3">Type</th>
                <th className="py-2 pr-3">Buyer</th>
                <th className="py-2 pr-3">GSTIN</th>
                <th className="py-2 pr-3">State</th>
                <th className="py-2 pr-3">Taxable</th>
                <th className="py-2 pr-3">Total Tax</th>
                <th className="py-2">Grand Total</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {(data?.invoices ?? []).map((inv) => (
                <tr key={inv.invoice_number}>
                  <td className="py-2 pr-3 font-mono font-semibold">{inv.invoice_number}</td>
                  <td className="py-2 pr-3">
                    <span className={`rounded px-1.5 py-0.5 font-semibold ${inv.is_b2b ? 'bg-indigo-100 text-indigo-700' : 'bg-slate-100 text-slate-600'}`}>
                      {inv.is_b2b ? 'B2B' : 'B2C'}
                    </span>
                  </td>
                  <td className="py-2 pr-3">{inv.buyer_name}</td>
                  <td className="py-2 pr-3 font-mono">{inv.buyer_gstin ?? '—'}</td>
                  <td className="py-2 pr-3">{inv.buyer_state_code}</td>
                  <td className="py-2 pr-3">₹{inv.taxable_amount.toFixed(2)}</td>
                  <td className="py-2 pr-3">₹{(inv.cgst + inv.sgst + inv.igst).toFixed(2)}</td>
                  <td className="py-2 font-bold">₹{inv.grand_total.toFixed(2)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
