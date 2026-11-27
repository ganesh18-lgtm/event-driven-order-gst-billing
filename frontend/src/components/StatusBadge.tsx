import type { OrderStatus } from '../types';

const STATUS_STYLES: Record<OrderStatus, string> = {
  PENDING: 'bg-amber-100 text-amber-800 border-amber-200',
  PROCESSING: 'bg-sky-100 text-sky-800 border-sky-200',
  CONFIRMED: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  FAILED: 'bg-rose-100 text-rose-800 border-rose-200',
  CANCELLED: 'bg-slate-100 text-slate-700 border-slate-200',
  MANUAL_REVIEW: 'bg-purple-100 text-purple-800 border-purple-200',
};

export function StatusBadge({ status }: { status: OrderStatus }) {
  const pulse = status === 'PENDING' || status === 'PROCESSING';
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[status]}`}
    >
      {pulse && <span className="h-1.5 w-1.5 animate-ping rounded-full bg-current" />}
      {status}
    </span>
  );
}
