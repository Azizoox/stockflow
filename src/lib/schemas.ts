import { z } from "zod";

const price = z.coerce
  .number({ invalid_type_error: "أدخل رقماً صالحاً" })
  .min(0, "السعر لا يمكن أن يكون سالباً")
  .max(99999999, "السعر كبير جداً");

const whole = z.coerce
  .number({ invalid_type_error: "أدخل رقماً صالحاً" })
  .int("يجب أن يكون عدداً صحيحاً")
  .min(0, "لا يمكن أن تكون القيمة سالبة");

export const loginSchema = z.object({
  email: z.string().trim().email("البريد الإلكتروني غير صالح"),
  password: z.string().min(6, "كلمة المرور يجب أن تكون 6 أحرف على الأقل"),
});

export const registerSchema = z
  .object({
    fullName: z.string().trim().min(2, "أدخل الاسم الكامل").max(80),
    email: z.string().trim().email("البريد الإلكتروني غير صالح"),
    password: z.string().min(6, "كلمة المرور يجب أن تكون 6 أحرف على الأقل"),
    confirm: z.string().min(6, "أكد كلمة المرور"),
  })
  .refine((data) => data.password === data.confirm, {
    path: ["confirm"],
    message: "كلمتا المرور غير متطابقتين",
  });

export const categorySchema = z.object({
  name: z.string().trim().min(2, "اسم التصنيف مطلوب").max(80),
  description: z.string().trim().max(300, "الوصف طويل جداً"),
});

export const supplierSchema = z.object({
  name: z.string().trim().min(2, "اسم المورد مطلوب").max(120),
  phone: z.string().trim().max(30, "رقم الهاتف طويل جداً"),
  email: z.union([z.literal(""), z.string().trim().email("البريد الإلكتروني غير صالح")]),
  address: z.string().trim().max(200),
  notes: z.string().trim().max(400),
});

export const productSchema = z.object({
  name: z.string().trim().min(2, "اسم المنتج مطلوب").max(150),
  sku: z.string().trim().min(1, "رمز SKU مطلوب").max(60),
  barcode: z.string().trim().max(60),
  purchase_price: price,
  selling_price: price,
  quantity: whole,
  min_stock: whole,
  category_id: z.string(),
  supplier_id: z.string(),
});

export const movementSchema = z.object({
  product_id: z.string().min(1, "اختر المنتج"),
  type: z.enum(["in", "out"]),
  quantity: z.coerce
    .number({ invalid_type_error: "أدخل كمية صالحة" })
    .int("الكمية يجب أن تكون عدداً صحيحاً")
    .positive("الكمية يجب أن تكون أكبر من صفر"),
  movement_date: z.string().min(1, "حدد تاريخ الحركة"),
  reason: z.string().trim().min(2, "سبب الحركة مطلوب").max(300, "السبب طويل جداً"),
});

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type CategoryValues = z.infer<typeof categorySchema>;
export type SupplierValues = z.infer<typeof supplierSchema>;
export type ProductValues = z.infer<typeof productSchema>;
export type MovementValues = z.infer<typeof movementSchema>;
