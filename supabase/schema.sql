-- ============================================================================
--  الطيب كافيه — مخطّط قاعدة بيانات Supabase (Postgres)
--  شغّل هذا الملف كاملاً في: Supabase → SQL Editor → New query → Run
--  ملاحظات مهمة:
--   • الأعمدة بأسماء camelCase بين علامات تنصيص "" لتطابق شكل الـ API تماماً
--     فما نحتاج أي طبقة تحويل في الكود.
--   • كل القيم المالية double precision (زي Number في Mongo) — بترجع أرقام
--     في JSON. (لو استخدمنا numeric بترجع نصوص وبتكسر الفرونت.)
--   • RLS مفعّل بدون سياسات = يمنع anon تماماً؛ مفتاح service_role يتخطّاه
--     (والتطبيق بيستخدمه من السيرفر فقط).
-- ============================================================================

create extension if not exists pgcrypto; -- gen_random_uuid()

-- ============================ الجداول =======================================

-- الفئات
create table if not exists categories (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  color       text not null default '#eee',
  "createdAt" timestamptz not null default now()
);

-- المنتجات (للبيع)
create table if not exists products (
  id           uuid primary key default gen_random_uuid(),
  name         text not null,
  "categoryId" uuid not null references categories(id),
  price        double precision not null check (price >= 0),
  cost         double precision check (cost >= 0),
  "isActive"   boolean not null default true,
  -- سعر مفتوح: البائع بيكتب المبلغ وقت البيع (بهارات/مكسرات) — price هنا سعر مقترح
  "isOpenPrice" boolean not null default false,
  "createdAt"  timestamptz not null default now(),
  "updatedAt"  timestamptz not null default now()
);
create index if not exists products_category_idx on products("categoryId");
create index if not exists products_active_idx   on products("isActive");
create index if not exists products_name_idx     on products(name);

-- ترقية جداول موجودة مسبقاً: أضف عمود السعر المفتوح لو مش موجود (idempotent)
alter table products add column if not exists "isOpenPrice" boolean not null default false;

-- المواد الخام (للمخزن — مش للبيع)
create table if not exists materials (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  "isActive"  boolean not null default true,
  "createdAt" timestamptz not null default now(),
  "updatedAt" timestamptz not null default now()
);
create index if not exists materials_active_idx on materials("isActive");
create index if not exists materials_name_idx   on materials(name);

-- الزبائن
create table if not exists customers (
  id          uuid primary key default gen_random_uuid(),
  name        text not null,
  "nameKey"   text,               -- مفتاح تفريد مطبّع (lowercase)
  phone       text,
  "createdAt" timestamptz not null default now()
);
-- فريد لكن جزئي: الصفوف بدون nameKey ما تكسر الفهرس (يعادل sparse unique)
create unique index if not exists customers_namekey_uniq
  on customers("nameKey") where "nameKey" is not null;

-- المبيعات (الفواتير) — البنود لقطة jsonb وقت البيع
create table if not exists sales (
  id              uuid primary key default gen_random_uuid(),
  items           jsonb not null,
  total           double precision not null,
  "walletPaid"    double precision not null default 0 check ("walletPaid" >= 0),
  "cashPaid"      double precision not null default 0 check ("cashPaid" >= 0),
  "cashPayments"  jsonb not null default '[]'::jsonb,
  "paymentStatus" text not null check ("paymentStatus" in ('paid','debt')),
  "paymentMethod" text check ("paymentMethod" is null
                    or "paymentMethod" in ('cash','palpay','jawwal','bop')),
  "customerId"    uuid references customers(id),
  "customerName"  text,
  note            text,
  "paidAt"        timestamptz,
  "createdAt"     timestamptz not null default now()
);
create index if not exists sales_created_idx  on sales("createdAt" desc);
create index if not exists sales_status_idx   on sales("paymentStatus");
create index if not exists sales_method_idx   on sales("paymentMethod");
create index if not exists sales_custname_idx on sales("customerName");
create index if not exists sales_custid_idx   on sales("customerId");

-- ترقية جداول موجودة: أضف عمود التسديد النقدي الجزئي لو مش موجود
alter table sales add column if not exists "cashPaid" double precision not null default 0
  check ("cashPaid" >= 0);

alter table sales add column if not exists "cashPayments" jsonb not null default '[]'::jsonb;

-- فلترة سجل المبيعات بوسيلة الدفع بتفحص الدفعات كمان (jsonb containment)
create index if not exists sales_cashpay_idx on sales using gin ("cashPayments" jsonb_path_ops);

-- ترقية جداول موجودة مسبقاً: أضف عمود طريقة الدفع لو مش موجود (idempotent)
alter table sales add column if not exists "paymentMethod" text
  check ("paymentMethod" is null or "paymentMethod" in ('cash','palpay','jawwal','bop'));

-- وقت الاستقبال على السيرفر — يُملأ للفواتير المرفوعة من الأوفلاين (null للأونلاين)
alter table sales add column if not exists "syncedAt" timestamptz;

-- شحنات الرصيد (أمانة) — الرصيد نفسه محسوب لا مخزّن
create table if not exists deposits (
  id           uuid primary key default gen_random_uuid(),
  "customerId" uuid not null references customers(id),
  amount       double precision not null,  -- موجب = شحنة، سالب = تصحيح يدوي
  note         text,
  "createdAt"  timestamptz not null default now()
);
create index if not exists deposits_custid_idx  on deposits("customerId");
create index if not exists deposits_created_idx on deposits("createdAt" desc);

-- الوارد (شراء منتج أو مادة) — FK متعدّد الأشكال (product XOR material)
create table if not exists purchases (
  id           uuid primary key default gen_random_uuid(),
  kind         text not null check (kind in ('product','material')),
  "productId"  uuid references products(id),
  "materialId" uuid references materials(id),
  "itemName"   text not null,
  quantity     integer not null check (quantity >= 1),
  unit         text not null default 'piece'
                 check (unit in ('piece','box','carton')),
  "unitCost"   double precision check ("unitCost" >= 0),
  "totalCost"  double precision check ("totalCost" >= 0),
  note         text,
  "createdAt"  timestamptz not null default now()
);
create index if not exists purchases_created_idx  on purchases("createdAt" desc);
create index if not exists purchases_kind_idx      on purchases(kind);
create index if not exists purchases_product_idx   on purchases("productId");
create index if not exists purchases_material_idx  on purchases("materialId");

-- ترقية جداول موجودة مسبقاً: أضف عمود وحدة العدّ لو مش موجود (idempotent)
alter table purchases add column if not exists unit text not null default 'piece'
  check (unit in ('piece','box','carton'));

-- ==================== تحديث updatedAt تلقائياً =============================

create or replace function set_updated_at() returns trigger as $$
begin
  new."updatedAt" = now();
  return new;
end;
$$ language plpgsql;

drop trigger if exists products_set_updated on products;
create trigger products_set_updated before update on products
  for each row execute function set_updated_at();

drop trigger if exists materials_set_updated on materials;
create trigger materials_set_updated before update on materials
  for each row execute function set_updated_at();

-- ==================== أرصدة الزبائن (View) ================================
-- balance = مجموع الشحنات − مجموع المسحوب (walletPaid) من الفواتير
create or replace view customer_balances as
select
  c.id as "customerId",
  coalesce(d.dep, 0) - coalesce(w.spent, 0) as balance
from customers c
left join (
  select "customerId", sum(amount) as dep
  from deposits group by "customerId"
) d on d."customerId" = c.id
left join (
  select "customerId", sum("walletPaid") as spent
  from sales
  where "customerId" is not null and "walletPaid" > 0
  group by "customerId"
) w on w."customerId" = c.id;

-- ==================== مجاميع المبيعات (Function) ==========================
-- تُستخدم في فرع الصفحات بـ /api/sales
-- النسخة القديمة (بلا p_method) تُحذف عشان ما يصير overload غامض
drop function if exists sales_totals(text, text, uuid, timestamptz, timestamptz);

create or replace function sales_totals(
  p_status      text        default null,
  p_method      text        default null,
  p_q           text        default null,
  p_customer_id uuid        default null,
  p_start       timestamptz default null,
  p_end         timestamptz default null
) returns table("totalSum" double precision, "totalPaid" double precision)
language sql stable as $$
  select
    coalesce(sum(total), 0) as "totalSum",
    coalesce(sum(
      total - case when "paymentStatus" = 'debt'
                   then total - coalesce("walletPaid", 0) - coalesce("cashPaid", 0)
                   else 0 end
    ), 0) as "totalPaid"
  from sales
  where (p_status is null or "paymentStatus" = p_status)
    -- وسيلة الدفع: بيع اندفع فيها مباشرة، أو دين اتسدّد فيها لاحقاً
    and (p_method is null
         or "paymentMethod" = p_method
         or "cashPayments" @> jsonb_build_array(
              jsonb_build_object('method', p_method)))
    and (p_q is null or "customerName" ilike '%' || p_q || '%')
    and (p_customer_id is null or "customerId" = p_customer_id)
    and (p_start is null or "createdAt" >= p_start)
    and (p_end is null or "createdAt" <= p_end);
$$;

-- ==================== ملخص الزبائن (Function) =============================
-- يعيد { items, total, grandTotal, grandHeldBalance }
--  • أرقام المبيعات مفلترة بالفترة [p_start, p_end]
--  • الرصيد (balance) قيمة حالية لكل الوقت (غير مفلتر بالفترة)
--  • grandHeldBalance = مجموع أرصدة كل الزبائن (غير مفلتر بالبحث q)
create or replace function customer_summary(
  p_q     text        default null,
  p_start timestamptz default null,
  p_end   timestamptz default null,
  p_skip  int         default 0,
  p_limit int         default 15
) returns jsonb
language sql stable as $$
with base as (
  select
    c.id,
    c.name,
    coalesce(sum(s.total), 0) as "totalSpent",
    count(s.id)               as "salesCount",
    max(s."createdAt")        as "lastDate",
    coalesce(sum(case when s."paymentStatus" = 'debt'
                      then s.total - coalesce(s."walletPaid", 0)
                           - coalesce(s."cashPaid", 0) else 0 end), 0)
                              as "outstandingDebt"
  from customers c
  left join sales s
    on s."customerId" = c.id
   and (p_start is null or s."createdAt" >= p_start)
   and (p_end   is null or s."createdAt" <= p_end)
  where (p_q is null or c.name ilike '%' || p_q || '%')
  group by c.id, c.name
),
enriched as (
  select
    b.*,
    (b."totalSpent" - b."outstandingDebt")   as "totalPaid",
    coalesce(cb.balance, 0)                   as balance
  from base b
  left join customer_balances cb on cb."customerId" = b.id
),
page as (
  select * from enriched
  order by "totalSpent" desc, "lastDate" desc nulls last, id asc
  offset p_skip limit p_limit
)
select jsonb_build_object(
  'items', coalesce((
    select jsonb_agg(jsonb_build_object(
      'customerId',      id,
      'customerName',    name,
      'totalSpent',      round("totalSpent"::numeric, 2),
      'totalPaid',       round("totalPaid"::numeric, 2),
      'outstandingDebt', round("outstandingDebt"::numeric, 2),
      'balance',         round(balance::numeric, 2),
      'salesCount',      "salesCount",
      'lastDate',        "lastDate"
    )) from page
  ), '[]'::jsonb),
  'total',            (select count(*) from enriched),
  'grandTotal',       coalesce((select round(sum("totalSpent")::numeric, 2) from enriched), 0),
  'grandHeldBalance', coalesce((select round(sum(balance)::numeric, 2) from customer_balances), 0)
);
$$;

-- ============ شحن رصيد + تسديد تلقائي (Function ذرّية) ====================
-- تُدخل الشحنة، تسدّد الدين الأقدم أولاً من الرصيد المتاح، وترجّع
-- { deposit, settledDebt, newBalance } — كله داخل معاملة واحدة.
create or replace function add_deposit_and_settle(
  p_customer_id uuid,
  p_amount      double precision,
  p_note        text default null
) returns jsonb
language plpgsql as $$
declare
  v_dep_id      uuid;
  v_deposit     jsonb;
  v_available   double precision;
  v_settled     double precision := 0;
  v_pay         double precision;
  v_owed        double precision;
  v_new_wp      double precision;
  v_new_balance double precision;
  r             record;
begin
  insert into deposits ("customerId", amount, note)
  values (p_customer_id, p_amount, p_note)
  returning id into v_dep_id;

  select to_jsonb(d) into v_deposit from deposits d where d.id = v_dep_id;

  -- الرصيد المتاح بعد الشحنة = مجموع الشحنات − مجموع المسحوب
  select round((
      coalesce((select sum(amount) from deposits where "customerId" = p_customer_id), 0)
    - coalesce((select sum("walletPaid") from sales
                where "customerId" = p_customer_id and "walletPaid" > 0), 0)
  )::numeric, 2) into v_available;

  if v_available > 0.001 then
    for r in
      select id, total,
             coalesce("walletPaid", 0) as wp,
             coalesce("cashPaid", 0) as cp
      from sales
      where "customerId" = p_customer_id and "paymentStatus" = 'debt'
      order by "createdAt" asc
    loop
      exit when v_available <= 0.001;
      v_owed := round((r.total - r.wp - r.cp)::numeric, 2);
      if v_owed <= 0.001 then continue; end if;

      v_pay    := round(least(v_available, v_owed)::numeric, 2);
      v_new_wp := round((r.wp + v_pay)::numeric, 2);

      update sales
      set "walletPaid"    = v_new_wp,
          "paymentStatus" = case when (v_new_wp + r.cp) >= round((r.total - 0.001)::numeric, 2)
                                 then 'paid' else "paymentStatus" end,
          "paidAt"        = case when (v_new_wp + r.cp) >= round((r.total - 0.001)::numeric, 2)
                                 then now() else "paidAt" end
      where id = r.id;

      v_available := round((v_available - v_pay)::numeric, 2);
      v_settled   := round((v_settled + v_pay)::numeric, 2);
    end loop;
  end if;

  -- الرصيد الجديد بعد التسديد
  select round((
      coalesce((select sum(amount) from deposits where "customerId" = p_customer_id), 0)
    - coalesce((select sum("walletPaid") from sales
                where "customerId" = p_customer_id and "walletPaid" > 0), 0)
  )::numeric, 2) into v_new_balance;

  return jsonb_build_object(
    'deposit',     v_deposit,
    'settledDebt', v_settled,
    'newBalance',  v_new_balance
  );
end;
$$;

-- ==================== تفعيل RLS (قفل anon) ================================
alter table categories enable row level security;
alter table products   enable row level security;
alter table materials  enable row level security;
alter table customers  enable row level security;
alter table sales      enable row level security;
alter table deposits   enable row level security;
alter table purchases  enable row level security;
-- بدون سياسات = anon ممنوع تماماً. service_role (اللي بيستخدمه السيرفر) يتخطّى RLS.

-- ============================================================================
--  تم. الآن املأ .env.local وشغّل: npm install && npm run dev
-- ============================================================================
