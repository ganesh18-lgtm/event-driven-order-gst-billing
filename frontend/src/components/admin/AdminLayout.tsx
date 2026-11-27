import { NavLink, Outlet, Link } from 'react-router-dom';
import {
  LayoutDashboard,
  PlusCircle,
  Package,
  ClipboardList,
  Boxes,
  FileSpreadsheet,
  Store,
  LogOut,
  ShieldCheck,
} from 'lucide-react';
import { useAuth } from '../../context/AuthContext';
import { ThemeToggle } from '../ThemeToggle';

const NAV_ITEMS = [
  { to: '/admin/dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { to: '/admin/products/new', label: 'Add Product', icon: PlusCircle },
  { to: '/admin/products', label: 'Manage Products', icon: Package, end: true },
  { to: '/admin/orders', label: 'Orders & Monitor', icon: ClipboardList },
  { to: '/admin/inventory', label: 'Inventory & Restock', icon: Boxes },
  { to: '/admin/gst-reports', label: 'GST Reports & Ledger', icon: FileSpreadsheet },
];

export function AdminLayout() {
  const { user, logout } = useAuth();

  return (
    <div className="flex min-h-screen bg-slate-100">
      {/* Persistent Left Sidebar */}
      <aside className="flex w-64 shrink-0 flex-col border-r border-slate-200 bg-slate-900 text-slate-200">
        <div className="flex items-center gap-3 border-b border-slate-800 px-5 py-4">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-indigo-600 font-bold text-white">
            ₹
          </div>
          <div>
            <p className="text-sm font-bold text-white">BharatCore Ops</p>
            <p className="text-[11px] text-slate-400">Admin & GST Console</p>
          </div>
        </div>

        <nav className="flex-1 space-y-1 p-3">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) =>
                `flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-medium transition ${
                  isActive
                    ? 'bg-indigo-600 text-white shadow-sm'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`
              }
            >
              <Icon className="h-4 w-4 shrink-0" />
              {label}
            </NavLink>
          ))}
        </nav>

        <div className="border-t border-slate-800 p-3 space-y-2">
          <Link
            to="/"
            className="flex items-center gap-2.5 rounded-lg bg-slate-800 px-3 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700"
          >
            <Store className="h-4 w-4 text-indigo-400" />
            View Customer Storefront
          </Link>
        </div>
      </aside>

      {/* Main Admin Workspace */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center justify-between border-b border-slate-200 bg-white px-6 py-3.5">
          <div className="flex items-center gap-2 text-xs font-medium text-slate-500">
            <ShieldCheck className="h-4 w-4 text-indigo-600" />
            <span>Authenticated as</span>
            <span className="font-semibold text-slate-800">{user?.name}</span>
            <span className="rounded bg-indigo-50 px-2 py-0.5 font-mono text-[11px] font-semibold text-indigo-700">
              {user?.role}
            </span>
          </div>
          <div className="flex items-center gap-3">
            <ThemeToggle />
            <button
              type="button"
              onClick={logout}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 px-3 py-1.5 text-xs font-semibold text-slate-600 hover:bg-slate-50"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign Out
            </button>
          </div>
        </header>

        <main className="flex-1 p-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
