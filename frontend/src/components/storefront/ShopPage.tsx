import { useEffect, useState } from 'react';
import { useParams, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { SlidersHorizontal } from 'lucide-react';
import { api } from '../../api';
import { ProductCard } from './ProductCard';

export function ShopPage() {
  const { slug: categorySlug } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();

  const search = searchParams.get('search') ?? '';
  const gstQuery = searchParams.get('gst_rate') ?? '';
  const [selectedBrands, setSelectedBrands] = useState<string[]>([]);
  const [selectedGsts, setSelectedGsts] = useState<string[]>(() =>
    gstQuery ? gstQuery.split(',').filter(Boolean) : []
  );
  const [minPrice, setMinPrice] = useState('');
  const [maxPrice, setMaxPrice] = useState('');
  const [inStockOnly, setInStockOnly] = useState(false);
  const [sort, setSort] = useState('relevance');
  const [page, setPage] = useState(1);

  useEffect(() => {
    if (gstQuery) {
      setSelectedGsts(gstQuery.split(',').filter(Boolean));
      setPage(1);
    }
  }, [gstQuery]);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.listCategories().then((r) => r.data),
  });

  const productsQuery = useQuery({
    queryKey: [
      'shop-products',
      categorySlug,
      search,
      selectedBrands.join(','),
      selectedGsts.join(','),
      minPrice,
      maxPrice,
      inStockOnly,
      sort,
      page,
    ],
    queryFn: () =>
      api.listProducts({
        category: categorySlug || undefined,
        search: search || undefined,
        brand: selectedBrands.join(',') || undefined,
        gst_rate: selectedGsts.join(',') || undefined,
        min_price: minPrice || undefined,
        max_price: maxPrice || undefined,
        in_stock: inStockOnly,
        sort,
        page,
        per_page: 12,
      }),
  });

  function toggleItem(list: string[], val: string, setter: (v: string[]) => void) {
    setPage(1);
    setter(list.includes(val) ? list.filter((x) => x !== val) : [...list, val]);
  }

  const brands = productsQuery.data?.meta.brands ?? [];
  const total = productsQuery.data?.meta.total ?? 0;
  const lastPage = productsQuery.data?.meta.last_page ?? 1;

  return (
    <div className="mx-auto max-w-7xl px-4 py-8 sm:px-6">
      <div className="mb-6 flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">
            {categorySlug
              ? (categoriesQuery.data ?? []).find((c) => c.slug === categorySlug)?.name ?? 'Category'
              : 'All Products'}
          </h1>
          <p className="text-xs text-slate-500">
            Showing {total} product(s){search ? ` matching "${search}"` : ''}
          </p>
        </div>

        <div className="flex items-center gap-3">
          {search && (
            <button
              type="button"
              onClick={() => {
                searchParams.delete('search');
                setSearchParams(searchParams);
              }}
              className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-slate-600"
            >
              Clear Search
            </button>
          )}
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value)}
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700"
          >
            <option value="relevance">Sort: Relevance</option>
            <option value="price_asc">Price: Low to High</option>
            <option value="price_desc">Price: High to Low</option>
            <option value="newest">Newest Arrivals</option>
          </select>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-4">
        {/* Left Filter Sidebar */}
        <aside className="h-fit space-y-6 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2 border-b border-slate-100 pb-3">
            <SlidersHorizontal className="h-4 w-4 text-indigo-600" />
            <h2 className="text-sm font-bold text-slate-900">Filters</h2>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold uppercase text-slate-500">Availability</p>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={inStockOnly}
                onChange={(e) => {
                  setInStockOnly(e.target.checked);
                  setPage(1);
                }}
                className="rounded border-slate-300"
              />
              In Stock Only
            </label>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold uppercase text-slate-500">Price Range (₹)</p>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="number"
                placeholder="Min"
                value={minPrice}
                onChange={(e) => {
                  setMinPrice(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
              <input
                type="number"
                placeholder="Max"
                value={maxPrice}
                onChange={(e) => {
                  setMaxPrice(e.target.value);
                  setPage(1);
                }}
                className="rounded-lg border border-slate-300 px-2.5 py-1.5 text-xs"
              />
            </div>
          </div>

          <div>
            <p className="mb-2 text-xs font-bold uppercase text-slate-500">GST Tax Slab</p>
            <div className="flex flex-wrap gap-2">
              {['5', '12', '18', '28'].map((rate) => {
                const active = selectedGsts.includes(rate);
                return (
                  <button
                    key={rate}
                    type="button"
                    onClick={() => toggleItem(selectedGsts, rate, setSelectedGsts)}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold ${
                      active ? 'bg-indigo-600 text-white' : 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {rate}%
                  </button>
                );
              })}
            </div>
          </div>

          {brands.length > 0 && (
            <div>
              <p className="mb-2 text-xs font-bold uppercase text-slate-500">Brands</p>
              <div className="space-y-1.5">
                {brands.map((brand) => (
                  <label key={brand} className="flex items-center gap-2 text-xs text-slate-700">
                    <input
                      type="checkbox"
                      checked={selectedBrands.includes(brand)}
                      onChange={() => toggleItem(selectedBrands, brand, setSelectedBrands)}
                      className="rounded border-slate-300"
                    />
                    {brand}
                  </label>
                ))}
              </div>
            </div>
          )}
        </aside>

        {/* Product Grid */}
        <div className="lg:col-span-3 space-y-6">
          {productsQuery.isLoading ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              Loading products...
            </div>
          ) : (productsQuery.data?.data ?? []).length === 0 ? (
            <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500">
              No products match your selected filters.
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {(productsQuery.data?.data ?? []).map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          )}

          {lastPage > 1 && (
            <div className="flex justify-center gap-2">
              {Array.from({ length: lastPage }, (_, i) => i + 1).map((pNum) => (
                <button
                  key={pNum}
                  type="button"
                  onClick={() => setPage(pNum)}
                  className={`h-8 w-8 rounded-lg text-xs font-bold ${
                    page === pNum ? 'bg-indigo-600 text-white' : 'border border-slate-200 bg-white text-slate-700'
                  }`}
                >
                  {pNum}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
