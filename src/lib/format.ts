const MONTHS = [
  "يناير",
  "فبراير",
  "مارس",
  "أبريل",
  "مايو",
  "يونيو",
  "يوليو",
  "أغسطس",
  "سبتمبر",
  "أكتوبر",
  "نوفمبر",
  "ديسمبر",
];

export function formatNumber(value: number) {
  return new Intl.NumberFormat("ar-MA", { maximumFractionDigits: 0 }).format(value);
}

export function formatMoney(value: number) {
  const amount = new Intl.NumberFormat("ar-MA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(value);
  return `${amount} د.م.`;
}

export function formatDate(value: string) {
  const [year, month, day] = value.slice(0, 10).split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Date(year, month - 1, day).toLocaleDateString("ar-MA", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

export function movementLabel(type: "in" | "out") {
  return type === "in" ? "وارد" : "صادر";
}

export type MonthBucket = {
  key: string;
  label: string;
  in: number;
  out: number;
};

export function buildMonthBuckets(rows: { type: "in" | "out"; quantity: number; movement_date: string }[]) {
  const now = new Date();
  const buckets: MonthBucket[] = [];
  for (let offset = 5; offset >= 0; offset -= 1) {
    const date = new Date(now.getFullYear(), now.getMonth() - offset, 1);
    const key = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}`;
    buckets.push({ key, label: MONTHS[date.getMonth()], in: 0, out: 0 });
  }
  const lookup = new Map(buckets.map((bucket) => [bucket.key, bucket]));
  for (const row of rows) {
    const bucket = lookup.get(row.movement_date.slice(0, 7));
    if (!bucket) continue;
    bucket[row.type] += Number(row.quantity);
  }
  return buckets;
}

export function sixMonthsAgoISO() {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth() - 5, 1);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  return `${date.getFullYear()}-${month}-01`;
}
