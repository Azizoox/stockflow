import { Button } from "@/components/ui/button";

export function Pagination({
  page,
  pageSize,
  count,
  onPage,
}: {
  page: number;
  pageSize: number;
  count: number;
  onPage: (page: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(count / pageSize));
  if (count <= pageSize) return null;
  const from = page * pageSize + 1;
  const to = Math.min(count, (page + 1) * pageSize);
  return (
    <div className="flex flex-col gap-3 border-t border-slate-100 px-4 py-3 sm:flex-row sm:items-center sm:justify-between">
      <p className="text-xs text-slate-500">
        عرض {from}–{to} من {count}
      </p>
      <div className="flex items-center gap-2">
        <Button type="button" variant="outline" size="sm" disabled={page <= 0} onClick={() => onPage(page - 1)}>
          السابق
        </Button>
        <span className="text-xs text-slate-500">
          {page + 1} / {pages}
        </span>
        <Button type="button" variant="outline" size="sm" disabled={page + 1 >= pages} onClick={() => onPage(page + 1)}>
          التالي
        </Button>
      </div>
    </div>
  );
}
