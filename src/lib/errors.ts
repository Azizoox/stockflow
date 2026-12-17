type SupabaseError = {
  message?: string;
  code?: string;
  status?: number;
  details?: string;
};

export function getErrorMessage(error: unknown, fallback = "حدث خطأ غير متوقع") {
  const err = (error ?? {}) as SupabaseError;
  const message = err.message ?? "";
  const code = err.code ?? "";
  const details = `${message} ${err.details ?? ""} ${code}`;

  if (code === "invalid_credentials" || message.includes("Invalid login credentials")) {
    return "البريد الإلكتروني أو كلمة المرور غير صحيحة";
  }
  if (code === "email_not_confirmed" || message.includes("Email not confirmed")) {
    return "يرجى تأكيد البريد الإلكتروني من الرابط المرسل قبل تسجيل الدخول";
  }
  if (
    code === "user_already_exists" ||
    code === "email_exists" ||
    message.includes("User already registered") ||
    message.includes("already been registered")
  ) {
    return "هذا البريد مسجّل مسبقاً. أكّد الرسالة ثم سجّل الدخول";
  }
  if (
    err.status === 429 ||
    code === "over_request_rate_limit" ||
    code === "over_email_send_rate_limit" ||
    message.toLowerCase().includes("rate limit")
  ) {
    return "تم تجاوز حد المحاولات. انتظر حوالي ساعة ثم حاول مرة واحدة فقط";
  }
  if (code === "weak_password" || message.includes("Password should be at least")) {
    return "كلمة المرور ضعيفة. استخدم 6 أحرف على الأقل";
  }
  if (err.code === "23505" || details.includes("products_user_sku")) {
    return "رمز SKU مستخدم بالفعل";
  }
  if (details.includes("products_user_barcode")) {
    return "الباركود مستخدم بالفعل";
  }
  if (details.includes("categories_user_name")) {
    return "اسم التصنيف مستخدم بالفعل";
  }
  if (/[\u0600-\u06FF]/.test(message)) {
    return message.replace(/^ERROR:\s*/i, "").trim();
  }
  if (message.includes("Failed to fetch") || message.includes("Network")) {
    return "تعذر الاتصال بقاعدة البيانات. تحقق من الإنترنت وإعدادات Supabase";
  }
  return fallback;
}
