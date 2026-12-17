import { useEffect, useState } from "react";
import { Download, FileBarChart, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/EmptyState";
import { ErrorBanner } from "@/components/ErrorBanner";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { downloadCsv } from "@/lib/csv";
import { listAllMovements, listAllProducts, listMovements, listProductOptions, listProducts } from "@/lib/data";
import { formatDate, formatMoney, formatNumber, movementLabel } from "@/lib/format";
import { monthStartISO, todayISO } from "@/lib/utils";
import type { Product, ProductOption, StockMovement } from "@/types";

const PAGE_SIZE = 8;

export function ReportsPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [productCount, setProductCount] = useState(0);
  const [productPage, setProductPage] = useState(0);
  const [lowOnly, setLowOnly] = useState(false);
  const [productSearch, setProductSearch] = useState("");
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [movementCount, setMovementCount] = useState(0);
  const [movementPage, setMovementPage] = useState(0);
  const [options, setOptions] = useState<ProductOption[]>([]);
  const [productId, setProductId] = useState("");
  const [type, setType] = useState<"" | "in" | "out">("");
  const [from, setFrom] = useState(monthStartISO());
  const [to, setTo] = useState(todayISO());
  const [loadingProducts, setLoadingProducts] = useState(true);
  const [loadingMoves, setLoadingMoves] = useState(true);
  const [error, setError] = useState("");
  const [exporting, setExporting] = useState<"inventory" | "movements" | null>(null);

  useEffect(() => {
    document.title = "التقارير | عملية STOCK";
  }, []);

  useEffect(() => {
    setProductPage(0);
  }, [lowOnly, productSearch]);

  useEffect(() => {
    setMovementPage(0);
  }, [productId, type, from, to]);

  useEffect(() => {
    let active = true;
    listProductOptions()
      .then((data) => {
        if (active) setOptions(data);
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    setLoadingProducts(true);
    listProducts({ search: productSearch, lowOnly, page: productPage, pageSize: PAGE_SIZE })
      .then((result) => {
        if (!active) return;
        setProducts(result.rows);
        setProductCount(result.count);
        setError("");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "تعذر تحميل تقرير المخزون");
      })
      .finally(() => {
        if (active) setLoadingProducts(false);
      });
    return () => {
      active = false;
    };
  }, [productSearch, lowOnly, productPage]);

  useEffect(() => {
    let active = true;
    setLoadingMoves(true);
    listMovements({ productId, type, from, to, page: movementPage, pageSize: PAGE_SIZE })
      .then((result) => {
        if (!active) return;
        setMovements(result.rows);
        setMovementCount(result.count);
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "تعذر تحميل تقرير الحركات");
      })
      .finally(() => {
        if (active) setLoadingMoves(false);
      });
    return () => {
      active = false;
    };
  }, [productId, type, from, to, movementPage]);

  async function exportInventory() {
    setExporting("inventory");
    try {
      const result = await listAllProducts({ search: productSearch, lowOnly });
      if (result.rows.length === 0) {
        toast.error("لا توجد بيانات للتصدير");
        return;
      }
      downloadCsv(
        "تقرير-المخزون.csv",
        ["الاسم", "SKU", "الباركود", "التصنيف", "المورد", "الكمية", "الحد الأدنى", "سعر الشراء", "سعر البيع", "قيمة المخزون", "الحالة"],
        result.rows.map((product) => [
          product.name,
          product.sku,
          product.barcode,
          product.category_name,
          product.supplier_name,
          product.quantity,
          product.min_stock,
          product.purchase_price,
          product.selling_price,
          Number((product.quantity * product.purchase_price).toFixed(2)),
          product.is_low ? "منخفض" : "متوفر",
        ]),
      );
      toast.success(result.truncated ? "تم التصدير لأول 5000 صف" : "تم تصدير تقرير المخزون");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر التصدير");
    } finally {
      setExporting(null);
    }
  }

  async function exportMovements() {
    setExporting("movements");
    try {
      const result = await listAllMovements({ productId, type, from, to });
      if (result.rows.length === 0) {
        toast.error("لا توجد حركات للتصدير");
        return;
      }
      downloadCsv(
        "تقرير-حركات-المخزون.csv",
        ["التاريخ", "المنتج", "SKU", "النوع", "الكمية", "السبب"],
        result.rows.map((row) => [
          row.movement_date,
          row.product_name,
          row.product_sku,
          movementLabel(row.type),
          row.quantity,
          row.reason,
        ]),
      );
      toast.success(result.truncated ? "تم التصدير لأول 5000 حركة" : "تم تصدير تقرير الحركات");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر التصدير");
    } finally {
      setExporting(null);
    }
  }

  return (
    <div className="space-y-8">
      <PageHeader title="التقارير" description="تقرير المخزون وتقرير حركات الوارد والصادر، مع تصدير CSV." />
      {error ? <ErrorBanner message={error} /> : null}

      <section>
        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-extrabold">تقرير المخزون</h2>
          <Button type="button" variant="outline" onClick={exportInventory} disabled={exporting !== null}>
            {exporting === "inventory" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            تصدير CSV
          </Button>
        </div>
        <Card className="mb-3 p-4">
          <div className="grid gap-3 md:grid-cols-[1fr_180px]">
            <Input value={productSearch} onChange={(event) => setProductSearch(event.target.value)} placeholder="بحث في التقرير" />
            <Select value={lowOnly ? "low" : "all"} onChange={(event) => setLowOnly(event.target.value === "low")}>
              <option value="all">كل المنتجات</option>
              <option value="low">منخفض المخزون فقط</option>
            </Select>
          </div>
        </Card>
        {loadingProducts ? (
          <p className="text-sm text-slate-500">جارٍ تحميل التقرير...</p>
        ) : products.length === 0 ? (
          <EmptyState icon={FileBarChart} title="لا توجد نتائج" description="غيّر البحث أو أضف منتجات أولاً." />
        ) : (
          <Card>
            <CardHeader className="pb-2">
              <CardTitle>قيمة المخزون حسب سعر الشراء</CardTitle>
            </CardHeader>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>المنتج</TableHead>
                  <TableHead>الكمية</TableHead>
                  <TableHead>سعر الشراء</TableHead>
                  <TableHead>القيمة</TableHead>
                  <TableHead>الحالة</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {products.map((product) => (
                  <TableRow key={product.id}>
                    <TableCell>
                      <p className="font-bold text-slate-900">{product.name}</p>
                      <p className="text-xs text-slate-500">{product.sku}</p>
                    </TableCell>
                    <TableCell>{formatNumber(product.quantity)}</TableCell>
                    <TableCell>{formatMoney(product.purchase_price)}</TableCell>
                    <TableCell className="font-semibold">{formatMoney(product.quantity * product.purchase_price)}</TableCell>
                    <TableCell>
                      {product.is_low ? <Badge variant="danger">منخفض</Badge> : <Badge variant="success">متوفر</Badge>}
                    </TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination page={productPage} pageSize={PAGE_SIZE} count={productCount} onPage={setProductPage} />
          </Card>
        )}
      </section>

      <section>
        <div className="mb-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-lg font-extrabold">تقرير حركات المخزون</h2>
          <Button type="button" variant="outline" onClick={exportMovements} disabled={exporting !== null}>
            {exporting === "movements" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            تصدير CSV
          </Button>
        </div>
        <Card className="mb-3 p-4">
          <div className="grid gap-3 md:grid-cols-4">
            <Select value={productId} onChange={(event) => setProductId(event.target.value)}>
              <option value="">كل المنتجات</option>
              {options.map((option) => (
                <option key={option.id} value={option.id}>
                  {option.name}
                </option>
              ))}
            </Select>
            <Select value={type} onChange={(event) => setType(event.target.value as "" | "in" | "out")}>
              <option value="">كل الأنواع</option>
              <option value="in">وارد</option>
              <option value="out">صادر</option>
            </Select>
            <Input type="date" value={from} onChange={(event) => setFrom(event.target.value)} aria-label="من تاريخ" />
            <Input type="date" value={to} onChange={(event) => setTo(event.target.value)} aria-label="إلى تاريخ" />
          </div>
        </Card>
        {loadingMoves ? (
          <p className="text-sm text-slate-500">جارٍ تحميل الحركات...</p>
        ) : movements.length === 0 ? (
          <EmptyState icon={FileBarChart} title="لا توجد حركات في هذه الفترة" description="وسّع نطاق التاريخ أو أزل عوامل التصفية." />
        ) : (
          <Card>
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>التاريخ</TableHead>
                  <TableHead>المنتج</TableHead>
                  <TableHead>النوع</TableHead>
                  <TableHead>الكمية</TableHead>
                  <TableHead>السبب</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {movements.map((row) => (
                  <TableRow key={row.id}>
                    <TableCell>{formatDate(row.movement_date)}</TableCell>
                    <TableCell className="font-bold text-slate-900">{row.product_name}</TableCell>
                    <TableCell>
                      <Badge variant={row.type === "in" ? "success" : "warning"}>{movementLabel(row.type)}</Badge>
                    </TableCell>
                    <TableCell>{formatNumber(row.quantity)}</TableCell>
                    <TableCell>{row.reason || "—"}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
            <Pagination page={movementPage} pageSize={PAGE_SIZE} count={movementCount} onPage={setMovementPage} />
          </Card>
        )}
      </section>
    </div>
  );
}
