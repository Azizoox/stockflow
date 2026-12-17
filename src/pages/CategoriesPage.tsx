import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Pencil, Plus, Tags, Trash2 } from "lucide-react";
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
import { deleteCategory, listCategories, saveCategory } from "@/lib/data";
import { categorySchema, type CategoryValues } from "@/lib/schemas";
import { emptyToNull } from "@/lib/utils";
import type { Category } from "@/types";

export function CategoriesPage() {
  const [rows, setRows] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [editor, setEditor] = useState<Category | "new" | null>(null);
  const [pendingDelete, setPendingDelete] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);
  const form = useForm<CategoryValues>({
    resolver: zodResolver(categorySchema),
    defaultValues: { name: "", description: "" },
  });

  useEffect(() => {
    document.title = "التصنيفات | عملية STOCK";
  }, []);

  async function load() {
    setLoading(true);
    try {
      setRows(await listCategories());
      setError("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "تعذر تحميل التصنيفات");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function openCreate() {
    form.reset({ name: "", description: "" });
    setEditor("new");
  }

  function openEdit(category: Category) {
    form.reset({ name: category.name, description: category.description ?? "" });
    setEditor(category);
  }

  async function onSubmit(values: CategoryValues) {
    try {
      const id = editor && editor !== "new" ? editor.id : null;
      await saveCategory(id, { name: values.name, description: emptyToNull(values.description) });
      toast.success(id ? "تم تحديث التصنيف" : "تمت إضافة التصنيف");
      setEditor(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر حفظ التصنيف");
    }
  }

  async function confirmDelete() {
    if (!pendingDelete) return;
    setDeleting(true);
    try {
      await deleteCategory(pendingDelete.id);
      toast.success("تم حذف التصنيف");
      setPendingDelete(null);
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "تعذر حذف التصنيف");
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div>
      <PageHeader
        title="التصنيفات"
        description="نظّم منتجات المكتبة ضمن تصنيفات واضحة مثل الروايات، الدراسة، والقرطاسية."
        action={
          <Button type="button" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            تصنيف جديد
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
        <EmptyState icon={Tags} title="لا توجد تصنيفات" description="أضف تصنيفاً لربط المنتجات به لاحقاً." action={<Button onClick={openCreate}>إضافة تصنيف</Button>} />
      ) : (
        <Card>
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>الاسم</TableHead>
                <TableHead>الوصف</TableHead>
                <TableHead>إجراءات</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {rows.map((category) => (
                <TableRow key={category.id}>
                  <TableCell className="font-bold text-slate-900">{category.name}</TableCell>
                  <TableCell>{category.description || "—"}</TableCell>
                  <TableCell>
                    <div className="flex gap-1">
                      <Button type="button" size="icon" variant="ghost" onClick={() => openEdit(category)} aria-label="تعديل">
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button type="button" size="icon" variant="ghost" className="text-red-600" onClick={() => setPendingDelete(category)} aria-label="حذف">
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
            <DialogTitle>{editor && editor !== "new" ? "تعديل التصنيف" : "تصنيف جديد"}</DialogTitle>
          </DialogHeader>
          <form className="space-y-4" onSubmit={form.handleSubmit(onSubmit)}>
            <Field label="الاسم" error={form.formState.errors.name?.message}>
              <Input {...form.register("name")} />
            </Field>
            <Field label="الوصف" error={form.formState.errors.description?.message}>
              <Textarea {...form.register("description")} />
            </Field>
            <DialogFooter>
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
        title="حذف التصنيف"
        description="ستبقى المنتجات المرتبطة، لكن سيُزال تصنيفها."
        loading={deleting}
        onOpenChange={(open) => !open && setPendingDelete(null)}
        onConfirm={confirmDelete}
      />
    </div>
  );
}
