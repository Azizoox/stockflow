import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { AlertTriangle, Boxes, Loader2, Package, Wallet } from "lucide-react";
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import { Badge } from "@/components/ui/badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ErrorBanner } from "@/components/ErrorBanner";
import { useAuth } from "@/context/AuthContext";
import { fetchDashboardStats, fetchLowStock, fetchMonthlyActivity, fetchRecentMovements } from "@/lib/data";
import { buildMonthBuckets, formatDate, formatMoney, formatNumber, movementLabel } from "@/lib/format";
import type { DashboardStats, Product, StockMovement } from "@/types";

const emptyStats: DashboardStats = {
  products_count: 0,
  stock_quantity: 0,
  inventory_value: 0,
  low_stock_count: 0,
};

export function DashboardPage() {
  const { profile, user } = useAuth();
  const [stats, setStats] = useState<DashboardStats>(emptyStats);
  const [lowStock, setLowStock] = useState<Product[]>([]);
  const [movements, setMovements] = useState<StockMovement[]>([]);
  const [chart, setChart] = useState<{ label: string; وارد: number; صادر: number }[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    document.title = "لوحة التحكم | عملية STOCK";
  }, []);

  useEffect(() => {
    let active = true;
    setLoading(true);
    Promise.all([fetchDashboardStats(), fetchLowStock(), fetchRecentMovements(), fetchMonthlyActivity()])
      .then(([nextStats, nextLow, nextMoves, activity]) => {
        if (!active) return;
        setStats(nextStats);
        setLowStock(nextLow);
        setMovements(nextMoves);
        setChart(
          buildMonthBuckets(activity).map((bucket) => ({
            label: bucket.label,
            وارد: bucket.in,
            صادر: bucket.out,
          })),
        );
        setError("");
      })
      .catch((err: unknown) => {
        if (!active) return;
        setError(err instanceof Error ? err.message : "تعذر تحميل لوحة التحكم");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);

  const name = profile?.full_name?.trim() || user?.email || "";
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "صباح الخير" : "مساء الخير";
  const cards = [
    { label: "إجمالي المنتجات", value: formatNumber(stats.products_count), icon: Package, tone: "bg-blue-50 text-blue-600" },
    { label: "إجمالي كمية المخزون", value: formatNumber(stats.stock_quantity), icon: Boxes, tone: "bg-sky-50 text-sky-600" },
    { label: "قيمة المخزون", value: formatMoney(stats.inventory_value), icon: Wallet, tone: "bg-emerald-50 text-emerald-600" },
    { label: "منتجات منخفضة المخزون", value: formatNumber(stats.low_stock_count), icon: AlertTriangle, tone: "bg-amber-50 text-amber-600" },
  ];

  return (
    <div>
      <div className="mb-6">
        <h1 className="text-2xl font-extrabold text-slate-900">
          {greeting}
          {name ? `، ${name}` : ""}
        </h1>
        <p className="mt-1 text-sm text-slate-500">ملخص مخزون مكتبة الرسالة وحركة الكميات خلال الأشهر الأخيرة.</p>
      </div>
      {error ? <ErrorBanner message={error} /> : null}
      {loading ? (
        <div className="flex items-center gap-2 text-sm text-slate-500">
          <Loader2 className="h-4 w-4 animate-spin" />
          جارٍ تحميل المؤشرات...
        </div>
      ) : (
        <>
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {cards.map((card) => (
              <Card key={card.label}>
                <CardContent className="flex items-center justify-between gap-3">
                  <div>
                    <p className="text-sm text-slate-500">{card.label}</p>
                    <p className="mt-2 text-2xl font-extrabold text-slate-900">{card.value}</p>
                  </div>
                  <div className={`flex h-12 w-12 items-center justify-center rounded-2xl ${card.tone}`}>
                    <card.icon className="h-5 w-5" />
                  </div>
                </CardContent>
              </Card>
            ))}
          </div>

          <Card className="mt-4">
            <CardHeader>
              <CardTitle>النشاط الشهري للمخزون</CardTitle>
              <p className="text-sm text-slate-500">مقارنة الكميات الواردة والصادرة لآخر ستة أشهر</p>
            </CardHeader>
            <CardContent>
              {chart.every((item) => item.وارد === 0 && item.صادر === 0) ? (
                <p className="py-16 text-center text-sm text-slate-500">لا توجد حركات خلال الأشهر الستة الماضية.</p>
              ) : (
                <div className="h-72 w-full">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={chart}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#e2e8f0" />
                      <XAxis dataKey="label" tick={{ fontSize: 12, fontFamily: "Cairo" }} />
                      <YAxis allowDecimals={false} tick={{ fontSize: 12 }} />
                      <Tooltip
                        formatter={(value) => formatNumber(Number(value))}
                        contentStyle={{ borderRadius: 12, borderColor: "#e2e8f0", fontFamily: "Cairo" }}
                      />
                      <Legend />
                      <Bar dataKey="وارد" fill="#2563eb" radius={[6, 6, 0, 0]} />
                      <Bar dataKey="صادر" fill="#f59e0b" radius={[6, 6, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              )}
            </CardContent>
          </Card>

          <div className="mt-4 grid gap-4 lg:grid-cols-2">
            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>منتجات قاربت على النفاد</CardTitle>
                <Link to="/products?stock=low" className="text-sm font-semibold text-blue-600">
                  عرض الكل
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {lowStock.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">لا توجد منتجات تحت الحد الأدنى.</p>
                ) : (
                  lowStock.map((product) => (
                    <div key={product.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2">
                      <div>
                        <p className="font-semibold text-slate-800">{product.name}</p>
                        <p className="text-xs text-slate-500">{product.sku}</p>
                      </div>
                      <Badge variant="danger">
                        {formatNumber(product.quantity)} / {formatNumber(product.min_stock)}
                      </Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>

            <Card>
              <CardHeader className="flex-row items-center justify-between">
                <CardTitle>آخر حركات المخزون</CardTitle>
                <Link to="/stock" className="text-sm font-semibold text-blue-600">
                  السجل
                </Link>
              </CardHeader>
              <CardContent className="space-y-3">
                {movements.length === 0 ? (
                  <p className="py-8 text-center text-sm text-slate-500">لم تُسجَّل حركات بعد.</p>
                ) : (
                  movements.map((movement) => (
                    <div key={movement.id} className="flex items-center justify-between gap-3 rounded-xl bg-slate-50 px-3 py-2">
                      <div>
                        <p className="font-semibold text-slate-800">{movement.product_name}</p>
                        <p className="text-xs text-slate-500">
                          {formatDate(movement.movement_date)}
                          {movement.reason ? ` · ${movement.reason}` : ""}
                        </p>
                      </div>
                      <Badge variant={movement.type === "in" ? "success" : "warning"}>
                        {movementLabel(movement.type)} {formatNumber(movement.quantity)}
                      </Badge>
                    </div>
                  ))
                )}
              </CardContent>
            </Card>
          </div>
        </>
      )}
    </div>
  );
}
