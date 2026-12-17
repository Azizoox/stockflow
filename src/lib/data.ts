import { getErrorMessage } from "@/lib/errors";
import { sixMonthsAgoISO } from "@/lib/format";
import { getSupabase } from "@/lib/supabase";
import type {
  Category,
  DashboardStats,
  PageResult,
  Product,
  ProductInput,
  ProductOption,
  StockMovement,
  Supplier,
} from "@/types";

const EXPORT_LIMIT = 5000;

function fail(error: { message?: string; code?: string; details?: string } | null): asserts error is null {
  if (error) throw new Error(getErrorMessage(error));
}

function asNumber(value: unknown) {
  return Number(value ?? 0);
}

function mapProduct(row: Record<string, unknown>): Product {
  return {
    id: String(row.id),
    name: String(row.name),
    sku: String(row.sku),
    barcode: (row.barcode as string | null) ?? null,
    purchase_price: asNumber(row.purchase_price),
    selling_price: asNumber(row.selling_price),
    quantity: asNumber(row.quantity),
    min_stock: asNumber(row.min_stock),
    category_id: (row.category_id as string | null) ?? null,
    supplier_id: (row.supplier_id as string | null) ?? null,
    category_name: (row.category_name as string | null) ?? null,
    supplier_name: (row.supplier_name as string | null) ?? null,
    is_low: Boolean(row.is_low),
    created_at: String(row.created_at),
    updated_at: String(row.updated_at),
  };
}

function mapMovement(row: Record<string, unknown>): StockMovement {
  return {
    id: String(row.id),
    product_id: String(row.product_id),
    type: row.type === "out" ? "out" : "in",
    quantity: asNumber(row.quantity),
    movement_date: String(row.movement_date),
    reason: (row.reason as string | null) ?? null,
    created_at: String(row.created_at),
    product_name: String(row.product_name ?? ""),
    product_sku: String(row.product_sku ?? ""),
  };
}

function sanitizeSearch(value: string) {
  return value.replace(/[%_,()]/g, " ").trim();
}

export async function fetchDashboardStats(): Promise<DashboardStats> {
  const { data, error } = await getSupabase().rpc("dashboard_stats");
  fail(error);
  const stats = (data ?? {}) as Record<string, unknown>;
  return {
    products_count: asNumber(stats.products_count),
    stock_quantity: asNumber(stats.stock_quantity),
    inventory_value: asNumber(stats.inventory_value),
    low_stock_count: asNumber(stats.low_stock_count),
  };
}

export async function fetchLowStock(limit = 6) {
  const { data, error } = await getSupabase()
    .from("products_view")
    .select("id, name, sku, quantity, min_stock, is_low")
    .eq("is_low", true)
    .order("quantity", { ascending: true })
    .limit(limit);
  fail(error);
  return (data ?? []).map((row) => mapProduct(row as Record<string, unknown>));
}

export async function fetchRecentMovements(limit = 6) {
  const { data, error } = await getSupabase()
    .from("stock_movements_view")
    .select("*")
    .order("created_at", { ascending: false })
    .limit(limit);
  fail(error);
  return (data ?? []).map((row) => mapMovement(row as Record<string, unknown>));
}

export async function fetchMonthlyActivity() {
  const { data, error } = await getSupabase()
    .from("stock_movements_view")
    .select("type, quantity, movement_date")
    .gte("movement_date", sixMonthsAgoISO());
  fail(error);
  return (data ?? []).map((row) => ({
    type: row.type === "out" ? ("out" as const) : ("in" as const),
    quantity: asNumber(row.quantity),
    movement_date: String(row.movement_date),
  }));
}

export async function listCategories() {
  const { data, error } = await getSupabase()
    .from("categories")
    .select("id, name, description, created_at")
    .order("name");
  fail(error);
  return (data ?? []) as Category[];
}

export async function saveCategory(id: string | null, input: { name: string; description: string | null }) {
  const client = getSupabase();
  const payload = { name: input.name.trim(), description: input.description };
  const query = id
    ? client.from("categories").update(payload).eq("id", id)
    : client.from("categories").insert(payload);
  const { error } = await query;
  fail(error);
}

export async function deleteCategory(id: string) {
  const { error } = await getSupabase().from("categories").delete().eq("id", id);
  fail(error);
}

export async function listSuppliers() {
  const { data, error } = await getSupabase()
    .from("suppliers")
    .select("id, name, phone, email, address, notes, created_at")
    .order("name");
  fail(error);
  return (data ?? []) as Supplier[];
}

export async function saveSupplier(
  id: string | null,
  input: {
    name: string;
    phone: string | null;
    email: string | null;
    address: string | null;
    notes: string | null;
  },
) {
  const client = getSupabase();
  const payload = {
    name: input.name.trim(),
    phone: input.phone,
    email: input.email,
    address: input.address,
    notes: input.notes,
  };
  const query = id ? client.from("suppliers").update(payload).eq("id", id) : client.from("suppliers").insert(payload);
  const { error } = await query;
  fail(error);
}

export async function deleteSupplier(id: string) {
  const { error } = await getSupabase().from("suppliers").delete().eq("id", id);
  fail(error);
}

type ProductQuery = {
  search?: string;
  categoryId?: string;
  lowOnly?: boolean;
  page?: number;
  pageSize?: number;
};

function productQuery(filters: ProductQuery, from?: number, to?: number) {
  let query = getSupabase().from("products_view").select("*", { count: "exact" });
  const search = sanitizeSearch(filters.search ?? "");
  if (search) {
    query = query.or(
      `name.ilike.%${search}%,sku.ilike.%${search}%,barcode.ilike.%${search}%,category_name.ilike.%${search}%,supplier_name.ilike.%${search}%`,
    );
  }
  if (filters.categoryId) query = query.eq("category_id", filters.categoryId);
  if (filters.lowOnly) query = query.eq("is_low", true);
  query = query.order("name");
  if (from != null && to != null) query = query.range(from, to);
  return query;
}

export async function listProducts(filters: ProductQuery): Promise<PageResult<Product>> {
  const page = filters.page ?? 0;
  const pageSize = filters.pageSize ?? 8;
  const from = page * pageSize;
  const { data, error, count } = await productQuery(filters, from, from + pageSize - 1);
  fail(error);
  return {
    rows: (data ?? []).map((row) => mapProduct(row as Record<string, unknown>)),
    count: count ?? 0,
  };
}

export async function listAllProducts(filters: ProductQuery) {
  const { data, error, count } = await productQuery(filters, 0, EXPORT_LIMIT - 1);
  fail(error);
  return {
    rows: (data ?? []).map((row) => mapProduct(row as Record<string, unknown>)),
    count: count ?? 0,
    truncated: (count ?? 0) > EXPORT_LIMIT,
  };
}

export async function listProductOptions() {
  const { data, error } = await getSupabase()
    .from("products")
    .select("id, name, sku, quantity")
    .order("name")
    .limit(1000);
  fail(error);
  return (data ?? []).map((row) => ({
    id: String(row.id),
    name: String(row.name),
    sku: String(row.sku),
    quantity: asNumber(row.quantity),
  })) satisfies ProductOption[];
}

export async function createProduct(input: ProductInput) {
  const { error } = await getSupabase().rpc("create_product", {
    p_name: input.name,
    p_sku: input.sku,
    p_barcode: input.barcode,
    p_purchase_price: input.purchase_price,
    p_selling_price: input.selling_price,
    p_quantity: input.quantity,
    p_min_stock: input.min_stock,
    p_category_id: input.category_id,
    p_supplier_id: input.supplier_id,
  });
  fail(error);
}

export async function updateProduct(id: string, input: Omit<ProductInput, "quantity">) {
  const { error } = await getSupabase()
    .from("products")
    .update({
      name: input.name,
      sku: input.sku,
      barcode: input.barcode,
      purchase_price: input.purchase_price,
      selling_price: input.selling_price,
      min_stock: input.min_stock,
      category_id: input.category_id,
      supplier_id: input.supplier_id,
    })
    .eq("id", id);
  fail(error);
}

export async function deleteProduct(id: string) {
  const { error } = await getSupabase().from("products").delete().eq("id", id);
  fail(error);
}

type MovementQuery = {
  search?: string;
  type?: "in" | "out" | "";
  productId?: string;
  from?: string;
  to?: string;
  page?: number;
  pageSize?: number;
};

function movementQuery(filters: MovementQuery, from?: number, to?: number) {
  let query = getSupabase().from("stock_movements_view").select("*", { count: "exact" });
  const search = sanitizeSearch(filters.search ?? "");
  if (search) query = query.or(`product_name.ilike.%${search}%,product_sku.ilike.%${search}%,reason.ilike.%${search}%`);
  if (filters.type) query = query.eq("type", filters.type);
  if (filters.productId) query = query.eq("product_id", filters.productId);
  if (filters.from) query = query.gte("movement_date", filters.from);
  if (filters.to) query = query.lte("movement_date", filters.to);
  query = query.order("movement_date", { ascending: false }).order("created_at", { ascending: false });
  if (from != null && to != null) query = query.range(from, to);
  return query;
}

export async function listMovements(filters: MovementQuery): Promise<PageResult<StockMovement>> {
  const page = filters.page ?? 0;
  const pageSize = filters.pageSize ?? 8;
  const start = page * pageSize;
  const { data, error, count } = await movementQuery(filters, start, start + pageSize - 1);
  fail(error);
  return {
    rows: (data ?? []).map((row) => mapMovement(row as Record<string, unknown>)),
    count: count ?? 0,
  };
}

export async function listAllMovements(filters: MovementQuery) {
  const { data, error, count } = await movementQuery(filters, 0, EXPORT_LIMIT - 1);
  fail(error);
  return {
    rows: (data ?? []).map((row) => mapMovement(row as Record<string, unknown>)),
    count: count ?? 0,
    truncated: (count ?? 0) > EXPORT_LIMIT,
  };
}

export async function applyMovement(input: {
  product_id: string;
  type: "in" | "out";
  quantity: number;
  movement_date: string;
  reason: string;
}) {
  const { error } = await getSupabase().rpc("apply_stock_movement", {
    p_product_id: input.product_id,
    p_type: input.type,
    p_quantity: input.quantity,
    p_movement_date: input.movement_date,
    p_reason: input.reason,
  });
  fail(error);
}
