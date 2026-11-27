import { useMemo, useState, type FormEvent } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { MapPin, Building2, CreditCard, Plus } from 'lucide-react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { EXPORT_STATE_CODE, INDIAN_STATE_CODES, SELLER_STATE_CODE } from '../../types';

export function CheckoutPage() {
  const { user } = useAuth();
  const { items, clearCart } = useCart();
  const navigate = useNavigate();
  const queryClient = useQueryClient();

  const [selectedAddressId, setSelectedAddressId] = useState<number | 'new'>('new');
  const [newFullName, setNewFullName] = useState(user?.name ?? '');
  const [newPhone, setNewPhone] = useState('+91 98400 00000');
  const [newLine1, setNewLine1] = useState('');
  const [newCity, setNewCity] = useState('');
  const [newStateCode, setNewStateCode] = useState(user?.state_code ?? '33');
  const [newPincode, setNewPincode] = useState('600001');

  const [needB2b, setNeedB2b] = useState(Boolean(user?.gstin));
  const [buyerGstin, setBuyerGstin] = useState(user?.gstin ?? '');
  const [paymentMethod, setPaymentMethod] = useState<'UPI' | 'CARD' | 'NETBANKING' | 'COD'>('UPI');
  const [error, setError] = useState<string | null>(null);

  const addressesQuery = useQuery({
    queryKey: ['addresses'],
    queryFn: () => api.listAddresses().then((r) => r.data),
    enabled: Boolean(user),
  });

  const addresses = addressesQuery.data ?? [];
  const activeAddress =
    selectedAddressId !== 'new'
      ? addresses.find((a) => a.id === selectedAddressId)
      : addresses.find((a) => a.is_default) ?? null;

  const effectiveStateCode =
    selectedAddressId === 'new' && newLine1.trim()
      ? newStateCode
      : activeAddress?.state_code ?? newStateCode;

  const isExport = effectiveStateCode === EXPORT_STATE_CODE;
  const isIntraState = !isExport && effectiveStateCode === SELLER_STATE_CODE;

  const summary = useMemo(() => {
    let taxable = 0;
    let totalTax = 0;
    for (const line of items) {
      const lineTaxable = Number(line.product.base_price) * line.quantity;
      const lineTax = isExport ? 0 : lineTaxable * (Number(line.product.gst_rate) / 100);
      taxable += lineTaxable;
      totalTax += lineTax;
    }
    const cgst = isIntraState ? totalTax / 2 : 0;
    const sgst = isIntraState ? totalTax / 2 : 0;
    const igst = isExport || isIntraState ? 0 : totalTax;
    return { taxable, cgst, sgst, igst, grandTotal: taxable + totalTax };
  }, [items, isIntraState, isExport]);

  const placeOrderMutation = useMutation({
    mutationFn: async () => {
      let addressId: number | undefined = activeAddress?.id;
      let shippingSnapshot: Record<string, unknown> | undefined;

      if (selectedAddressId === 'new' && newLine1.trim()) {
        const created = await api.createAddress({
          full_name: newFullName,
          phone: newPhone,
          address_line1: newLine1,
          address_line2: null,
          city: newCity || 'Chennai',
          state_code: newStateCode,
          pincode: newPincode,
          is_default: addresses.length === 0,
        });
        addressId = created.data.id;
        shippingSnapshot = { ...created.data };
      }

      return api.placeOrder({
        shipping_state_code: effectiveStateCode,
        address_id: addressId,
        shipping_address: shippingSnapshot,
        buyer_gstin: needB2b && buyerGstin.trim() ? buyerGstin.trim().toUpperCase() : null,
        payment_method: paymentMethod,
        items: items.map((c) => ({ sku: c.product.sku, quantity: c.quantity })),
      });
    },
    onSuccess: (res) => {
      clearCart();
      queryClient.invalidateQueries({ queryKey: ['addresses'] });
      queryClient.invalidateQueries({ queryKey: ['customer-orders'] });
      navigate(`/orders/${res.data.id}`);
    },
    onError: (err) => setError(err instanceof Error ? err.message : 'Checkout failed'),
  });

  if (!user) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h2 className="text-xl font-bold text-slate-900">Sign in to complete checkout</h2>
        <p className="mt-2 text-sm text-slate-500">Your cart items are saved safely in your browser.</p>
        <Link
          to="/auth?redirect=/checkout"
          className="mt-5 inline-block rounded-xl bg-indigo-600 px-6 py-3 text-sm font-bold text-white"
        >
          Sign In / Create Account
        </Link>
      </div>
    );
  }

  if (items.length === 0) {
    return (
      <div className="mx-auto max-w-lg px-4 py-16 text-center">
        <h2 className="text-xl font-bold text-slate-900">Your cart is empty</h2>
        <Link to="/shop" className="mt-4 inline-block rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-bold text-white">
          Continue Shopping
        </Link>
      </div>
    );
  }

  function handleCheckout(e: FormEvent) {
    e.preventDefault();
    setError(null);
    placeOrderMutation.mutate();
  }

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <h1 className="mb-6 text-2xl font-bold text-slate-900">Secure GST Checkout</h1>

      {error && (
        <div className="mb-5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      <form onSubmit={handleCheckout} className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {/* Step 1: Shipping Address */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
            <div className="flex items-center gap-2">
              <MapPin className="h-5 w-5 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">1. Shipping & Billing Address</h2>
            </div>

            {addresses.length > 0 && (
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {addresses.map((addr) => {
                  const isSelected = activeAddress?.id === addr.id && selectedAddressId !== 'new';
                  return (
                    <button
                      key={addr.id}
                      type="button"
                      onClick={() => setSelectedAddressId(addr.id)}
                      className={`rounded-xl border p-3.5 text-left text-xs transition ${
                        isSelected ? 'border-indigo-600 bg-indigo-50/50 ring-1 ring-indigo-600' : 'border-slate-200 hover:border-slate-300'
                      }`}
                    >
                      <p className="font-bold text-slate-900">{addr.full_name}</p>
                      <p className="mt-1 text-slate-600">{addr.address_line1}</p>
                      <p className="text-slate-600">
                        {addr.city}, State {addr.state_code} — {addr.pincode}
                      </p>
                      <p className="mt-1 text-slate-500">{addr.phone}</p>
                    </button>
                  );
                })}
                <button
                  type="button"
                  onClick={() => setSelectedAddressId('new')}
                  className={`flex items-center justify-center gap-2 rounded-xl border border-dashed p-3.5 text-xs font-semibold ${
                    selectedAddressId === 'new' ? 'border-indigo-600 bg-indigo-50 text-indigo-700' : 'border-slate-300 text-slate-600'
                  }`}
                >
                  <Plus className="h-4 w-4" /> Use / Save New Address
                </button>
              </div>
            )}

            {(selectedAddressId === 'new' || addresses.length === 0) && (
              <div className="grid grid-cols-1 gap-3 pt-2 sm:grid-cols-2">
                <input
                  value={newFullName}
                  onChange={(e) => setNewFullName(e.target.value)}
                  placeholder="Full Name"
                  required={!activeAddress}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  value={newPhone}
                  onChange={(e) => setNewPhone(e.target.value)}
                  placeholder="Phone"
                  required={!activeAddress}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  value={newLine1}
                  onChange={(e) => setNewLine1(e.target.value)}
                  placeholder="Address Line 1"
                  required={!activeAddress}
                  className="sm:col-span-2 rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <input
                  value={newCity}
                  onChange={(e) => setNewCity(e.target.value)}
                  placeholder="City"
                  required={!activeAddress}
                  className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                />
                <div className="grid grid-cols-2 gap-2">
                  <select
                    value={newStateCode}
                    onChange={(e) => setNewStateCode(e.target.value)}
                    className="rounded-lg border border-slate-300 px-2 py-2 text-sm"
                  >
                    {INDIAN_STATE_CODES.map((s) => (
                      <option key={s.code} value={s.code}>
                        {s.name}
                      </option>
                    ))}
                  </select>
                  <input
                    value={newPincode}
                    onChange={(e) => setNewPincode(e.target.value)}
                    placeholder="Pincode"
                    className="rounded-lg border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}
          </section>

          {/* Step 2: B2B GSTIN */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Building2 className="h-5 w-5 text-indigo-600" />
                <h2 className="text-base font-bold text-slate-900">2. B2B GST Invoice (Optional)</h2>
              </div>
              <label className="inline-flex items-center gap-2 text-xs font-semibold text-slate-700">
                <input
                  type="checkbox"
                  checked={needB2b}
                  onChange={(e) => setNeedB2b(e.target.checked)}
                  className="rounded border-slate-300"
                />
                I need a B2B GST Invoice
              </label>
            </div>
            {needB2b && (
              <div>
                <label className="mb-1 block text-xs font-semibold text-slate-700">15-Digit Buyer GSTIN</label>
                <input
                  maxLength={15}
                  value={buyerGstin}
                  onChange={(e) => setBuyerGstin(e.target.value.toUpperCase())}
                  placeholder="33AAACP1234A1Z2"
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 font-mono text-sm uppercase"
                />
              </div>
            )}
          </section>

          {/* Step 3: Payment Method */}
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-3">
            <div className="flex items-center gap-2">
              <CreditCard className="h-5 w-5 text-indigo-600" />
              <h2 className="text-base font-bold text-slate-900">3. Payment Method (Simulated)</h2>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
              {(['UPI', 'CARD', 'NETBANKING', 'COD'] as const).map((pm) => (
                <button
                  key={pm}
                  type="button"
                  onClick={() => setPaymentMethod(pm)}
                  className={`rounded-xl border py-2.5 text-xs font-bold ${
                    paymentMethod === pm
                      ? 'border-indigo-600 bg-indigo-50 text-indigo-700'
                      : 'border-slate-200 text-slate-600'
                  }`}
                >
                  {pm}
                </button>
              ))}
            </div>
          </section>
        </div>

        {/* Live GST Order Summary */}
        <aside className="h-fit rounded-2xl border border-slate-200 bg-white p-6 shadow-sm space-y-4">
          <h2 className="text-base font-bold text-slate-900">Order & GST Summary</h2>
          <p className="rounded-lg bg-indigo-50 px-3 py-2 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
            Destination State {effectiveStateCode} •{' '}
            {isExport
              ? 'International Export (0% Zero-Rated LUT)'
              : isIntraState
                ? 'Intra-State (CGST + SGST)'
                : 'Inter-State (IGST)'}
          </p>

          <div className="divide-y divide-slate-100 text-xs">
            {items.map((line) => (
              <div key={line.product.sku} className="flex justify-between py-2">
                <span className="truncate pr-2 text-slate-700">
                  {line.product.name} × {line.quantity}
                </span>
                <span className="font-semibold">
                  ₹{(Number(line.product.base_price) * line.quantity).toFixed(2)}
                </span>
              </div>
            ))}
          </div>

          <div className="space-y-1.5 border-t border-slate-200 pt-3 text-xs">
            <div className="flex justify-between text-slate-600">
              <span>Taxable Value</span>
              <span>₹{summary.taxable.toFixed(2)}</span>
            </div>
            {isExport ? (
              <div className="flex justify-between text-slate-600">
                <span>Export IGST (Zero-Rated LUT)</span>
                <span>₹0.00</span>
              </div>
            ) : isIntraState ? (
              <>
                <div className="flex justify-between text-slate-600">
                  <span>CGST</span>
                  <span>₹{summary.cgst.toFixed(2)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>SGST</span>
                  <span>₹{summary.sgst.toFixed(2)}</span>
                </div>
              </>
            ) : (
              <div className="flex justify-between text-slate-600">
                <span>IGST</span>
                <span>₹{summary.igst.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between border-t border-slate-200 pt-2 text-base font-extrabold text-slate-900">
              <span>Grand Total</span>
              <span>₹{summary.grandTotal.toFixed(2)}</span>
            </div>
          </div>

          <button
            type="submit"
            disabled={placeOrderMutation.isPending}
            className="w-full rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700 disabled:opacity-50"
          >
            {placeOrderMutation.isPending ? 'Placing Order...' : 'Place Order'}
          </button>
        </aside>
      </form>
    </div>
  );
}
