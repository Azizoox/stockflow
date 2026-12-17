import { Loader2 } from "lucide-react";

export function FullScreenLoader({ label = "جارٍ التحميل..." }: { label?: string }) {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50">
      <div className="flex flex-col items-center gap-3 text-slate-500">
        <img src="/logo.jpg" alt="مكتبة الرسالة" className="h-16 w-16 rounded-full object-cover ring-4 ring-white" />
        <Loader2 className="h-5 w-5 animate-spin text-blue-600" />
        <p className="text-sm">{label}</p>
      </div>
    </div>
  );
}
