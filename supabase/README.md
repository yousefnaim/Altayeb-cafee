# إعداد Supabase — الطيب كافيه

خطوات ربط التطبيق بقاعدة بيانات Supabase (Postgres).

## 1. أنشئ مشروع Supabase
- روح على [supabase.com](https://supabase.com) وسجّل دخول.
- **New project** → اختر اسم وباسورد قاعدة بيانات ومنطقة قريبة (مثلاً Frankfurt).
- استنى دقيقة لحدّ ما يجهز المشروع.

## 2. شغّل المخطّط (Schema)
- من القائمة الجانبية: **SQL Editor** → **New query**.
- انسخ **كل** محتوى ملف [`schema.sql`](./schema.sql) والصقه.
- اضغط **Run**. لازم يطلع "Success" بدون أخطاء.
- هذا بينشئ: الجداول + الفهارس + الـ view (`customer_balances`) + الدوال
  (`sales_totals`, `customer_summary`, `add_deposit_and_settle`) + تفعيل RLS.

## 3. خُذ المفاتيح
- من القائمة: **Project Settings** (الترس) → **API**.
- انسخ:
  - **Project URL** → للمتغيّر `SUPABASE_URL`
  - **service_role** (تحت Project API keys — اضغط Reveal) → للمتغيّر `SUPABASE_SERVICE_ROLE_KEY`
  - ⚠️ مفتاح `service_role` سرّي جداً — بيتخطّى كل قيود الأمان. بيُستخدم من
    السيرفر فقط ولا يُكشف للمتصفح إطلاقاً. لا ترفعه على Git.

## 4. أنشئ ملف `.env.local`
في جذر مجلد المشروع `Altayeb-cafee`، أنشئ ملف اسمه `.env.local` وحُطّ فيه
(انسخ من `.env.example`):

```
SUPABASE_URL="https://xxxxxxxxxxxx.supabase.co"
SUPABASE_SERVICE_ROLE_KEY="ألصق-مفتاح-service_role-هنا"
JWT_SECRET="نص-عشوائي-طويل-لتوقيع-الجلسة"
APP_PASSWORD="كلمة-سر-الدخول-للموقع"
```

## 5. شغّل التطبيق
```bash
npm install
npm run dev
```
افتح http://localhost:3000 → سجّل دخول بـ `APP_PASSWORD`.

## ملاحظات
- **ترقية قاعدة موجودة**: شغّل في SQL Editor سطر الترقية من [`schema.sql`](./schema.sql) (عمود `cashPaid` + دوال محدّثة) أو أعد تشغيل الملف كاملاً.
- **النشر على Vercel**: حُطّ نفس متغيّرات البيئة الأربعة في
  Project → Settings → Environment Variables.
- الأرصدة (balance) محسوبة دائماً لا مخزّنة: `مجموع الشحنات − مجموع المسحوب`.
