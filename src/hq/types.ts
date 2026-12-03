export interface AdminIdentity {
  authUserId: string;
  medusaUserId: string | null;
  email: string;
  fullName: string;
  firstName: string;
  role: string;
  isSuperAdmin: boolean;
}

export interface HqStoreRecord {
  id: string;
  name: string;
  default_currency_code: string;
  default_sales_channel_id?: string | null;
  metadata: Record<string, any>;
  created_at: string;
  productCount?: number;
  liveProductCount?: number;
  orderCount?: number;
  grossPence?: number;
}

export interface HqOrderRecord {
  id: string;
  display_id: number;
  status: string;
  fulfillment_status: string;
  payment_status: string;
  email: string;
  currency_code: string;
  store_id?: string | null;
  store_name?: string;
  customer_id?: string | null;
  shipping_address_id?: string | null;
  shipping_city?: string;
  shipping_postcode?: string;
  total_pence: number;
  items_count: number;
  cart_id?: string | null;
  payment_provider?: string;
  tx_hash?: string | null;
  deposit_address?: string | null;
  invoice_url?: string | null;
  amount_usd?: number | null;
  is_crypto?: boolean;
  metadata?: Record<string, any>;
  created_at: string;
}

export interface HqProductRecord {
  id: string;
  title: string;
  subtitle?: string | null;
  status: string;
  thumbnail?: string | null;
  store_id?: string | null;
  store_name?: string;
  origin_country?: string | null;
  metadata: Record<string, any>;
  price_pence: number;
  total_stock: number;
  categories: Array<{ id: string; name: string }>;
  has_sales_channel: boolean;
  created_at: string;
}

export interface HqPayoutRecord {
  id: string;
  user_id: string;
  store_id: string;
  store_name?: string;
  merchant_email?: string;
  wallet_account_id?: string;
  amount: string | number;
  currency: string;
  status: string;
  reference: string;
  note?: string;
  bank_account_snapshot?: {
    bank_name?: string;
    sort_code?: string;
    account_number?: string;
    account_name?: string;
    iban?: string;
  };
  processed_at?: string | null;
  created_at: string;
}

export interface HqBankAccountSummary {
  id: string;
  user_id: string;
  store_id: string;
  store_name?: string;
  merchant_email?: string;
  bank_name: string;
  sort_code: string;
  account_last4: string;
  account_name: string;
  currency: string;
  is_verified: boolean;
  updated_at: string;
}

export interface HqInquiryRecord {
  id: string;
  name: string;
  shop_name: string;
  city: string;
  email: string;
  phone: string;
  message: string;
  created_at: string;
}

export interface HqUserRecord {
  id: string;
  email: string;
  first_name?: string | null;
  last_name?: string | null;
  role: string;
  store_id?: string | null;
  store_name?: string;
  wallet_id?: string | null;
  gbp_balance: number;
  created_at: string;
}

export interface HqShopperRecord {
  id: string;
  email: string;
  name: string;
  phone?: string;
  location: string;
  order_count: number;
  total_spent_pence: number;
  last_order_at?: string;
}

export interface HqPromoRecord {
  id: string;
  rule_id: string;
  code: string;
  is_disabled: boolean;
  rule_type: string;
  value: number;
  description: string;
  store_id?: string | null;
  store_name?: string;
  usage_count: number;
  usage_limit?: number | null;
  ends_at?: string | null;
  created_at: string;
}
