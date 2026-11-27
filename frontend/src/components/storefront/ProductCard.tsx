import { Link } from 'react-router-dom';
import { ShoppingCart } from 'lucide-react';
import { useCart } from '../../context/CartContext';
import type { Product } from '../../types';

export function ProductCard({ product }: { product: Product }) {
  const { addItem } = useCart();
  const selling = Number(product.selling_price ?? product.base_price);
  const mrp = Number(product.mrp ?? selling);
  const outOfStock = product.display_stock <= 0;
  const lowStock = !outOfStock && product.display_stock <= product.low_stock_threshold;

  return (
    <div className="group flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm transition hover:-translate-y-0.5 hover:border-indigo-300 hover:shadow-md">
      <div>
        <Link to={`/product/${product.slug}`} className="relative block aspect-[4/3] overflow-hidden bg-slate-100">
          {product.primary_image_url ? (
            <img
              src={product.primary_image_url}
              alt={product.name}
              className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
            />
          ) : (
            <div className="flex h-full w-full items-center justify-center font-mono text-xs text-slate-400">
              {product.sku}
            </div>
          )}

          {product.discount_percent > 0 && (
            <span className="absolute left-3 top-3 rounded-full bg-emerald-600 px-2.5 py-0.5 text-[11px] font-bold text-white shadow-sm">
              {product.discount_percent}% OFF
            </span>
          )}
          <span className="absolute right-3 top-3 rounded-full bg-white/95 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 shadow-sm">
            +{Number(product.gst_rate)}% GST
          </span>
        </Link>

        <div className="p-4">
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold uppercase tracking-wide text-indigo-600">{product.brand}</span>
            <span
              className={`font-semibold ${
                outOfStock ? 'text-rose-600' : lowStock ? 'text-amber-600' : 'text-emerald-600'
              }`}
            >
              {outOfStock ? 'Out of Stock' : lowStock ? `Only ${product.display_stock} left` : 'In Stock'}
            </span>
          </div>

          <Link to={`/product/${product.slug}`} className="mt-1 block font-bold text-slate-900 hover:text-indigo-600 line-clamp-1">
            {product.name}
          </Link>
          <p className="mt-1 text-xs text-slate-500 line-clamp-2">
            {product.short_description ?? `HSN ${product.hsn_code} • SKU ${product.sku}`}
          </p>
        </div>
      </div>

      <div className="flex items-center justify-between border-t border-slate-100 px-4 py-3">
        <div>
          <div className="flex items-baseline gap-1.5">
            <span className="text-lg font-bold text-slate-900">₹{selling.toLocaleString('en-IN')}</span>
            {mrp > selling && (
              <span className="text-xs text-slate-400 line-through">₹{mrp.toLocaleString('en-IN')}</span>
            )}
          </div>
          <span className="text-[11px] text-slate-400">
            {product.tax_inclusive ? 'Incl. GST' : `+${Number(product.gst_rate)}% GST`}
          </span>
        </div>

        <button
          type="button"
          disabled={outOfStock}
          onClick={() => addItem(product, 1, true)}
          className="inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white transition hover:bg-indigo-600 disabled:cursor-not-allowed disabled:bg-slate-300 dark:bg-indigo-600 dark:hover:bg-indigo-500"
        >
          <ShoppingCart className="h-3.5 w-3.5" />
          Add
        </button>
      </div>
    </div>
  );
}
