export function SetupPage() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-10">
      <div className="w-full max-w-xl rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="mb-6 flex items-center gap-3">
          <img src="/logo.jpg" alt="مكتبة الرسالة" className="h-14 w-14 rounded-full object-cover" />
          <div>
            <h1 className="text-xl font-extrabold text-slate-900">عملية STOCK</h1>
            <p className="text-sm text-slate-500">يلزم ربط التطبيق بمشروع Supabase قبل الاستخدام</p>
          </div>
        </div>
        <ol className="space-y-3 text-sm leading-7 text-slate-700">
          <li>1. أنشئ مشروعاً مجانياً على Supabase.</li>
          <li>2. افتح محرر SQL والصق محتوى الملف <span className="font-semibold">supabase/migrations/001_init.sql</span> ثم نفّذه.</li>
          <li>3. من إعدادات المشروع انسخ رابط المشروع والمفتاح العام Publishable key.</li>
          <li>4. انسخ <span className="font-semibold">.env.example</span> إلى <span className="font-semibold">.env</span> وضع القيمتين.</li>
          <li>5. أعد تشغيل الأمر <span className="font-semibold">npm run dev</span>.</li>
        </ol>
      </div>
    </div>
  );
}
