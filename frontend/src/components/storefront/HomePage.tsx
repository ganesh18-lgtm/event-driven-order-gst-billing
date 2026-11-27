import { Link } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  ArrowRight,
  FileCheck2,
  ShieldCheck,
  Zap,
  Layers,
  Monitor,
  Keyboard,
  Wifi,
  Cable,
  Percent,
  Building2,
} from 'lucide-react';
import { api } from '../../api';
import { ProductCard } from './ProductCard';

const CATEGORY_ICONS: Record<string, typeof Layers> = {
  'docks-and-displays': Monitor,
  'keyboards-and-peripherals': Keyboard,
  'enterprise-networking': Wifi,
  'cables-and-office-supplies': Cable,
};

const GST_SLABS = [
  { rate: '5', label: '5% GST', desc: 'Thermal billing rolls & A4 laser paper', color: 'from-emerald-500 to-teal-600' },
  { rate: '12', label: '12% GST', desc: 'Thunderbolt 4 & Cat6A enterprise cabling', color: 'from-amber-500 to-orange-600' },
  { rate: '18', label: '18% GST', desc: 'Docks, mechanical keyboards & networking', color: 'from-indigo-500 to-violet-600' },
  { rate: '28', label: '28% GST', desc: '4K & Ultrawide creator displays', color: 'from-sky-500 to-blue-600' },
];

export function HomePage() {
  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.listCategories().then((r) => r.data),
  });

  const allProductsQuery = useQuery({
    queryKey: ['home-all-products'],
    queryFn: () => api.listProducts({ per_page: 40 }).then((r) => r.data),
  });

  const products = allProductsQuery.data ?? [];
  const featuredProducts = products.filter((p) => p.is_featured).slice(0, 8);
  const docksProducts = products.filter((p) => p.category?.slug === 'docks-and-displays').slice(0, 4);
  const peripheralsProducts = products.filter((p) => p.category?.slug === 'keyboards-and-peripherals').slice(0, 4);
  const networkingProducts = products.filter((p) => p.category?.slug === 'enterprise-networking').slice(0, 4);
  const suppliesProducts = products.filter((p) => p.category?.slug === 'cables-and-office-supplies').slice(0, 4);

  return (
    <div className="space-y-14 pb-20">
      {/* 1. Hero Banner */}
      <section className="bg-gradient-to-br from-slate-900 via-indigo-950 to-indigo-900 text-white">
        <div className="mx-auto grid max-w-7xl grid-cols-1 items-center gap-8 px-4 py-12 sm:px-6 lg:grid-cols-2">
          <div className="space-y-5">
            <span className="inline-flex items-center gap-2 rounded-full bg-indigo-500/20 px-3 py-1 text-xs font-semibold text-indigo-200 ring-1 ring-indigo-400/30">
              B2B & B2C Ready • Automated CGST / SGST / IGST
            </span>
            <h1 className="text-3xl font-extrabold tracking-tight sm:text-5xl">
              Enterprise Hardware with Instant GST Tax Invoicing.
            </h1>
            <p className="max-w-xl text-sm text-indigo-100/90 sm:text-base">
              Shop workstations, 4K displays, and networking gear with instant GST-compliant tax invoices and guaranteed real-time stock availability.
            </p>
            <div className="flex flex-wrap gap-3">
              <Link
                to="/shop"
                className="inline-flex items-center gap-2 rounded-xl bg-indigo-500 px-5 py-3 text-sm font-bold text-white shadow-lg hover:bg-indigo-400"
              >
                Explore Catalogue <ArrowRight className="h-4 w-4" />
              </Link>
              <Link
                to="/account"
                className="inline-flex items-center gap-2 rounded-xl border border-indigo-300/40 px-5 py-3 text-sm font-semibold text-white hover:bg-white/10"
              >
                Track Orders & Invoices
              </Link>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-2xl bg-white/10 p-5 backdrop-blur">
              <p className="text-xs font-semibold text-indigo-200">Intra-State (TN 33)</p>
              <p className="mt-1 text-xl font-bold">CGST + SGST Split</p>
              <p className="mt-1 text-xs text-indigo-100/75">Automatic 50/50 tax calculation per HSN code</p>
            </div>
            <div className="rounded-2xl bg-white/10 p-5 backdrop-blur">
              <p className="text-xs font-semibold text-indigo-200">Inter-State Supply</p>
              <p className="mt-1 text-xl font-bold">100% IGST Ready</p>
              <p className="mt-1 text-xs text-indigo-100/75">B2B GSTIN captured & printed on PDF invoices</p>
            </div>
          </div>
        </div>

        {/* Section Jump Anchors */}
        <div className="border-t border-white/10 bg-slate-950/30">
          <div className="mx-auto flex max-w-7xl items-center gap-2 overflow-x-auto px-4 py-2.5 text-xs font-semibold text-indigo-100 sm:px-6">
            <span className="shrink-0 text-indigo-300">Jump to:</span>
            <a href="#categories" className="shrink-0 rounded-lg px-2.5 py-1 hover:bg-white/10">Categories</a>
            <a href="#featured" className="shrink-0 rounded-lg px-2.5 py-1 hover:bg-white/10">Featured</a>
            <a href="#gst-slabs" className="shrink-0 rounded-lg px-2.5 py-1 hover:bg-white/10">GST Slabs</a>
            <a href="#docks" className="shrink-0 rounded-lg px-2.5 py-1 hover:bg-white/10">Docks & Displays</a>
            <a href="#peripherals" className="shrink-0 rounded-lg px-2.5 py-1 hover:bg-white/10">Keyboards & Peripherals</a>
            <a href="#networking" className="shrink-0 rounded-lg px-2.5 py-1 hover:bg-white/10">Networking</a>
            <a href="#supplies" className="shrink-0 rounded-lg px-2.5 py-1 hover:bg-white/10">Cables & Supplies</a>
          </div>
        </div>
      </section>

      {/* 2. Trust Strip */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <FileCheck2 className="h-6 w-6 text-emerald-600" />
            <div>
              <p className="text-sm font-bold text-slate-900">100% GST Compliant Invoices</p>
              <p className="text-xs text-slate-500">HSN summary & sequential FY numbering</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <Zap className="h-6 w-6 text-indigo-600" />
            <div>
              <p className="text-sm font-bold text-slate-900">Instant PDF Tax Invoices</p>
              <p className="text-xs text-slate-500">Ready for download upon order confirmation</p>
            </div>
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white p-4 shadow-sm">
            <ShieldCheck className="h-6 w-6 text-sky-600" />
            <div>
              <p className="text-sm font-bold text-slate-900">Guaranteed Stock Availability</p>
              <p className="text-xs text-slate-500">Real-time inventory reservation on every order</p>
            </div>
          </div>
        </div>
      </section>

      {/* 3. Shop by Category */}
      <section id="categories" className="mx-auto max-w-7xl px-4 sm:px-6 scroll-mt-28">
        <div className="mb-5 flex items-center justify-between">
          <h2 className="text-xl font-bold text-slate-900">Shop by Category</h2>
          <Link to="/shop" className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
            Browse All ({products.length}) →
          </Link>
        </div>
        <div className="grid grid-cols-2 gap-4 md:grid-cols-4">
          {(categoriesQuery.data ?? []).map((cat) => {
            const Icon = CATEGORY_ICONS[cat.slug] ?? Layers;
            return (
              <Link
                key={cat.id}
                to={`/category/${cat.slug}`}
                className="group rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-400 hover:shadow-md"
              >
                <div className="mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 group-hover:bg-indigo-600 group-hover:text-white dark:bg-indigo-950 dark:text-indigo-400">
                  <Icon className="h-5 w-5" />
                </div>
                <h3 className="font-bold text-slate-900">{cat.name}</h3>
                <p className="mt-1 text-xs text-slate-500">{cat.products_count ?? 0} Products</p>
              </Link>
            );
          })}
        </div>
      </section>

      {/* 4. Featured Products */}
      <section id="featured" className="mx-auto max-w-7xl px-4 sm:px-6 scroll-mt-28">
        <div className="mb-5 flex items-center justify-between">
          <div>
            <h2 className="text-xl font-bold text-slate-900">Featured & Trending Hardware</h2>
            <p className="text-xs text-slate-500">Top enterprise picks ready for immediate dispatch</p>
          </div>
          <Link to="/shop" className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
            View Full Catalogue →
          </Link>
        </div>
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featuredProducts.map((p) => (
            <ProductCard key={p.id} product={p} />
          ))}
        </div>
      </section>

      {/* 5. Shop by GST Slab */}
      <section id="gst-slabs" className="mx-auto max-w-7xl px-4 sm:px-6 scroll-mt-28">
        <div className="mb-5 flex items-center gap-2">
          <Percent className="h-5 w-5 text-indigo-600" />
          <h2 className="text-xl font-bold text-slate-900">Browse by GST Tax Slab</h2>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {GST_SLABS.map((slab) => (
            <Link
              key={slab.rate}
              to={`/shop?gst_rate=${slab.rate}`}
              className={`rounded-2xl bg-gradient-to-br ${slab.color} p-5 text-white shadow-sm transition hover:scale-[1.01]`}
            >
              <span className="inline-block rounded-full bg-white/20 px-2.5 py-0.5 text-xs font-bold">
                HSN Classified
              </span>
              <h3 className="mt-3 text-2xl font-extrabold">{slab.label}</h3>
              <p className="mt-1 text-xs text-white/90">{slab.desc}</p>
              <span className="mt-4 inline-flex items-center gap-1 text-xs font-bold">
                Shop {slab.label} Items <ArrowRight className="h-3.5 w-3.5" />
              </span>
            </Link>
          ))}
        </div>
      </section>

      {/* 6. Category Showcase: Docks & Displays */}
      {docksProducts.length > 0 && (
        <section id="docks" className="mx-auto max-w-7xl px-4 sm:px-6 scroll-mt-28">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Docks, Monitors & Desk Mounts</h2>
              <p className="text-xs text-slate-500">Pro workstation displays and Thunderbolt hubs</p>
            </div>
            <Link to="/category/docks-and-displays" className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
              See all 5 items →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {docksProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* 7. Category Showcase: Keyboards & Peripherals */}
      {peripheralsProducts.length > 0 && (
        <section id="peripherals" className="mx-auto max-w-7xl px-4 sm:px-6 scroll-mt-28">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Keyboards & Office Peripherals</h2>
              <p className="text-xs text-slate-500">Mechanical keyboards, precision mice, 4K webcams & UC headsets</p>
            </div>
            <Link to="/category/keyboards-and-peripherals" className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
              See all 5 items →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {peripheralsProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* 8. Category Showcase: Enterprise Networking */}
      {networkingProducts.length > 0 && (
        <section id="networking" className="mx-auto max-w-7xl px-4 sm:px-6 scroll-mt-28">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Enterprise Networking & Switching</h2>
              <p className="text-xs text-slate-500">Wi-Fi 6E gateways, PoE+ switches, 10G edge routers & SFP+ optics</p>
            </div>
            <Link to="/category/enterprise-networking" className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
              See all 5 items →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {networkingProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* 9. Category Showcase: Cables & Office Supplies */}
      {suppliesProducts.length > 0 && (
        <section id="supplies" className="mx-auto max-w-7xl px-4 sm:px-6 scroll-mt-28">
          <div className="mb-5 flex items-center justify-between">
            <div>
              <h2 className="text-xl font-bold text-slate-900">Cables, Power & Office Consumables</h2>
              <p className="text-xs text-slate-500">Thunderbolt 4 cables, Cat6A patch bundles, surge PDUs & billing paper</p>
            </div>
            <Link to="/category/cables-and-office-supplies" className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400">
              See all 5 items →
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {suppliesProducts.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* 10. B2B GST Input Tax Credit CTA Banner */}
      <section className="mx-auto max-w-7xl px-4 sm:px-6">
        <div className="flex flex-wrap items-center justify-between gap-6 rounded-2xl border border-indigo-200 bg-indigo-50 p-7 dark:border-indigo-900 dark:bg-indigo-950/60">
          <div className="flex items-start gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white">
              <Building2 className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-900">Buying for Your Business? Claim Full GST Input Tax Credit.</h2>
              <p className="mt-1 text-sm text-slate-600">
                Save your 15-digit GSTIN in your profile or enter it during checkout to receive compliant B2B tax invoices instantly.
              </p>
            </div>
          </div>
          <Link
            to="/account"
            className="rounded-xl bg-indigo-600 px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-indigo-700"
          >
            Configure B2B GSTIN
          </Link>
        </div>
      </section>
    </div>
  );
}
