import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowDownToLine, ArrowLeftRight, ArrowUpFromLine, Loader2, Search } from "lucide-react";
import { toast } from "sonner";
import { EmptyState } from "@/components/EmptyState";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Field } from "@/components/Field";
import { PageHeader } from "@/components/PageHeader";
import { Pagination } from "@/components/Pagination";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Select } from "@/components/ui/select";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { applyMovement, listMovements, listProductOptions } from "@/lib/data";
import { formatDate, formatNumber, movementLabel } from "@/lib/format";
import { movementSchema, type MovementValues } from "@/lib/schemas";
import { todayISO } from "@/lib/utils";
import type { ProductOption, StockMovement } from "@/types";

const PAGE_SIZE = 8;

export function StockPage() {
  const [products, setProducts] = useState<ProductOption[]>([]);
  const [rows, setRows] = useState<StockMovement[]>([]);
  const [count, setCount] = useState(0);
  const [page, setPage] = useState(0);
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [type, setType] = useState<"" | "in" | "out">("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const form = useForm<MovementValues>({
    resolver: zodResolver(movementSchema),
    defaultValues: {
      product_id: "",
      type: "in",
      quantity: 1,
      movement_date: todayISO(),
      reason: "",
    },
  });
  const movementType = form.watch("type");

  useEffect(() => {
    document.title = "حركات المخزون | عملية STOCK";
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => setSearch(searchInput.trim()), 300);
    return () => window.clearTimeout(timer);
  }, [searchInput]);

  useEffect(() => {
    setPage(0);
  }, [search, type]);

  async function loadProducts() {
    setProducts(await listProductOptions());
  }

  async function loadMovements() {
    const result = await listMovements({ search, type, page, pageSize: PAGE_SIZE });
    setRows(result.rows);
    setCount(result.count);
  }

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([listProductOptions(), listMovements({ search, type, page, pageSize: PAGE_SIZE })])
      .then(([options, result]) => {
        if (!active) return;
        setProducts(options);
        setRows(result.rows);
        setCount(result.count);
        setError("");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "تعذر تحميل الحركات");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [search, type, page]);

  async function onSubmit(values: MovementValues) {
    try {
      await applyMovement(values);
      toast.success(values.type === "in" ? "تم تسجيل وارد المخزون" : "تم تسجيل صادر المخزون");
      form.reset({ ...values, quantity: 1, reason: "", movement_date: todayISO() });
      await Promise.all([loadProducts(), loadMovements()]);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر تسجيل الحركة");
    }
  }

  return (
    <div>
      <PageHeader
        title="حركات المخزون"
        description="أدخل الكميات الواردة أو أخرج المباعة. يُحسب الرصيد تلقائياً ولا يُسمح برصيد سالب."
      />
      {error ? <ErrorBanner message={error} /> : null}

      <Card className="mb-4">
        <CardHeader>
          <CardTitle>تسجيل حركة</CardTitle>
        </CardHeader>
        <CardContent>
          <form className="grid gap-4 md:grid-cols-2" onSubmit={form.handleSubmit(onSubmit)}>
            <div className="md:col-span-2 flex gap-2">
              <Button type="button" variant={movementType === "in" ? "default" : "outline"} onClick={() => form.setValue("type", "in")}>
                <ArrowDownToLine className="h-4 w-4" />
                وارد
              </Button>
              <Button type="button" variant={movementType === "out" ? "default" : "outline"} onClick={() => form.setValue("type", "out")}>
                <ArrowUpFromLine className="h-4 w-4" />
                صادر
              </Button>
            </div>
            <Field label="المنتج" error={form.formState.errors.product_id?.message}>
              <Select {...form.register("product_id")}>
                <option value="">اختر المنتج</option>
                {products.map((product) => (
                  <option key={product.id} value={product.id}>
                    {product.name} — المتاح {formatNumber(product.quantity)} ({product.sku})
                  </option>
                ))}
              </Select>
            </Field>
            <Field label="الكمية" error={form.formState.errors.quantity?.message}>
              <Input type="number" min="1" step="1" {...form.register("quantity")} />
            </Field>
            <Field label="تاريخ الحركة" error={form.formState.errors.movement_date?.message}>
              <Input type="date" {...form.register("movement_date")} />
            </Field>
            <Field label="السبب" error={form.formState.errors.reason?.message}>
              <Input placeholder="شراء، بيع، جرد، تالف..." {...form.register("reason")} />
            </Field>
            <div className="md:col-span-2">
              <Button type="submit" disabled={form.formState.isSubmitting || products.length === 0}>
                {form.formState.isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                حفظ الحركة
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card className="mb-4 p-4">
        <div className="grid gap-3 md:grid-cols-[1fr_180px]">
          <div className="relative">
            <Search className="pointer-events-none absolute start-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
            <Input value={searchInput} onChange={(event) => setSearchInput(event.target.value)} placeholder="بحث بالمنتج أو السبب" className="ps-9" />
          </div>
          <Select value={type} onChange={(event) => setType(event.target.value as "" | "in" | "out")}>
            <option value="">كل الحركات</option>
            <option value="in">وارد</option>
            <option value="out">صادر</option>
          </Select>
        </div>
      </Card>

      {loading ? (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          جارٍ تحميل السجل...
        </div>
      ) : rows.length === 0 ? (
        <EmptyState icon={ArrowLeftRight} title="لا توجد حركات" description="سجّل أول وارد أو صادر ليبدأ سجل المخزون." />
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
              {rows.map((row) => (
                <TableRow key={row.id}>
                  <TableCell>{formatDate(row.movement_date)}</TableCell>
                  <TableCell>
                    <p className="font-bold text-slate-900">{row.product_name}</p>
                    <p className="text-xs text-slate-500">{row.product_sku}</p>
                  </TableCell>
                  <TableCell>
                    <Badge variant={row.type === "in" ? "success" : "warning"}>{movementLabel(row.type)}</Badge>
                  </TableCell>
                  <TableCell className="font-semibold">{formatNumber(row.quantity)}</TableCell>
                  <TableCell>{row.reason || "—"}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
          <Pagination page={page} pageSize={PAGE_SIZE} count={count} onPage={setPage} />
        </Card>
      )}
    </div>
  );
}
