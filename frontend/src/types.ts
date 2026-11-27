export type UserRole = 'CUSTOMER' | 'ADMIN' | 'FINANCE';

export type OrderStatus =
  | 'PENDING'
  | 'PROCESSING'
  | 'CONFIRMED'
  | 'FAILED'
  | 'CANCELLED'
  | 'MANUAL_REVIEW';

export type FulfillmentStatus =
  | 'ORDER_PLACED'
  | 'SELLER_CONFIRMED'
  | 'SHIPMENT_PROCESSING'
  | 'ORDER_RECEIVED';

export interface User {
  id: number;
  name: string;
  email: string;
  role: UserRole;
  gstin: string | null;
  state_code: string;
}

export interface AuthResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  user: User;
}

export interface Category {
  id: number;
  name: string;
  slug: string;
  parent_id: number | null;
  image_url: string | null;
  is_active: boolean;
  products_count?: number;
}

export interface ProductImage {
  id: number;
  product_id: number;
  image_path: string;
  url: string;
  is_primary: boolean;
  sort_order: number;
}

export interface Product {
  id: number;
  category_id: number | null;
  category?: { id: number; name: string; slug: string } | null;
  sku: string;
  name: string;
  slug: string;
  brand: string;
  short_description: string | null;
  description: string | null;
  hsn_code: string;
  base_price: string | number;
  mrp: string | number | null;
  selling_price: string | number | null;
  gst_rate: string | number;
  tax_inclusive: boolean;
  display_stock: number;
  low_stock_threshold: number;
  unit: string;
  weight_kg: string | number | null;
  dimensions_json: { length?: number; width?: number; height?: number } | null;
  attributes_json: Record<string, string> | null;
  is_active: boolean;
  status: 'DRAFT' | 'ACTIVE' | 'ARCHIVED';
  is_featured: boolean;
  primary_image_url: string | null;
  discount_percent: number;
  images?: ProductImage[];
}

export interface UserAddress {
  id: number;
  user_id: number;
  full_name: string;
  phone: string;
  address_line1: string;
  address_line2: string | null;
  city: string;
  state_code: string;
  pincode: string;
  is_default: boolean;
}

export interface OrderItem {
  id: number;
  order_id: string;
  product_id: number;
  sku: string;
  quantity: number;
  unit_price: string | number;
  gst_rate: string | number;
}

export interface Order {
  id: string;
  user_id: number;
  status: OrderStatus;
  fulfillment_status?: FulfillmentStatus;
  subtotal: string | number;
  shipping_state_code: string;
  shipping_address_json: {
    full_name?: string;
    phone?: string;
    address_line1?: string;
    address_line2?: string | null;
    city?: string;
    state_code?: string;
    pincode?: string;
  } | null;
  buyer_gstin: string | null;
  payment_method: string;
  invoice_number: string | null;
  failure_reason: string | null;
  shipped_at?: string | null;
  delivered_at?: string | null;
  created_at: string;
  updated_at: string;
  items?: OrderItem[];
  user?: Pick<User, 'id' | 'name' | 'email' | 'gstin' | 'state_code'>;
}

export interface BillingInventoryItem {
  sku: string;
  available_qty: number;
  reserved_qty: number;
  low_stock_threshold: number;
  is_low_stock: boolean;
  updated_at: string;
}

export interface AdminDashboardOrders {
  status_counts: Record<OrderStatus, number>;
  total_orders: number;
  daily_volume: Array<{ date: string; orders: number; confirmed_subtotal: string | number }>;
  recent_orders: Order[];
  attention_orders: Order[];
}

export type DashboardGranularity = 'day' | 'month' | 'year';

export interface BillingDashboardReport {
  granularity: DashboardGranularity;
  this_month: {
    invoice_count: number;
    gross_revenue: number;
    taxable_value: number;
    cgst: number;
    sgst: number;
    igst: number;
    total_gst: number;
  };
  all_time: {
    invoice_count: number;
    gross_revenue: number;
    taxable_value: number;
    cgst: number;
    sgst: number;
    igst: number;
    total_gst: number;
  };
  revenue_series: Array<{
    period: string;
    label: string;
    revenue: number;
    taxable: number;
    gst: number;
    invoices: number;
  }>;
  low_stock_count: number;
  low_stock_skus: Array<{
    sku: string;
    available_qty: number;
    low_stock_threshold: number;
  }>;
  supply_mix?: {
    intra_state: { count: number; revenue: number };
    inter_state: { count: number; revenue: number };
    international: { count: number; revenue: number };
  };
}

export interface GstBucketSummary {
  invoice_count: number;
  taxable_amount: number;
  cgst: number;
  sgst: number;
  igst: number;
  grand_total: number;
}

export interface GstDetailedReport {
  totals: GstBucketSummary;
  b2b: GstBucketSummary;
  b2c: GstBucketSummary;
  hsn_summary: Array<{
    hsn_code: string;
    total_qty: number;
    taxable_amount: number;
    cgst: number;
    sgst: number;
    igst: number;
    grand_total: number;
  }>;
  invoices: Array<{
    invoice_number: string;
    order_id: string;
    issued_at: string;
    buyer_name: string;
    buyer_gstin: string | null;
    buyer_state_code: string;
    is_b2b: boolean;
    taxable_amount: number;
    cgst: number;
    sgst: number;
    igst: number;
    grand_total: number;
  }>;
}

export const SELLER_STATE_CODE = '33';
export const EXPORT_STATE_CODE = '96';

export const INDIAN_STATE_CODES: Array<{ code: string; name: string }> = [
  { code: '33', name: 'Tamil Nadu (33)' },
  { code: '29', name: 'Karnataka (29)' },
  { code: '27', name: 'Maharashtra (27)' },
  { code: '07', name: 'Delhi (07)' },
  { code: '36', name: 'Telangana (36)' },
  { code: '24', name: 'Gujarat (24)' },
  { code: '19', name: 'West Bengal (19)' },
  { code: '32', name: 'Kerala (32)' },
  { code: '09', name: 'Uttar Pradesh (09)' },
  { code: '08', name: 'Rajasthan (08)' },
  { code: '96', name: 'International / Export (96)' },
];
