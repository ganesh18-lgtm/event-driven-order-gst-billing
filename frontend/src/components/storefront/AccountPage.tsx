import { useState, type FormEvent } from 'react';
import { Link, Navigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { FileDown, MapPin, Package, Trash2, UserCheck } from 'lucide-react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { INDIAN_STATE_CODES } from '../../types';
import { StatusBadge } from '../StatusBadge';

export function AccountPage() {
  const { user, updateUser } = useAuth();
  const queryClient = useQueryClient();
  const [tab, setTab] = useState<'orders' | 'addresses' | 'profile'>('orders');

  // Address form
  const [fullName, setFullName] = useState(user?.name ?? '');
  const [phone, setPhone] = useState('');
  const [line1, setLine1] = useState('');
  const [city, setCity] = useState('');
  const [stateCode, setStateCode] = useState(user?.state_code ?? '33');
  const [pincode, setPincode] = useState('');

  // Profile form
  const [profName, setProfName] = useState(user?.name ?? '');
  const [profState, setProfState] = useState(user?.state_code ?? '33');
  const [profGstin, setProfGstin] = useState(user?.gstin ?? '');
  const [msg, setMsg] = useState<string | null>(null);

  const ordersQuery = useQuery({
    queryKey: ['customer-orders'],
    queryFn: () => api.listOrders().then((r) => r.data),
    enabled: Boolean(user),
    refetchInterval: 5000,
  });

  const addressesQuery = useQuery({
    queryKey: ['addresses'],
    queryFn: () => api.listAddresses().then((r) => r.data),
    enabled: Boolean(user),
  });

  const addAddrMutation = useMutation({
    mutationFn: () =>
      api.createAddress({
        full_name: fullName,
        phone,
        address_line1: line1,
        address_line2: null,
        city,
        state_code: stateCode,
        pincode,
        is_default: true,
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['addresses'] });
      setLine1('');
      setCity('');
      setPincode('');
      setPhone('');
      setMsg('Address saved.');
    },
  });

  const deleteAddrMutation = useMutation({
    mutationFn: (id: number) => api.deleteAddress(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['addresses'] }),
  });

  const profileMutation = useMutation({
    mutationFn: () =>
      api.updateProfile({
        name: profName,
        state_code: profState,
        gstin: profGstin.trim() ? profGstin.trim().toUpperCase() : null,
      }),
    onSuccess: (updated) => {
      updateUser(updated);
      setMsg('Profile & GSTIN updated.');
    },
    onError: (err) => setMsg(err instanceof Error ? err.message : 'Update failed'),
  });

  if (!user) {
    return <Navigate to="/auth?redirect=/account" replace />;
  }

  return (
    <div className="mx-auto max-w-5xl px-4 py-8 sm:px-6 space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">My Account</h1>
          <p className="text-sm text-slate-500">{user.email} • State {user.state_code}</p>
        </div>

        <div className="flex gap-2 rounded-xl bg-white p-1 border border-slate-200">
          {([
            ['orders', 'My Orders', Package],
            ['addresses', 'Saved Addresses', MapPin],
            ['profile', 'Profile & GSTIN', UserCheck],
          ] as const).map(([key, label, Icon]) => (
            <button
              key={key}
              type="button"
              onClick={() => {
                setTab(key);
                setMsg(null);
              }}
              className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                tab === key ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              <Icon className="h-3.5 w-3.5" /> {label}
            </button>
          ))}
        </div>
      </div>

      {msg && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-2.5 text-sm text-indigo-800">
          {msg}
        </div>
      )}

      {tab === 'orders' && (
        <div className="space-y-4">
          {(ordersQuery.data ?? []).map((o) => (
            <div key={o.id} className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div>
                <div className="flex items-center gap-2.5">
                  <Link to={`/orders/${o.id}`} className="font-mono text-sm font-bold text-indigo-700 hover:underline">
                    Order #{o.id.slice(0, 8)}
                  </Link>
                  <StatusBadge status={o.status} />
                  {o.status === 'CONFIRMED' && o.fulfillment_status && (
                    <span className="rounded-full bg-indigo-50 px-2.5 py-0.5 text-[11px] font-semibold text-indigo-700">
                      {o.fulfillment_status.replace(/_/g, ' ')}
                    </span>
                  )}
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {new Date(o.created_at).toLocaleString()} • State {o.shipping_state_code} • Subtotal ₹{Number(o.subtotal).toLocaleString('en-IN')}
                </p>
                {o.failure_reason && <p className="mt-1 text-xs text-rose-600">{o.failure_reason}</p>}
              </div>

              <div className="flex items-center gap-2">
                <Link
                  to={`/orders/${o.id}`}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  Track Timeline
                </Link>
                {o.status === 'CONFIRMED' && (
                  <button
                    type="button"
                    onClick={() => api.downloadInvoicePdf(o.id).catch(() => setMsg('Could not download invoice PDF'))}
                    className="inline-flex items-center gap-1 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700"
                  >
                    <FileDown className="h-3.5 w-3.5" /> Invoice PDF
                  </button>
                )}
              </div>
            </div>
          ))}
          {(ordersQuery.data ?? []).length === 0 && (
            <div className="rounded-2xl border border-slate-200 bg-white p-10 text-center text-sm text-slate-400">
              No orders placed yet.
            </div>
          )}
        </div>
      )}

      {tab === 'addresses' && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          <div className="space-y-3">
            {(addressesQuery.data ?? []).map((addr) => (
              <div key={addr.id} className="flex items-start justify-between rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
                <div className="text-xs space-y-1">
                  <p className="font-bold text-slate-900">
                    {addr.full_name} {addr.is_default && <span className="ml-1 rounded bg-indigo-100 px-1.5 py-0.5 text-[10px] text-indigo-700">Default</span>}
                  </p>
                  <p className="text-slate-600">{addr.address_line1}</p>
                  <p className="text-slate-600">{addr.city}, State {addr.state_code} — {addr.pincode}</p>
                  <p className="text-slate-500">{addr.phone}</p>
                </div>
                <button
                  type="button"
                  onClick={() => deleteAddrMutation.mutate(addr.id)}
                  className="text-slate-400 hover:text-rose-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <form
            onSubmit={(e: FormEvent) => {
              e.preventDefault();
              addAddrMutation.mutate();
            }}
            className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm space-y-3 h-fit"
          >
            <h3 className="text-sm font-bold text-slate-900">Add New Address</h3>
            <input required value={fullName} onChange={(e) => setFullName(e.target.value)} placeholder="Full Name" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            <input required value={phone} onChange={(e) => setPhone(e.target.value)} placeholder="Phone" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            <input required value={line1} onChange={(e) => setLine1(e.target.value)} placeholder="Address Line 1" className="w-full rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            <div className="grid grid-cols-3 gap-2">
              <input required value={city} onChange={(e) => setCity(e.target.value)} placeholder="City" className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
              <select value={stateCode} onChange={(e) => setStateCode(e.target.value)} className="rounded-lg border border-slate-300 px-2 py-2 text-xs">
                {INDIAN_STATE_CODES.map((s) => (
                  <option key={s.code} value={s.code}>{s.name}</option>
                ))}
              </select>
              <input required value={pincode} onChange={(e) => setPincode(e.target.value)} placeholder="Pincode" className="rounded-lg border border-slate-300 px-3 py-2 text-xs" />
            </div>
            <button type="submit" className="w-full rounded-lg bg-indigo-600 py-2 text-xs font-bold text-white">
              Save Address
            </button>
          </form>
        </div>
      )}

      {tab === 'profile' && (
        <form
          onSubmit={(e: FormEvent) => {
            e.preventDefault();
            profileMutation.mutate();
          }}
          className="max-w-md rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4"
        >
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Name</label>
            <input value={profName} onChange={(e) => setProfName(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm" />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">Default State Code</label>
            <select value={profState} onChange={(e) => setProfState(e.target.value)} className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm">
              {INDIAN_STATE_CODES.map((s) => (
                <option key={s.code} value={s.code}>{s.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold text-slate-700">B2B GSTIN (15 characters)</label>
            <input maxLength={15} value={profGstin} onChange={(e) => setProfGstin(e.target.value.toUpperCase())} placeholder="33AAACP1234A1Z2" className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase" />
          </div>
          <button type="submit" disabled={profileMutation.isPending} className="rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white">
            Save Profile & GSTIN
          </button>
        </form>
      )}
    </div>
  );
}
