export type Profile = {
  id: string;
  full_name: string;
  created_at: string;
};

export type Category = {
  id: string;
  name: string;
  description: string | null;
  created_at: string;
};

export type Supplier = {
  id: string;
  name: string;
  phone: string | null;
  email: string | null;
  address: string | null;
  notes: string | null;
  created_at: string;
};

export type Product = {
  id: string;
  name: string;
  sku: string;
  barcode: string | null;
  purchase_price: number;
  selling_price: number;
  quantity: number;
  min_stock: number;
  category_id: string | null;
  supplier_id: string | null;
  category_name: string | null;
  supplier_name: string | null;
  is_low: boolean;
  created_at: string;
  updated_at: string;
};

export type ProductOption = {
  id: string;
  name: string;
  sku: string;
  quantity: number;
};

export type StockMovement = {
  id: string;
  product_id: string;
  type: "in" | "out";
  quantity: number;
  movement_date: string;
  reason: string | null;
  created_at: string;
  product_name: string;
  product_sku: string;
};

export type DashboardStats = {
  products_count: number;
  stock_quantity: number;
  inventory_value: number;
  low_stock_count: number;
};

export type ProductInput = {
  name: string;
  sku: string;
  barcode: string | null;
  purchase_price: number;
  selling_price: number;
  quantity: number;
  min_stock: number;
  category_id: string | null;
  supplier_id: string | null;
};

export type PageResult<T> = {
  rows: T[];
  count: number;
};
