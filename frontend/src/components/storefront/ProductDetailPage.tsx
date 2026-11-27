import { useState } from 'react';
import { useNavigate, useParams, Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { ShoppingCart, Zap, ShieldCheck, ArrowLeft } from 'lucide-react';
import { api } from '../../api';
import { useCart } from '../../context/CartContext';

export function ProductDetailPage() {
  const { slug } = useParams();
  const navigate = useNavigate();
  const { addItem } = useCart();

  const [selectedImageIdx, setSelectedImageIdx] = useState(0);
  const [qty, setQty] = useState(1);
  const [activeTab, setActiveTab] = useState<'desc' | 'specs' | 'shipping'>('desc');

  const productQuery = useQuery({
    queryKey: ['product', slug],
    queryFn: () => api.getProduct(slug!).then((r) => r.data),
    enabled: Boolean(slug),
  });

  const product = productQuery.data;
  if (productQuery.isLoading) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-slate-500">Loading product...</div>;
  }
  if (!product) {
    return <div className="mx-auto max-w-6xl px-4 py-16 text-center text-sm text-rose-600">Product not found.</div>;
  }

  const gallery = product.images && product.images.length > 0
    ? product.images
    : product.primary_image_url
      ? [{ id: 0, url: product.primary_image_url }]
      : [];
  const activeUrl = gallery[selectedImageIdx]?.url ?? null;
  const selling = Number(product.selling_price ?? product.base_price);
  const mrp = Number(product.mrp ?? selling);
  const outOfStock = product.display_stock <= 0;

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6 space-y-8">
      <Link to="/shop" className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-600 hover:text-indigo-600">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to Catalogue
      </Link>

      <div className="grid grid-cols-1 gap-8 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm lg:grid-cols-2">
        {/* Media Gallery */}
        <div className="space-y-3">
          <div className="aspect-[4/3] overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            {activeUrl ? (
              <img src={activeUrl} alt={product.name} className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full items-center justify-center font-mono text-sm text-slate-400">
                {product.sku}
              </div>
            )}
          </div>
          {gallery.length > 1 && (
            <div className="flex gap-2 overflow-x-auto">
              {gallery.map((img, idx) => (
                <button
                  key={img.id}
                  type="button"
                  onClick={() => setSelectedImageIdx(idx)}
                  className={`h-16 w-20 shrink-0 overflow-hidden rounded-lg border-2 ${
                    selectedImageIdx === idx ? 'border-indigo-600' : 'border-slate-200'
                  }`}
                >
                  <img src={img.url} alt="" className="h-full w-full object-cover" />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Buy Box */}
        <div className="flex flex-col justify-between space-y-5">
          <div className="space-y-3">
            <div className="flex flex-wrap items-center gap-2 text-xs">
              <span className="font-bold uppercase text-indigo-600">{product.brand}</span>
              <span className="text-slate-300">•</span>
              <span className="font-mono text-slate-500">SKU: {product.sku}</span>
              <span className="text-slate-300">•</span>
              <span className="font-mono text-slate-500">HSN: {product.hsn_code}</span>
            </div>

            <h1 className="text-2xl font-extrabold text-slate-900">{product.name}</h1>
            {product.short_description && (
              <p className="text-sm text-slate-600">{product.short_description}</p>
            )}

            <div className="rounded-xl bg-slate-50 p-4">
              <div className="flex items-baseline gap-3">
                <span className="text-3xl font-extrabold text-slate-900">
                  ₹{selling.toLocaleString('en-IN')}
                </span>
                {mrp > selling && (
                  <>
                    <span className="text-base text-slate-400 line-through">
                      ₹{mrp.toLocaleString('en-IN')}
                    </span>
                    <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-xs font-bold text-emerald-800">
                      Save {product.discount_percent}%
                    </span>
                  </>
                )}
              </div>
              <p className="mt-1 text-xs font-medium text-indigo-700">
                GST Slab: {Number(product.gst_rate)}% ({product.tax_inclusive ? 'Price Inclusive of GST' : 'Exclusive of GST — calculated by Buyer State at Checkout'})
              </p>
            </div>

            <div className="flex items-center gap-3 text-sm">
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${
                  outOfStock
                    ? 'bg-rose-100 text-rose-800'
                    : product.display_stock <= product.low_stock_threshold
                      ? 'bg-amber-100 text-amber-800'
                      : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {outOfStock
                  ? 'Out of Stock'
                  : product.display_stock <= product.low_stock_threshold
                    ? `Only ${product.display_stock} ${product.unit} left`
                    : `In Stock (${product.display_stock} ${product.unit})`}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                <ShieldCheck className="h-4 w-4 text-emerald-600" /> B2B GST Input Credit Eligible
              </span>
            </div>
          </div>

          <div className="space-y-3 border-t border-slate-100 pt-4">
            <div className="flex items-center gap-3">
              <span className="text-xs font-semibold text-slate-700">Quantity:</span>
              <div className="inline-flex items-center rounded-lg border border-slate-300">
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.max(1, q - 1))}
                  className="px-3 py-1.5 text-sm font-bold"
                >
                  -
                </button>
                <span className="w-10 text-center text-sm font-bold">{qty}</span>
                <button
                  type="button"
                  onClick={() => setQty((q) => Math.min(Math.max(1, product.display_stock), q + 1))}
                  className="px-3 py-1.5 text-sm font-bold"
                >
                  +
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => addItem(product, qty, true)}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-900 bg-white py-3 text-sm font-bold text-slate-900 hover:bg-slate-50 disabled:opacity-40"
              >
                <ShoppingCart className="h-4 w-4" /> Add to Cart
              </button>
              <button
                type="button"
                disabled={outOfStock}
                onClick={() => {
                  addItem(product, qty, false);
                  navigate('/checkout');
                }}
                className="inline-flex items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white hover:bg-indigo-700 disabled:opacity-40"
              >
                <Zap className="h-4 w-4" /> Buy Now
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Tabbed Details */}
      <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-4 flex gap-4 border-b border-slate-200">
          {([
            ['desc', 'Description'],
            ['specs', 'Technical Specifications'],
            ['shipping', 'Shipping & Dimensions'],
          ] as const).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key)}
              className={`pb-3 text-sm font-bold transition ${
                activeTab === key
                  ? 'border-b-2 border-indigo-600 text-indigo-600'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              {label}
            </button>
          ))}
        </div>

        {activeTab === 'desc' && (
          <p className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
            {product.description || product.short_description || 'No additional description available.'}
          </p>
        )}

        {activeTab === 'specs' && (
          <div className="overflow-hidden rounded-xl border border-slate-200">
            <table className="w-full text-left text-sm">
              <tbody className="divide-y divide-slate-100">
                {Object.entries(product.attributes_json ?? {}).map(([k, v]) => (
                  <tr key={k}>
                    <th className="w-1/3 bg-slate-50 px-4 py-2.5 text-xs font-semibold text-slate-600">{k}</th>
                    <td className="px-4 py-2.5 text-xs font-medium text-slate-900">{v}</td>
                  </tr>
                ))}
                {Object.keys(product.attributes_json ?? {}).length === 0 && (
                  <tr>
                    <td className="p-4 text-xs text-slate-400">No specifications listed.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}

        {activeTab === 'shipping' && (
          <div className="grid grid-cols-2 gap-4 text-sm sm:grid-cols-4">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs text-slate-500">Weight</p>
              <p className="font-bold text-slate-900">{product.weight_kg ? `${product.weight_kg} kg` : 'Standard'}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs text-slate-500">Dimensions (L×W×H)</p>
              <p className="font-bold text-slate-900">
                {product.dimensions_json
                  ? `${product.dimensions_json.length ?? 0} × ${product.dimensions_json.width ?? 0} × ${product.dimensions_json.height ?? 0} cm`
                  : 'Standard Box'}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs text-slate-500">Unit</p>
              <p className="font-bold text-slate-900">{product.unit}</p>
            </div>
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-xs text-slate-500">HSN Code</p>
              <p className="font-mono font-bold text-slate-900">{product.hsn_code}</p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
