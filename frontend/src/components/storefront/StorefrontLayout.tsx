import { useEffect, useState } from 'react';
import { Link, NavLink, Outlet, useNavigate } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import {
  Search,
  ShoppingCart,
  User as UserIcon,
  ChevronDown,
  ShieldCheck,
  X,
  Trash2,
  LogOut,
  ArrowRight,
  Home,
  LayoutGrid,
  Package,
} from 'lucide-react';
import { api } from '../../api';
import { useAuth } from '../../context/AuthContext';
import { useCart } from '../../context/CartContext';
import { ThemeToggle } from '../ThemeToggle';

export function StorefrontLayout() {
  const navigate = useNavigate();
  const { user, logout } = useAuth();
  const { items, totalCount, isDrawerOpen, openDrawer, closeDrawer, updateQty, removeItem } = useCart();

  const [searchText, setSearchText] = useState('');
  const [catOpen, setCatOpen] = useState(false);

  const categoriesQuery = useQuery({
    queryKey: ['categories'],
    queryFn: () => api.listCategories().then((r) => r.data),
  });

  // Live debounced search navigation only after user types
  const [hasTypedSearch, setHasTypedSearch] = useState(false);
  useEffect(() => {
    if (!hasTypedSearch) return;
    const timer = setTimeout(() => {
      const trimmed = searchText.trim();
      navigate(trimmed ? `/shop?search=${encodeURIComponent(trimmed)}` : '/shop');
    }, 400);
    return () => clearTimeout(timer);
  }, [searchText, hasTypedSearch, navigate]);

  const subtotal = items.reduce(
    (sum, line) => sum + Number(line.product.base_price) * line.quantity,
    0
  );

  const canAccessAdmin = user?.role === 'ADMIN' || user?.role === 'FINANCE';
  const categories = categoriesQuery.data ?? [];

  return (
    <div className="flex min-h-screen flex-col bg-slate-50 dark:bg-slate-950">
      {/* Sticky Commercial Header */}
      <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur dark:border-slate-800 dark:bg-slate-900/95">
        <div className="mx-auto flex max-w-7xl flex-wrap items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <div className="flex items-center gap-6">
            <Link to="/" className="flex items-center gap-2.5">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 font-bold text-white">
                ₹
              </div>
              <div>
                <span className="block text-base font-extrabold tracking-tight text-slate-900 dark:text-white">
                  BharatCore
                </span>
                <span className="block text-[10px] font-medium text-slate-500">
                  GST Enterprise Store
                </span>
              </div>
            </Link>

            {/* Categories Dropdown */}
            <div className="relative hidden md:block">
              <button
                type="button"
                onClick={() => setCatOpen((v) => !v)}
                className="inline-flex items-center gap-1 rounded-lg px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-100"
              >
                Categories <ChevronDown className="h-4 w-4" />
              </button>
              {catOpen && (
                <div
                  onMouseLeave={() => setCatOpen(false)}
                  className="absolute left-0 mt-1 w-64 rounded-xl border border-slate-200 bg-white p-2 shadow-xl"
                >
                  <Link
                    to="/shop"
                    onClick={() => setCatOpen(false)}
                    className="block rounded-lg px-3 py-2 text-sm font-semibold text-indigo-700 hover:bg-indigo-50 dark:text-indigo-400"
                  >
                    All Products
                  </Link>
                  {categories.map((c) => (
                    <Link
                      key={c.id}
                      to={`/category/${c.slug}`}
                      onClick={() => setCatOpen(false)}
                      className="flex items-center justify-between rounded-lg px-3 py-2 text-sm text-slate-700 hover:bg-slate-100"
                    >
                      <span>{c.name}</span>
                      <span className="text-xs text-slate-400">{c.products_count ?? ''}</span>
                    </Link>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Search Bar */}
          <form
            onSubmit={(e) => {
              e.preventDefault();
              navigate(`/shop?search=${encodeURIComponent(searchText.trim())}`);
            }}
            className="relative flex-1 max-w-md"
          >
            <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={searchText}
              onChange={(e) => {
                setHasTypedSearch(true);
                setSearchText(e.target.value);
              }}
              placeholder="Search laptops, monitors, SKU, brand..."
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 pl-9 pr-4 text-sm focus:border-indigo-500 focus:bg-white focus:outline-none"
            />
          </form>

          {/* Right Actions */}
          <div className="flex items-center gap-2.5">
            <ThemeToggle />

            {canAccessAdmin && (
              <Link
                to="/admin/dashboard"
                className="inline-flex items-center gap-1.5 rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800 dark:bg-indigo-950 dark:text-indigo-300"
              >
                <ShieldCheck className="h-4 w-4" />
                Admin Portal
              </Link>
            )}

            {user ? (
              <div className="flex items-center gap-2">
                <Link
                  to="/account"
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
                >
                  <UserIcon className="h-4 w-4 text-indigo-600" />
                  <span className="hidden sm:inline">{user.name.split(' ')[0]}</span>
                </Link>
                <button
                  type="button"
                  onClick={logout}
                  title="Sign Out"
                  className="rounded-lg border border-slate-200 p-2 text-slate-500 hover:bg-slate-100"
                >
                  <LogOut className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <Link
                to="/auth"
                className="rounded-lg border border-slate-200 px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-100"
              >
                Sign In
              </Link>
            )}

            <button
              type="button"
              onClick={openDrawer}
              className="relative inline-flex items-center gap-1.5 rounded-xl bg-slate-900 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-600 dark:bg-indigo-600 dark:hover:bg-indigo-500"
            >
              <ShoppingCart className="h-4 w-4" />
              <span>Cart</span>
              {totalCount > 0 && (
                <span className="ml-0.5 rounded-full bg-indigo-500 px-1.5 py-0.5 text-[10px] font-bold text-white dark:bg-slate-900">
                  {totalCount}
                </span>
              )}
            </button>
          </div>
        </div>

        {/* Quick Navigation Strip */}
        <nav className="border-t border-slate-100 bg-slate-50/90 dark:border-slate-800 dark:bg-slate-950/90">
          <div className="mx-auto flex max-w-7xl items-center gap-1.5 overflow-x-auto px-4 py-2 text-xs font-semibold sm:px-6">
            <NavLink
              to="/"
              end
              className={({ isActive }) =>
                `shrink-0 rounded-lg px-3 py-1 transition ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
                }`
              }
            >
              Home
            </NavLink>
            <NavLink
              to="/shop"
              className={({ isActive }) =>
                `shrink-0 rounded-lg px-3 py-1 transition ${
                  isActive
                    ? 'bg-indigo-600 text-white'
                    : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
                }`
              }
            >
              All Products
            </NavLink>
            {categories.map((cat) => (
              <NavLink
                key={cat.id}
                to={`/category/${cat.slug}`}
                className={({ isActive }) =>
                  `shrink-0 rounded-lg px-3 py-1 transition ${
                    isActive
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`
                }
              >
                {cat.name}
              </NavLink>
            ))}
            <div className="ml-auto flex shrink-0 items-center gap-1.5 pl-4">
              <NavLink
                to="/account"
                className={({ isActive }) =>
                  `shrink-0 rounded-lg px-3 py-1 transition ${
                    isActive
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`
                }
              >
                My Orders & Invoices
              </NavLink>
              <NavLink
                to="/checkout"
                className={({ isActive }) =>
                  `shrink-0 rounded-lg px-3 py-1 transition ${
                    isActive
                      ? 'bg-indigo-600 text-white'
                      : 'text-slate-600 hover:bg-slate-200/70 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`
                }
              >
                Checkout
              </NavLink>
            </div>
          </div>
        </nav>
      </header>

      {/* Main Content */}
      <main className="flex-1 pb-16 md:pb-0">
        <Outlet />
      </main>

      {/* Commercial Footer */}
      <footer className="border-t border-slate-200 bg-slate-900 pb-20 text-slate-300 md:pb-0 dark:border-slate-800">
        <div className="mx-auto grid max-w-7xl grid-cols-1 gap-8 px-4 py-10 sm:grid-cols-3 sm:px-6">
          <div>
            <p className="text-base font-bold text-white">BharatCore Tech Supplies</p>
            <p className="mt-2 text-xs text-slate-400">
              100% GST-compliant B2B & B2C enterprise hardware procurement with instant tax invoicing and dedicated business support.
            </p>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">Categories</p>
            <div className="mt-2 flex flex-col gap-1.5 text-xs">
              <Link to="/shop" className="hover:text-white">All Hardware & Supplies</Link>
              {categories.slice(0, 4).map((c) => (
                <Link key={c.id} to={`/category/${c.slug}`} className="hover:text-white">
                  {c.name}
                </Link>
              ))}
            </div>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wider text-slate-400">B2B GST Billing</p>
            <p className="mt-2 text-xs text-slate-400">
              Seller GSTIN: <span className="font-mono text-slate-200">33AABCG1234F1Z5</span> (Tamil Nadu).
              Intra-state orders compute CGST + SGST; inter-state orders compute IGST automatically.
            </p>
          </div>
        </div>
      </footer>

      {/* Sticky Bottom Quick Navigation Dock */}
      <div className="fixed bottom-3 left-1/2 z-40 flex -translate-x-1/2 items-center gap-1 rounded-2xl border border-slate-200 bg-white/95 px-2.5 py-1.5 shadow-xl backdrop-blur dark:border-slate-700 dark:bg-slate-900/95">
        <NavLink
          to="/"
          end
          className={({ isActive }) =>
            `flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              isActive ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300'
            }`
          }
        >
          <Home className="h-4 w-4" />
          <span>Home</span>
        </NavLink>
        <NavLink
          to="/shop"
          className={({ isActive }) =>
            `flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              isActive ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300'
            }`
          }
        >
          <LayoutGrid className="h-4 w-4" />
          <span>Shop</span>
        </NavLink>
        <NavLink
          to="/account"
          className={({ isActive }) =>
            `flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold transition ${
              isActive ? 'bg-indigo-600 text-white' : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300'
            }`
          }
        >
          <Package className="h-4 w-4" />
          <span>Orders</span>
        </NavLink>
        <button
          type="button"
          onClick={openDrawer}
          className="flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-semibold text-slate-600 hover:bg-slate-100 dark:text-slate-300"
        >
          <ShoppingCart className="h-4 w-4" />
          <span>Cart{totalCount > 0 ? ` (${totalCount})` : ''}</span>
        </button>
        {canAccessAdmin && (
          <NavLink
            to="/admin/dashboard"
            className="flex items-center gap-1.5 rounded-xl bg-indigo-50 px-3 py-2 text-xs font-bold text-indigo-700 hover:bg-indigo-100 dark:bg-indigo-950 dark:text-indigo-300"
          >
            <ShieldCheck className="h-4 w-4" />
            <span>Admin</span>
          </NavLink>
        )}
      </div>

      {/* Slide-Over Cart Drawer */}
      {isDrawerOpen && (
        <div className="fixed inset-0 z-50 flex justify-end bg-slate-900/50">
          <div className="flex h-full w-full max-w-md flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <div className="flex items-center gap-2">
                <ShoppingCart className="h-5 w-5 text-indigo-600" />
                <h2 className="text-base font-bold text-slate-900">Your Cart ({totalCount})</h2>
              </div>
              <button type="button" onClick={closeDrawer}>
                <X className="h-5 w-5 text-slate-500" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto p-5">
              {items.length === 0 ? (
                <div className="py-16 text-center">
                  <p className="text-sm text-slate-400">Your cart is currently empty.</p>
                  <Link
                    to="/shop"
                    onClick={closeDrawer}
                    className="mt-4 inline-block rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white"
                  >
                    Browse Products
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {items.map((line) => (
                    <div key={line.product.sku} className="flex gap-3 border-b border-slate-100 pb-4">
                      <div className="h-16 w-16 shrink-0 overflow-hidden rounded-lg border border-slate-200 bg-slate-100">
                        {line.product.primary_image_url && (
                          <img
                            src={line.product.primary_image_url}
                            alt={line.product.name}
                            className="h-full w-full object-cover"
                          />
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <p className="truncate text-sm font-semibold text-slate-900">{line.product.name}</p>
                        <p className="text-xs text-slate-500">
                          ₹{Number(line.product.base_price).toLocaleString('en-IN')} + {Number(line.product.gst_rate)}% GST
                        </p>
                        <div className="mt-2 flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => updateQty(line.product.sku, -1)}
                            className="h-6 w-6 rounded border border-slate-300 text-xs font-bold"
                          >
                            -
                          </button>
                          <span className="text-xs font-semibold">{line.quantity}</span>
                          <button
                            type="button"
                            onClick={() => updateQty(line.product.sku, 1)}
                            className="h-6 w-6 rounded border border-slate-300 text-xs font-bold"
                          >
                            +
                          </button>
                          <button
                            type="button"
                            onClick={() => removeItem(line.product.sku)}
                            className="ml-auto text-slate-400 hover:text-rose-600"
                          >
                            <Trash2 className="h-4 w-4" />
                          </button>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {items.length > 0 && (
              <div className="border-t border-slate-200 bg-slate-50 p-5 space-y-3">
                <div className="flex justify-between text-sm font-bold text-slate-900">
                  <span>Taxable Subtotal</span>
                  <span>₹{subtotal.toLocaleString('en-IN', { minimumFractionDigits: 2 })}</span>
                </div>
                <p className="text-[11px] text-slate-500">
                  CGST/SGST or IGST calculated at checkout based on shipping state.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    closeDrawer();
                    navigate('/checkout');
                  }}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 py-3 text-sm font-bold text-white hover:bg-indigo-700"
                >
                  Proceed to Checkout <ArrowRight className="h-4 w-4" />
                </button>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
