import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider, useAuth } from './context/AuthContext';
import { CartProvider } from './context/CartContext';
import { ThemeProvider } from './context/ThemeContext';
import { StorefrontLayout } from './components/storefront/StorefrontLayout';
import { HomePage } from './components/storefront/HomePage';
import { ShopPage } from './components/storefront/ShopPage';
import { ProductDetailPage } from './components/storefront/ProductDetailPage';
import { CheckoutPage } from './components/storefront/CheckoutPage';
import { OrderTrackingPage } from './components/storefront/OrderTrackingPage';
import { AccountPage } from './components/storefront/AccountPage';
import { AuthPage } from './components/storefront/AuthPage';
import { AdminLayout } from './components/admin/AdminLayout';
import { AdminDashboardTab } from './components/admin/AdminDashboardTab';
import { AdminAddProductTab } from './components/admin/AdminAddProductTab';
import { AdminManageProductsTab } from './components/admin/AdminManageProductsTab';
import { AdminOrdersTab } from './components/admin/AdminOrdersTab';
import { AdminInventoryTab } from './components/admin/AdminInventoryTab';
import { AdminGstReportsTab } from './components/admin/AdminGstReportsTab';

function RequireAdminRoute() {
  const { user } = useAuth();
  if (!user) return <Navigate to="/auth?redirect=/admin/dashboard" replace />;
  if (user.role !== 'ADMIN' && user.role !== 'FINANCE') return <Navigate to="/" replace />;
  return <AdminLayout />;
}

export function App() {
  return (
    <ThemeProvider>
      <AuthProvider>
        <CartProvider>
          <BrowserRouter>
          <Routes>
            {/* Customer Commercial Storefront */}
            <Route element={<StorefrontLayout />}>
              <Route path="/" element={<HomePage />} />
              <Route path="/shop" element={<ShopPage />} />
              <Route path="/category/:slug" element={<ShopPage />} />
              <Route path="/product/:slug" element={<ProductDetailPage />} />
              <Route path="/checkout" element={<CheckoutPage />} />
              <Route path="/orders/:id" element={<OrderTrackingPage />} />
              <Route path="/account" element={<AccountPage />} />
              <Route path="/auth" element={<AuthPage />} />
            </Route>

            {/* Protected 6-Tab Admin Operations Portal */}
            <Route path="/admin" element={<RequireAdminRoute />}>
              <Route index element={<Navigate to="/admin/dashboard" replace />} />
              <Route path="dashboard" element={<AdminDashboardTab />} />
              <Route path="products/new" element={<AdminAddProductTab />} />
              <Route path="products" element={<AdminManageProductsTab />} />
              <Route path="orders" element={<AdminOrdersTab />} />
              <Route path="inventory" element={<AdminInventoryTab />} />
              <Route path="gst-reports" element={<AdminGstReportsTab />} />
            </Route>

            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </BrowserRouter>
      </CartProvider>
    </AuthProvider>
    </ThemeProvider>
  );
}

export default App;
