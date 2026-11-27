import type {
  AdminDashboardOrders,
  AuthResponse,
  BillingDashboardReport,
  BillingInventoryItem,
  Category,
  DashboardGranularity,
  FulfillmentStatus,
  GstDetailedReport,
  Order,
  Product,
  User,
  UserAddress,
  UserRole,
} from './types';

export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export function getToken(): string | null {
  return localStorage.getItem('gst_access_token');
}

async function request<T>(url: string, init: RequestInit = {}): Promise<T> {
  const token = getToken();
  const headers = new Headers(init.headers);
  const isFormData = typeof FormData !== 'undefined' && init.body instanceof FormData;
  if (!isFormData && !headers.has('Content-Type') && init.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const res = await fetch(url, {
    ...init,
    headers,
    credentials: 'include',
  });

  const text = await res.text();
  let data: Record<string, unknown> = {};
  try {
    data = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    data = { message: text };
  }

  if (!res.ok) {
    const errorsObj = data?.errors as Record<string, string[]> | undefined;
    const msg =
      data?.error ||
      data?.message ||
      (errorsObj ? Object.values(errorsObj).flat().join(', ') : `HTTP ${res.status}`);
    throw new ApiError(String(msg), res.status);
  }

  return data as T;
}

export interface ProductFilterParams {
  search?: string;
  category?: string;
  brand?: string;
  min_price?: string;
  max_price?: string;
  gst_rate?: string;
  in_stock?: boolean;
  featured?: boolean;
  sort?: string;
  page?: number;
  per_page?: number;
}

export const api = {
  // Auth & Profile
  register(payload: {
    name: string;
    email: string;
    password: string;
    role?: UserRole;
    gstin?: string | null;
    state_code: string;
  }) {
    return request<AuthResponse>('/api/store/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  login(payload: { email: string; password: string }) {
    return request<AuthResponse>('/api/store/auth/login', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateProfile(payload: { name?: string; state_code?: string; gstin?: string | null }) {
    return request<User>('/api/store/auth/profile', {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  logout() {
    return request<{ logged_out: boolean }>('/api/store/auth/logout', {
      method: 'POST',
    });
  },

  // Categories
  listCategories() {
    return request<{ data: Category[] }>('/api/store/categories');
  },

  createCategory(payload: { name: string; slug?: string }) {
    return request<{ data: Category }>('/api/store/admin/categories', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  // Products (Public & Admin)
  listProducts(filters: ProductFilterParams = {}) {
    const qs = new URLSearchParams();
    Object.entries(filters).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '' && v !== false) {
        qs.set(k, String(v));
      }
    });
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{
      data: Product[];
      meta: { current_page: number; last_page: number; total: number; brands: string[] };
    }>(`/api/store/products${suffix}`);
  },

  getProduct(slugOrId: string) {
    return request<{ data: Product }>(`/api/store/products/${encodeURIComponent(slugOrId)}`);
  },

  listAdminProducts(params: { search?: string; status?: string } = {}) {
    const qs = new URLSearchParams();
    if (params.search) qs.set('search', params.search);
    if (params.status) qs.set('status', params.status);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ data: Product[] }>(`/api/store/admin/products${suffix}`);
  },

  createProductFormData(formData: FormData) {
    return request<{ data: Product }>('/api/store/admin/products', {
      method: 'POST',
      body: formData,
    });
  },

  updateProduct(id: number, payload: FormData | Record<string, unknown>) {
    return request<{ data: Product }>(`/api/store/admin/products/${id}`, {
      method: payload instanceof FormData ? 'POST' : 'PUT',
      body: payload instanceof FormData ? payload : JSON.stringify(payload),
    });
  },

  syncProductStock(sku: string, availableQty: number) {
    return request<{ data: Product }>(`/api/store/admin/products/${encodeURIComponent(sku)}/stock`, {
      method: 'PATCH',
      body: JSON.stringify({ available_qty: availableQty }),
    });
  },

  deleteProduct(id: number) {
    return request<{ deleted: boolean }>(`/api/store/admin/products/${id}`, {
      method: 'DELETE',
    });
  },

  // Addresses
  listAddresses() {
    return request<{ data: UserAddress[] }>('/api/store/addresses');
  },

  createAddress(payload: Omit<UserAddress, 'id' | 'user_id'>) {
    return request<{ data: UserAddress }>('/api/store/addresses', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  updateAddress(id: number, payload: Partial<Omit<UserAddress, 'id' | 'user_id'>>) {
    return request<{ data: UserAddress }>(`/api/store/addresses/${id}`, {
      method: 'PUT',
      body: JSON.stringify(payload),
    });
  },

  deleteAddress(id: number) {
    return request<{ deleted: boolean }>(`/api/store/addresses/${id}`, {
      method: 'DELETE',
    });
  },

  // Orders
  listOrders(params: { status?: string; search?: string; from?: string; to?: string } = {}) {
    const qs = new URLSearchParams();
    if (params.status && params.status !== 'ALL') qs.set('status', params.status);
    if (params.search) qs.set('search', params.search);
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ data: Order[] }>(`/api/store/orders${suffix}`);
  },

  getOrder(orderId: string) {
    return request<{ data: Order }>(`/api/store/orders/${encodeURIComponent(orderId)}`);
  },

  placeOrder(payload: {
    shipping_state_code: string;
    address_id?: number;
    shipping_address?: Record<string, unknown>;
    buyer_gstin?: string | null;
    payment_method: 'UPI' | 'CARD' | 'NETBANKING' | 'COD';
    items: Array<{ sku: string; quantity: number }>;
  }) {
    return request<{ data: Order }>('/api/store/orders', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  retryOrder(orderId: string) {
    return request<{ message: string; order_id: string; status: string }>(
      `/api/store/admin/orders/${encodeURIComponent(orderId)}/retry`,
      { method: 'POST' }
    );
  },

  updateOrderFulfillment(orderId: string, fulfillment_status: FulfillmentStatus) {
    return request<{ data: Order }>(
      `/api/store/admin/orders/${encodeURIComponent(orderId)}/fulfillment`,
      {
        method: 'PATCH',
        body: JSON.stringify({ fulfillment_status }),
      }
    );
  },

  getAdminDashboardOrders() {
    return request<{ data: AdminDashboardOrders }>('/api/store/admin/dashboard/orders');
  },

  // .NET Billing, Inventory & Reports
  getBillingInventory() {
    return request<{ data: BillingInventoryItem[] }>('/api/billing/inventory');
  },

  restockBillingInventory(payload: { sku: string; quantity: number }) {
    return request<BillingInventoryItem>('/api/billing/inventory/restock', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },

  getBillingDashboard(granularity: DashboardGranularity = 'day') {
    return request<{ data: BillingDashboardReport }>(
      `/api/billing/reports/dashboard?granularity=${encodeURIComponent(granularity)}`
    );
  },

  getGstDetailed(params: { month?: string; from?: string; to?: string } = {}) {
    const qs = new URLSearchParams();
    if (params.month) qs.set('month', params.month);
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);
    const suffix = qs.toString() ? `?${qs.toString()}` : '';
    return request<{ data: GstDetailedReport }>(`/api/billing/reports/gst-detailed${suffix}`);
  },

  async downloadGstCsv(params: { month?: string; from?: string; to?: string } = {}) {
    const qs = new URLSearchParams({ format: 'csv' });
    if (params.month) qs.set('month', params.month);
    if (params.from) qs.set('from', params.from);
    if (params.to) qs.set('to', params.to);
    const res = await fetch(`/api/billing/reports/gst-detailed?${qs.toString()}`, {
      headers: { Authorization: `Bearer ${getToken() ?? ''}` },
    });
    if (!res.ok) throw new Error('Failed to export CSV');
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gstr1_report_${params.month || 'all'}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  },

  async downloadInvoicePdf(orderId: string) {
    const res = await fetch(`/api/billing/invoices/${encodeURIComponent(orderId)}/pdf`, {
      headers: { Authorization: `Bearer ${getToken() ?? ''}` },
    });
    if (!res.ok) {
      throw new ApiError('Failed to download GST invoice PDF', res.status);
    }
    const blob = await res.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `gst_invoice_${orderId.slice(0, 8)}.pdf`;
    a.click();
    URL.revokeObjectURL(url);
  },
};
