import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { useSearchParams } from "react-router-dom";
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Download,
  Loader2,
  Minus,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
} from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Field } from "@/components/Field";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import {
  applyMovement,
  createProduct,
  deleteProduct,
  listAllProducts,
  listCategories,
  listProducts,
  listSuppliers,
  updateProduct,
} from "@/lib/data";
import { downloadProductsExcel } from "@/lib/productsExcel";
import { formatMoney, formatNumber } from "@/lib/format";
import { movementSchema, productSchema, type MovementValues, type ProductValues } from "@/lib/schemas";
import { emptyToNull, todayISO } from "@/lib/utils";
import type { Category, Product, Supplier } from "@/types";

const PAGE_SIZE = 8;
const REASONS = ["شراء", "بيع", "جرد", "تالف", "مرتجع عميل", "مرتجع مورد"];

const emptyValues: ProductValues = {
  name: "",
  sku: "",
  barcode: "",
  purchase_price: 0,
  selling_price: 0,
  quantity: 0,
  min_stock: 0,
  category_id: "",
  supplier_id: "",
};

export function ProductsPage() {
  const [searchParams] = useSearchParams();
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [categoryId, setCategoryId] = useState("");
  const [lowOnly, setLowOnly] = useState(searchParams.get("stock") === "low");
  const [page, setPage] = useState(0);
  const [rows, setRows] = useState<Product[]>([]);
  const [count, setCount] = useState(0);
  const [categories, setCategories] = useState<Category[]>([]);
  const [suppliers, setSuppliers] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState<Product | "new" | null>(null);
  const [stockProduct, setStockProduct] = useState<Product | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Product | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [exporting, setExporting] = useState(false);

  const form = useForm<ProductValues>({
    resolver: zodResolver(productSchema),
    defaultValues: emptyValues,
  });
  const stockForm = useForm<MovementValues>({
    resolver: zodResolver(movementSchema),
    defaultValues: {
      product_id: "",
      type: "in",
      quantity: 1,
      movement_date: todayISO(),
      reason: "شراء",
    },
  });
  const stockType = stockForm.watch("type");
  const stockQty = Number(stockForm.watch("quantity")) || 0;

  useEffect(() => {
    document.title = "المنتجات | عملية STOCK";
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setPage(0);
  }, [search, categoryId, lowOnly]);

  useEffect(() => {
    let active = true;
    listCategories()
      .then((data) => {
        if (active) setCategories(data);
      })
      .catch(() => undefined);
    listSuppliers()
      .then((data) => {
        if (active) setSuppliers(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    listProducts({ search, categoryId, lowOnly, page, pageSize: PAGE_SIZE })
      .then((result) => {
        if (!active) return;
        setRows(result.rows);
        setCount(result.count);
        setError("");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "تعذر تحميل المنتجات");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, categoryId, lowOnly, page]);

  function openCreate() {
    form.reset(emptyValues);
    setEditor("new");
  }

  function openStock(product: Product, type: "in" | "out") {
    stockForm.reset({
      product_id: product.id,
      type,
      quantity: 1,
      movement_date: todayISO(),
      reason: type === "in" ? "شراء" : "بيع",
    });
    setStockProduct(product);
  }

  function openEdit(product: Product) {
    form.reset({
      name: product.name,
      sku: product.sku,
      barcode: product.barcode ?? "",
      purchase_price: product.purchase_price,
      selling_price: product.selling_price,
      quantity: product.quantity,
      min_stock: product.min_stock,
      category_id: product.category_id ?? "",
      supplier_id: product.supplier_id ?? "",
    });
    setEditor(product);
  }

  async function reload() {
    const result = await listProducts({ search, categoryId, lowOnly, page, pageSize: PAGE_SIZE });
    setRows(result.rows);
    setCount(result.count);
  }

  async function onSubmit(values: ProductValues) {
    const payload = {
      name: values.name.trim(),
      sku: values.sku.trim(),
      barcode: emptyToNull(values.barcode),
      purchase_price: values.purchase_price,
      selling_price: values.selling_price,
      quantity: values.quantity,
      min_stock: values.min_stock,
      category_id: emptyToNull(values.category_id),
      supplier_id: emptyToNull(values.supplier_id),
    };
    try {
      if (editor && editor !== "new") {
        await updateProduct(editor.id, {
          name: payload.name,
          sku: payload.sku,
          barcode: payload.barcode,
          purchase_price: payload.purchase_price,
          selling_price: payload.selling_price,
          min_stock: payload.min_stock,
          category_id: payload.category_id,
          supplier_id: payload.supplier_id,
        });
        toast.success("تم تحديث المنتج");
      } else {
        await createProduct(payload);
        toast.success("تمت إضافة المنتج");
      }
      setEditor(null);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر حفظ المنتج");
    }
  }

  async function onStockSubmit(values: MovementValues) {
    if (!stockProduct) return;
    try {
      await applyMovement(values);
      toast.success(values.type === "in" ? "تم تسجيل وارد المخزون" : "تم تسجيل صادر المخزون");
      setStockProduct(null);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر تسجيل الحركة");
    }
  }

  async function exportProducts() {
    setExporting(true);
    try {
      const result = await listAllProducts({ search, categoryId, lowOnly });
      if (result.rows.length === 0) {
        toast.error("لا توجد منتجات للتصدير");
        return;
      }
      const stamp = todayISO();
      await downloadProductsExcel(result.rows, `منتجات-${stamp}.xlsx`);
      toast.success(result.truncated ? "تم تصدير أول 5000 منتج مطابق للبحث" : "تم تصدير المنتجات");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر التصدير");
    } finally {
      setExporting(false);
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteProduct(pendingDelete.id);
      toast.success("تم حذف المنتج");
      setPendingDelete(null);
      await reload();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر حذف المنتج");
    } finally {
      setDeleting(false);
    }
  }

  const isEdit = editor !== null && editor !== "new";
  const nextQuantity = stockProduct
    ? stockType === "in"
      ? stockProduct.quantity + stockQty
      : stockProduct.quantity - stockQty
    : 0;
  const stockBlocked = Boolean(stockProduct && stockType === "out" && stockQty > stockProduct.quantity);

  return (
    <div>
      <PageHeader
        title="المنتجات"
        description="إدارة كتب ومنتجات المكتبة: الرمز، السعر، الكمية، التصنيف والمورد."
        action={
          <div className="flex flex-wrap gap-2">
            <Button type="button" variant="outline" onClick={exportProducts} disabled={exporting}>
              {exporting ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
              تصدير Excel
            </Button>
            <Button type="button" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              منتج جديد
            </Button>
          </div>
        }
      />
      {error ? <ErrorBanner message={error} /> : null}
      <Card className="mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_220px_180px]">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input
              value={searchInput}
              onChange={(event) => setSearchInput(event.target.value)}
              placeholder="بحث بالاسم أو SKU أو الباركود أو التصنيف أو المورد"
              className="ps-9"
            />
          </div>
          <Select value={categoryId} onChange={(event) => setCategoryId(event.target.value)}>
            <option value="">كل التصنيفات</option>
            {categories.map((category) => (
              <option key={category.id} value={category.id}>
                {category.name}
              </option>
            ))}
          </Select>
          <Select value={lowOnly ? "low" : "all"} onChange={(event) => setLowOnly(event.target.value === "low")}>
            <option value="all">كل الكميات</option>
            <option value="low">منخفض المخزون</option>
          </Select>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          {count} منتج
          {search ? ` مطابق لـ «${search}»` : ""}
          {lowOnly ? " · منخفض المخزون فقط" : ""}
          . التصدير يشمل كل النتائج المطابقة، وليس الصفحة الحالية فقط.
        </p>
      </Card>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          جارٍ تحميل المنتجات...
        </div>
      ) : rows.length === 0 ? (
        <EmptyState
          icon={Package}
          title="لا توجد منتجات"
          description="أضف أول منتج للمكتبة أو عدّل عوامل البحث."
          action={
            <Button type="button" onClick={openCreate}>
              إضافة منتج
            </Button>
          }
        />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>المنتج</TableHead>
                <TableHead>التصنيف / المورد</TableHead>
                <TableHead>الكمية</TableHead>
                <TableHead>سعر الشراء</TableHead>
                <TableHead>سعر البيع</TableHead>
                <TableHead>الحالة</TableHead>
                <TableHead>إجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((product) => (
                <TableRow key={product.id}>
                  <TableCell>
                    <p className="font-bold text-slate-900">{product.name}</p>
                    <p className="text-xs text-slate-500">
                      {product.sku}
                      {product.barcode ? ` · ${product.barcode}` : ""}
                    </p>
                  </TableCell>
                  <TableCell>
                    <p>{product.category_name || "—"}</p>
                    <p className="text-xs text-slate-500">{product.supplier_name || "بدون مورد"}</p>
                  </TableCell>
                  <TableCell>
                    <p className="font-semibold">{formatNumber(product.quantity)}</p>
                    <p className="text-xs text-slate-500">الحد {formatNumber(product.min_stock)}</p>
                  </TableCell>
                  <TableCell>{formatMoney(product.purchase_price)}</TableCell>
                  <TableCell>{formatMoney(product.selling_price)}</TableCell>
                  <TableCell>
                    {product.is_low ? <Badge variant="danger">منخفض</Badge> : <Badge variant="success">متوفر</Badge>}
                  </TableCell>
                  <TableCell>
                    <div className="flex flex-wrap gap-1">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="text-emerald-700"
                        onClick={() => openStock(product, "in")}
                      >
                        <ArrowDownToLine className="h-3.5 w-3.5" />
                        وارد
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        className="text-amber-700"
                        onClick={() => openStock(product, "out")}
                      >
                        <ArrowUpFromLine className="h-3.5 w-3.5" />
                        صادر
                      </Button>
                      <Button type="button" size="icon" variant="ghost" onClick={() => openEdit(product)} aria-label="تعديل">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        type="button"
                        size="icon"
                        variant="ghost"
                        className="text-red-600"
                        onClick={() => setPendingDelete(product)}
                        aria-label="حذف"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPage={setPage} />
        </Card>
      )}

      <Dialog open={editor !== null} onOpenChange={(open) => !open && setEditor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{isEdit ? "تعديل المنتج" : "منتج جديد"}</DialogTitle>
          </DialogHeader>
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={form.handleSubmit(onSubmit)}>
            <div className="sm:col-span-2">
              <Field label="اسم المنتج" error={form.formState.errors.name?.message}>
                <Input {...form.register("name")} />
              </Field>
            </div>
            <Field label="رمز SKU" error={form.formState.errors.sku?.message}>
              <Input {...form.register("sku")} />
            </Field>
            <Field label="الباركود" error={form.formState.errors.barcode?.message}>
              <Input {...form.register("barcode")} />
            </Field>
            <Field label="سعر الشراء" error={form.formState.errors.purchase_price?.message}>
              <Input type="number" min="0" step="0.01" {...form.register("purchase_price")} />
            </Field>
            <Field label="سعر البيع" error={form.formState.errors.selling_price?.message}>
              <Input type="number" min="0" step="0.01" {...form.register("selling_price")} />
            </Field>
            {editor && editor !== "new" ? (
              <div className="sm:col-span-2 rounded-xl bg-blue-50 px-3 py-2 text-sm text-blue-800">
                الكمية الحالية {formatNumber(editor.quantity)}. غيّرها من زرّي «وارد» و«صادر» في الجدول حتى يبقى السجل دقيقاً.
              </div>
            ) : (
              <Field label="الكمية الافتتاحية" error={form.formState.errors.quantity?.message}>
                <Input type="number" min="0" step="1" {...form.register("quantity")} />
              </Field>
            )}
            <Field label="الحد الأدنى" error={form.formState.errors.min_stock?.message}>
              <Input type="number" min="0" step="1" {...form.register("min_stock")} />
            </Field>
            <Field label="التصنيف" error={form.formState.errors.category_id?.message}>
              <Select {...form.register("category_id")}>
                <option value="">بدون تصنيف</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="المورد" error={form.formState.errors.supplier_id?.message}>
              <Select {...form.register("supplier_id")}>
                <option value="">بدون مورد</option>
                {suppliers.map((supplier) => (
                  <option key={supplier.id} value={supplier.id}>
                    {supplier.name}
                  </option>
                ))}
              </Select>
            </Field>
            <DialogFooter className="sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => setEditor(null)}>
                إلغاء
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                {form.formState.isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                حفظ
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <Dialog open={stockProduct !== null} onOpenChange={(open) => !open && setStockProduct(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{stockType === "in" ? "وارد مخزون" : "صادر مخزون"}</DialogTitle>
            <DialogDescription>
              {stockProduct ? `${stockProduct.name} · ${stockProduct.sku}` : ""}
            </DialogDescription>
          </DialogHeader>
          {stockProduct ? (
            <form className="grid gap-4" onSubmit={stockForm.handleSubmit(onStockSubmit)}>
              <input type="hidden" {...stockForm.register("product_id")} />
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={stockType === "in" ? "default" : "outline"}
                  onClick={() => stockForm.setValue("type", "in")}
                >
                  <ArrowDownToLine className="h-4 w-4" />
                  وارد
                </Button>
                <Button
                  type="button"
                  variant={stockType === "out" ? "default" : "outline"}
                  className={stockType === "out" ? "border-amber-600 bg-amber-600 text-white hover:bg-amber-700" : ""}
                  onClick={() => stockForm.setValue("type", "out")}
                >
                  <ArrowUpFromLine className="h-4 w-4" />
                  صادر
                </Button>
              </div>
              <div className="grid grid-cols-3 gap-2 rounded-xl bg-slate-50 p-3 text-center text-sm">
                <div>
                  <p className="text-xs text-slate-500">الحالي</p>
                  <p className="font-bold">{formatNumber(stockProduct.quantity)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">{stockType === "in" ? "الزيادة" : "النقص"}</p>
                  <p className="font-bold">{formatNumber(stockQty)}</p>
                </div>
                <div>
                  <p className="text-xs text-slate-500">بعد الحركة</p>
                  <p className={`font-bold ${stockBlocked || nextQuantity <= stockProduct.min_stock ? "text-amber-700" : "text-emerald-700"}`}>
                    {formatNumber(Math.max(nextQuantity, 0))}
                  </p>
                </div>
              </div>
              <Field label="الكمية" error={stockForm.formState.errors.quantity?.message}>
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => stockForm.setValue("quantity", Math.max(1, stockQty - 1), { shouldValidate: true })}
                    aria-label="إنقاص الكمية"
                  >
                    <Minus className="h-4 w-4" />
                  </Button>
                  <Input type="number" min="1" step="1" {...stockForm.register("quantity")} />
                  <Button
                    type="button"
                    variant="outline"
                    size="icon"
                    onClick={() => stockForm.setValue("quantity", stockQty + 1, { shouldValidate: true })}
                    aria-label="زيادة الكمية"
                  >
                    <Plus className="h-4 w-4" />
                  </Button>
                </div>
              </Field>
              <Field label="تاريخ الحركة" error={stockForm.formState.errors.movement_date?.message}>
                <Input type="date" {...stockForm.register("movement_date")} />
              </Field>
              <Field label="السبب" error={stockForm.formState.errors.reason?.message}>
                <Input placeholder="شراء، بيع، جرد، تالف..." {...stockForm.register("reason")} />
              </Field>
              <div className="flex flex-wrap gap-2">
                {REASONS.map((reason) => (
                  <button
                    key={reason}
                    type="button"
                    className="rounded-full border border-slate-200 px-3 py-1 text-xs font-semibold text-slate-600 hover:bg-slate-50"
                    onClick={() => stockForm.setValue("reason", reason, { shouldValidate: true })}
                  >
                    {reason}
                  </button>
                ))}
              </div>
              {stockBlocked ? (
                <p className="text-sm text-red-600">الكمية غير كافية. المتاح {formatNumber(stockProduct.quantity)} فقط.</p>
              ) : null}
              <DialogFooter>
                <Button type="button" variant="outline" onClick={() => setStockProduct(null)}>
                  إلغاء
                </Button>
                <Button type="submit" disabled={stockForm.formState.isSubmitting || stockBlocked}>
                  {stockForm.formState.isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                  تسجيل الحركة
                </Button>
              </DialogFooter>
            </form>
          ) : null}
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="حذف المنتج"
        description={
          pendingDelete
            ? `سيتم حذف «${pendingDelete.name}» مع سجل حركاته. لا يمكن التراجع عن ذلك.`
            : ""
        }
        loading={deleting}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
