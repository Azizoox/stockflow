import { useEffect, useState } from "react";
import { NavLink, Outlet, useLocation, useNavigate } from "react-router-dom";
import {
  ArrowLeftRight,
  FileBarChart,
  LayoutDashboard,
  LogOut,
  Menu,
  Package,
  Tags,
  Truck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/context/AuthContext";
import { cn } from "@/lib/utils";

const links = [
  { to: "/", label: "لوحة التحكم", icon: LayoutDashboard, end: true },
  { to: "/products", label: "المنتجات", icon: Package, end: false },
  { to: "/categories", label: "التصنيفات", icon: Tags, end: false },
  { to: "/suppliers", label: "الموردون", icon: Truck, end: false },
  { to: "/stock", label: "حركات المخزون", icon: ArrowLeftRight, end: false },
  { to: "/reports", label: "التقارير", icon: FileBarChart, end: false },
];

function SidebarNav({ onNavigate }: { onNavigate?: () => void }) {
  return (
    <nav className="flex flex-1 flex-col gap-1 px-3">
      {links.map((link) => (
        <NavLink
          key={link.to}
          to={link.to}
          end={link.end}
          onClick={onNavigate}
          className={({ isActive }) =>
            cn(
              "flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-semibold transition",
              isActive ? "bg-blue-50 text-blue-700" : "text-slate-600 hover:bg-slate-50",
            )
          }
        >
          <link.icon className="h-[18px] w-[18px]" />
          {link.label}
        </NavLink>
      ))}
    </nav>
  );
}

function Brand() {
  return (
    <div className="flex items-center gap-3 px-4 py-5">
      <img src="/logo.jpg" alt="شعار مكتبة الرسالة" className="h-12 w-12 rounded-full object-cover ring-2 ring-blue-100" />
      <div>
        <p className="text-sm font-extrabold text-slate-900">مكتبة الرسالة</p>
        <p className="text-xs font-semibold text-blue-600">عملية STOCK</p>
      </div>
    </div>
  );
}

export function AppLayout() {
  const { user, profile, signOut } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  async function handleSignOut() {
    try {
      await signOut();
      toast.success("تم تسجيل الخروج");
      navigate("/login");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "تعذر تسجيل الخروج");
    }
  }

  const displayName = profile?.full_name?.trim() || "مستخدم المكتبة";

  const account = (
    <div className="border-t border-slate-100 p-3">
      <div className="mb-2 rounded-xl bg-slate-50 px-3 py-2">
        <p className="truncate text-sm font-bold text-slate-800">{displayName}</p>
        <p className="truncate text-xs text-slate-500">{user?.email}</p>
      </div>
      <button
        type="button"
        onClick={handleSignOut}
        className="flex w-full items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-slate-600 hover:bg-red-50 hover:text-red-600"
      >
        <LogOut className="h-4 w-4" />
        تسجيل الخروج
      </button>
    </div>
  );

  return (
    <div className="min-h-screen bg-slate-50">
      <aside className="fixed inset-y-0 start-0 z-30 hidden w-72 flex-col border-e border-slate-200 bg-white lg:flex">
        <Brand />
        <SidebarNav />
        {account}
      </aside>

      {open ? (
        <div className="fixed inset-0 z-40 lg:hidden">
          <button type="button" className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} aria-label="إغلاق القائمة" />
          <aside className="absolute inset-y-0 start-0 flex w-72 flex-col bg-white shadow-xl">
            <div className="flex items-center justify-between">
              <Brand />
              <button type="button" className="me-3 rounded-lg p-2 text-slate-500 hover:bg-slate-100" onClick={() => setOpen(false)}>
                <X className="h-5 w-5" />
              </button>
            </div>
            <SidebarNav onNavigate={() => setOpen(false)} />
            {account}
          </aside>
        </div>
      ) : null}

      <div className="lg:ps-72">
        <header className="sticky top-0 z-20 flex items-center justify-between border-b border-slate-200 bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
          <button type="button" className="rounded-lg p-2 text-slate-600 hover:bg-slate-100" onClick={() => setOpen(true)}>
            <Menu className="h-5 w-5" />
          </button>
          <div className="flex items-center gap-2">
            <img src="/logo.jpg" alt="" className="h-8 w-8 rounded-full object-cover" />
            <span className="text-sm font-extrabold">عملية STOCK</span>
          </div>
          <span className="w-9" />
        </header>
        <main className="mx-auto max-w-7xl px-4 py-6 sm:px-6 lg:px-8">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
