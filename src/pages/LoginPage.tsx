import { useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Eye, EyeOff, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Field } from "@/components/Field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { useAuth } from "@/context/AuthContext";
import { loginSchema, registerSchema, type LoginValues, type RegisterValues } from "@/lib/schemas";

export function LoginPage() {
  const { signIn, signUp } = useAuth();
  const [mode, setMode] = useState<"login" | "register">("login");
  const [showPassword, setShowPassword] = useState(false);

  const loginForm = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });
  const registerForm = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: { fullName: "", email: "", password: "", confirm: "" },
  });

  async function onLogin(values: LoginValues) {
    try {
      await signIn(values.email, values.password);
      toast.success("مرحباً بك في عملية STOCK");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر تسجيل الدخول");
    }
  }

  async function onRegister(values: RegisterValues) {
    try {
      const result = await signUp(values.fullName, values.email, values.password);
      if (result === "confirm") {
        toast.success("تم إنشاء الحساب. أكّد البريد الإلكتروني ثم سجّل الدخول");
        setMode("login");
        loginForm.setValue("email", values.email);
      } else {
        toast.success("تم إنشاء الحساب وتسجيل الدخول");
      }
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر إنشاء الحساب");
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-[radial-gradient(circle_at_top,_#dbeafe,_#f8fafc_48%)] px-4 py-10">
      <div className="grid w-full max-w-5xl overflow-hidden rounded-3xl border border-slate-200 bg-white shadow-sm lg:grid-cols-2">
        <section className="hidden flex-col justify-between bg-blue-600 p-10 text-white lg:flex">
          <img src="/logo.jpg" alt="مكتبة الرسالة" className="h-20 w-20 rounded-full object-cover ring-4 ring-white/30" />
          <div>
            <p className="text-sm font-semibold text-blue-100">مكتبة الرسالة</p>
            <h1 className="mt-2 text-3xl font-extrabold leading-snug">عملية STOCK لإدارة المخزون</h1>
            <p className="mt-4 text-sm leading-7 text-blue-50">
              تابع المنتجات والكميات والموردين وحركات الوارد والصادر من لوحة واحدة واضحة، مع تقارير جاهزة للتصدير.
            </p>
          </div>
          <p className="text-xs text-blue-100">نظام داخلي لمكتبة الرسالة</p>
        </section>

        <section className="p-6 sm:p-10">
          <div className="mb-6 flex items-center gap-3 lg:hidden">
            <img src="/logo.jpg" alt="" className="h-12 w-12 rounded-full object-cover" />
            <div>
              <p className="font-extrabold">مكتبة الرسالة</p>
              <p className="text-xs text-blue-600">عملية STOCK</p>
            </div>
          </div>
          <div className="mb-6 grid grid-cols-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              className={`rounded-lg py-2 text-sm font-bold ${mode === "login" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500"}`}
              onClick={() => setMode("login")}
            >
              تسجيل الدخول
            </button>
            <button
              type="button"
              className={`rounded-lg py-2 text-sm font-bold ${mode === "register" ? "bg-white text-blue-700 shadow-sm" : "text-slate-500"}`}
              onClick={() => setMode("register")}
            >
              إنشاء حساب
            </button>
          </div>

          {mode === "login" ? (
            <form className="space-y-4" onSubmit={loginForm.handleSubmit(onLogin)}>
              <Field label="البريد الإلكتروني" error={loginForm.formState.errors.email?.message}>
                <Input type="email" autoComplete="email" placeholder="name@example.com" {...loginForm.register("email")} />
              </Field>
              <Field label="كلمة المرور" error={loginForm.formState.errors.password?.message}>
                <div className="relative">
                  <Input
                    type={showPassword ? "text" : "password"}
                    autoComplete="current-password"
                    {...loginForm.register("password")}
                  />
                  <button
                    type="button"
                    className="absolute end-2 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400"
                    onClick={() => setShowPassword((value) => !value)}
                  >
                    {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                  </button>
                </div>
              </Field>
              <Button type="submit" className="w-full" disabled={loginForm.formState.isSubmitting}>
                {loginForm.formState.isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                دخول
              </Button>
            </form>
          ) : (
            <form className="space-y-4" onSubmit={registerForm.handleSubmit(onRegister)}>
              <Field label="الاسم الكامل" error={registerForm.formState.errors.fullName?.message}>
                <Input autoComplete="name" placeholder="الاسم كما سيظهر في اللوحة" {...registerForm.register("fullName")} />
              </Field>
              <Field label="البريد الإلكتروني" error={registerForm.formState.errors.email?.message}>
                <Input type="email" autoComplete="email" {...registerForm.register("email")} />
              </Field>
              <Field label="كلمة المرور" error={registerForm.formState.errors.password?.message}>
                <Input type={showPassword ? "text" : "password"} autoComplete="new-password" {...registerForm.register("password")} />
              </Field>
              <Field label="تأكيد كلمة المرور" error={registerForm.formState.errors.confirm?.message}>
                <Input type={showPassword ? "text" : "password"} autoComplete="new-password" {...registerForm.register("confirm")} />
              </Field>
              <Button type="submit" className="w-full" disabled={registerForm.formState.isSubmitting}>
                {registerForm.formState.isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
                إنشاء الحساب
              </Button>
            </form>
          )}
        </section>
      </div>
    </div>
  );
}
