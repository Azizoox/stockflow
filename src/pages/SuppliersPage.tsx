import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Pencil, Plus, Trash2, Truck } from "lucide-react";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/ConfirmDialog";
import { EmptyState } from "@/components/EmptyState";
import { ErrorBanner } from "@/components/ErrorBanner";
import { Field } from "@/components/Field";
import { PageHeader } from "@/components/PageHeader";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { deleteSupplier, listSuppliers, saveSupplier } from "@/lib/data";
import { supplierSchema, type SupplierValues } from "@/lib/schemas";
import { emptyToNull } from "@/lib/utils";
import type { Supplier } from "@/types";

const emptyValues: SupplierValues = { name: "", phone: "", email: "", address: "", notes: "" };

export function SuppliersPage() {
  const [rows, setRows] = useState<Supplier[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState<Supplier | "new" | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Supplier | null>(null);
  const [deleting, setDeleting] = useState(false);
  const form = useForm<SupplierValues>({ resolver: zodResolver(supplierSchema), defaultValues: emptyValues });

  useEffect(() => {
    document.title = "الموردون | عملية STOCK";
  }, []);

  async function load() {
    setLoading(true);
    try {
      setRows(await listSuppliers());
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحميل الموردين");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function openCreate() {
    form.reset(emptyValues);
    setEditor("new");
  }

  function openEdit(supplier: Supplier) {
    form.reset({
      name: supplier.name,
      phone: supplier.phone ?? "",
      email: supplier.email ?? "",
      address: supplier.address ?? "",
      notes: supplier.notes ?? "",
    });
    setEditor(supplier);
  }

  async function onSubmit(values: SupplierValues) {
    try {
      const id = editor && editor !== "new" ? editor.id : null;
      await saveSupplier(id, {
        name: values.name,
        phone: emptyToNull(values.phone),
        email: emptyToNull(values.email),
        address: emptyToNull(values.address),
        notes: emptyToNull(values.notes),
      });
      toast.success(id ? "تم تحديث المورد" : "تمت إضافة المورد");
      setEditor(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر حفظ المورد");
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteSupplier(pendingDelete.id);
      toast.success("تم حذف المورد");
      setPendingDelete(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر حذف المورد");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="الموردون"
        description="بيانات التواصل مع دور النشر والموردين الذين تُشترى منهم الكتب والمنتجات."
        action={
          <Button type="button" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            مورد جديد
          </Button>
        }
      />
      {error ? <ErrorBanner message={error} /> : null}
      {loading ? (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          جارٍ التحميل...
        </div>
      ) : rows.length === 0 ? (
        <EmptyState icon={Truck} title="لا يوجد موردون" description="أضف مورداً لربطه بالمنتجات عند الشراء." action={<Button onClick={openCreate}>إضافة مورد</Button>} />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>الاسم</TableHead>
                <TableHead>الهاتف</TableHead>
                <TableHead>البريد</TableHead>
                <TableHead>العنوان</TableHead>
                <TableHead>إجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((supplier) => (
                <TableRow key={supplier.id}>
                  <TableCell>
                    <p className="font-bold text-slate-900">{supplier.name}</p>
                    {supplier.notes ? <p className="text-xs text-slate-500">{supplier.notes}</p> : null}
                  </TableCell>
                  <TableCell>{supplier.phone || "—"}</TableCell>
                  <TableCell>{supplier.email || "—"}</TableCell>
                  <TableCell>{supplier.address || "—"}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button type="button" size="icon" variant="ghost" onClick={() => openEdit(supplier)} aria-label="تعديل">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button type="button" size="icon" variant="ghost" className="text-red-600" onClick={() => setPendingDelete(supplier)} aria-label="حذف">
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </Card>
      )}

      <Dialog open={editor !== null} onOpenChange={(open) => !open && setEditor(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>{editor && editor !== "new" ? "تعديل المورد" : "مورد جديد"}</DialogTitle>
          </DialogHeader>
          <form className="grid gap-4 sm:grid-cols-2" onSubmit={form.handleSubmit(onSubmit)}>
            <div className="sm:col-span-2">
              <Field label="الاسم" error={form.formState.errors.name?.message}>
                <Input {...form.register("name")} />
              </Field>
            </div>
            <Field label="الهاتف" error={form.formState.errors.phone?.message}>
              <Input {...form.register("phone")} />
            </Field>
            <Field label="البريد الإلكتروني" error={form.formState.errors.email?.message}>
              <Input type="email" {...form.register("email")} />
            </Field>
            <div className="sm:col-span-2">
              <Field label="العنوان" error={form.formState.errors.address?.message}>
                <Input {...form.register("address")} />
              </Field>
            </div>
            <div className="sm:col-span-2">
              <Field label="ملاحظات" error={form.formState.errors.notes?.message}>
                <Textarea {...form.register("notes")} />
              </Field>
            </div>
            <DialogFooter className="sm:col-span-2">
              <Button type="button" variant="outline" onClick={() => setEditor(null)}>
                إلغاء
              </Button>
              <Button type="submit" disabled={form.formState.isSubmitting}>
                حفظ
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={pendingDelete !== null}
        title="حذف المورد"
        description="ستبقى المنتجات، لكن سيُزال ارتباطها بهذا المورد."
        loading={deleting}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
