-- عملية STOCK | مكتبة الرسالة
-- نفّذ هذا الملف مرة واحدة من محرر SQL في لوحة Supabase.
-- ينشئ الجداول، الدوال، العروض، وسياسات الأمان (RLS).

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- الجداول
-- ---------------------------------------------------------------------------

create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  full_name text not null default '',
  created_at timestamptz not null default now()
);

create table public.categories (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  description text,
  created_at timestamptz not null default now(),
  constraint categories_name_not_blank check (char_length(btrim(name)) > 0),
  constraint categories_user_name_unique unique (user_id, name)
);

create table public.suppliers (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  phone text,
  email text,
  address text,
  notes text,
  created_at timestamptz not null default now(),
  constraint suppliers_name_not_blank check (char_length(btrim(name)) > 0)
);

create table public.products (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  name text not null,
  sku text not null,
  barcode text,
  purchase_price numeric(12, 2) not null default 0,
  selling_price numeric(12, 2) not null default 0,
  quantity integer not null default 0,
  min_stock integer not null default 0,
  category_id uuid references public.categories (id) on delete set null,
  supplier_id uuid references public.suppliers (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_name_not_blank check (char_length(btrim(name)) > 0),
  constraint products_sku_not_blank check (char_length(btrim(sku)) > 0),
  constraint products_user_sku_unique unique (user_id, sku),
  constraint products_prices_non_negative check (purchase_price >= 0 and selling_price >= 0),
  constraint products_qty_non_negative check (quantity >= 0 and min_stock >= 0)
);

create unique index products_user_barcode_unique
  on public.products (user_id, barcode)
  where barcode is not null and btrim(barcode) <> '';

create table public.stock_movements (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  product_id uuid not null references public.products (id) on delete cascade,
  type text not null,
  quantity integer not null,
  movement_date date not null default current_date,
  reason text,
  created_at timestamptz not null default now(),
  constraint stock_movements_type_check check (type in ('in', 'out')),
  constraint stock_movements_quantity_positive check (quantity > 0)
);

create index categories_user_id_idx on public.categories (user_id);
create index suppliers_user_id_idx on public.suppliers (user_id);
create index products_user_id_idx on public.products (user_id);
create index products_category_idx on public.products (category_id);
create index products_supplier_idx on public.products (supplier_id);
create index stock_movements_user_date_idx on public.stock_movements (user_id, movement_date desc);
create index stock_movements_product_idx on public.stock_movements (product_id);

-- ---------------------------------------------------------------------------
-- الدوال والمشغّلات
-- ---------------------------------------------------------------------------

create or replace function public.set_user_id()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'غير مصرح';
  end if;
  new.user_id := auth.uid();
  return new;
end;
$$;

create or replace function public.touch_product()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if tg_op = 'INSERT' then
    if current_setting('stockflow.allow_qty', true) is distinct from 'on' then
      new.quantity := 0;
    end if;
  elsif tg_op = 'UPDATE' then
    if new.quantity is distinct from old.quantity
       and current_setting('stockflow.allow_qty', true) is distinct from 'on' then
      raise exception 'لا يمكن تعديل الكمية إلا عبر حركات المخزون';
    end if;
    new.updated_at := now();
  end if;
  return new;
end;
$$;

create or replace function public.guard_movement()
returns trigger
language plpgsql
set search_path = public
as $$
begin
  if auth.uid() is null then
    raise exception 'غير مصرح';
  end if;
  if current_setting('stockflow.allow_movement', true) is distinct from 'on' then
    raise exception 'يتم تسجيل الحركات عبر نظام المخزون فقط';
  end if;
  new.user_id := auth.uid();
  return new;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (new.id, coalesce(new.raw_user_meta_data ->> 'full_name', ''));
  return new;
end;
$$;

create trigger categories_set_user
before insert on public.categories
for each row execute function public.set_user_id();

create trigger suppliers_set_user
before insert on public.suppliers
for each row execute function public.set_user_id();

create trigger products_set_user
before insert on public.products
for each row execute function public.set_user_id();

create trigger products_guard
before insert or update on public.products
for each row execute function public.touch_product();

create trigger movements_guard
before insert on public.stock_movements
for each row execute function public.guard_movement();

create trigger on_auth_user_created
after insert on auth.users
for each row execute function public.handle_new_user();

create or replace function public.create_product(
  p_name text,
  p_sku text,
  p_barcode text,
  p_purchase_price numeric,
  p_selling_price numeric,
  p_quantity integer,
  p_min_stock integer,
  p_category_id uuid,
  p_supplier_id uuid
)
returns public.products
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_product public.products;
  v_barcode text;
begin
  if v_user is null then
    raise exception 'غير مصرح';
  end if;
  if p_name is null or char_length(btrim(p_name)) = 0 then
    raise exception 'اسم المنتج مطلوب';
  end if;
  if p_sku is null or char_length(btrim(p_sku)) = 0 then
    raise exception 'رمز SKU مطلوب';
  end if;
  if coalesce(p_purchase_price, -1) < 0 or coalesce(p_selling_price, -1) < 0 then
    raise exception 'السعر لا يمكن أن يكون سالباً';
  end if;
  if coalesce(p_quantity, 0) < 0 or coalesce(p_min_stock, 0) < 0 then
    raise exception 'الكمية لا يمكن أن تكون سالبة';
  end if;

  v_barcode := nullif(btrim(coalesce(p_barcode, '')), '');

  if p_category_id is not null and not exists (
    select 1 from public.categories where id = p_category_id and user_id = v_user
  ) then
    raise exception 'التصنيف غير موجود';
  end if;

  if p_supplier_id is not null and not exists (
    select 1 from public.suppliers where id = p_supplier_id and user_id = v_user
  ) then
    raise exception 'المورد غير موجود';
  end if;

  perform set_config('stockflow.allow_qty', 'on', true);

  insert into public.products (
    user_id, name, sku, barcode, purchase_price, selling_price,
    quantity, min_stock, category_id, supplier_id
  ) values (
    v_user,
    btrim(p_name),
    btrim(p_sku),
    v_barcode,
    coalesce(p_purchase_price, 0),
    coalesce(p_selling_price, 0),
    coalesce(p_quantity, 0),
    coalesce(p_min_stock, 0),
    p_category_id,
    p_supplier_id
  )
  returning * into v_product;

  if coalesce(p_quantity, 0) > 0 then
    perform set_config('stockflow.allow_movement', 'on', true);
    insert into public.stock_movements (
      user_id, product_id, type, quantity, movement_date, reason
    ) values (
      v_user, v_product.id, 'in', p_quantity, current_date, 'رصيد افتتاحي'
    );
  end if;

  return v_product;
end;
$$;

create or replace function public.apply_stock_movement(
  p_product_id uuid,
  p_type text,
  p_quantity integer,
  p_movement_date date,
  p_reason text
)
returns public.stock_movements
language plpgsql
security invoker
set search_path = public
as $$
declare
  v_user uuid := auth.uid();
  v_qty integer;
  v_row public.stock_movements;
begin
  if v_user is null then
    raise exception 'غير مصرح';
  end if;
  if p_type not in ('in', 'out') then
    raise exception 'نوع الحركة غير صالح';
  end if;
  if p_quantity is null or p_quantity <= 0 then
    raise exception 'الكمية يجب أن تكون أكبر من صفر';
  end if;
  if p_reason is null or char_length(btrim(p_reason)) < 2 then
    raise exception 'سبب الحركة مطلوب';
  end if;

  select quantity into v_qty
  from public.products
  where id = p_product_id and user_id = v_user
  for update;

  if not found then
    raise exception 'المنتج غير موجود';
  end if;

  if p_type = 'out' and v_qty < p_quantity then
    raise exception 'الكمية غير كافية في المخزون';
  end if;

  perform set_config('stockflow.allow_qty', 'on', true);
  perform set_config('stockflow.allow_movement', 'on', true);

  update public.products
  set quantity = case
    when p_type = 'in' then quantity + p_quantity
    else quantity - p_quantity
  end
  where id = p_product_id and user_id = v_user;

  insert into public.stock_movements (
    user_id, product_id, type, quantity, movement_date, reason
  ) values (
    v_user,
    p_product_id,
    p_type,
    p_quantity,
    coalesce(p_movement_date, current_date),
    btrim(p_reason)
  )
  returning * into v_row;

  return v_row;
end;
$$;

create or replace function public.dashboard_stats()
returns json
language sql
stable
security invoker
set search_path = public
as $$
  select json_build_object(
    'products_count', (select count(*) from public.products),
    'stock_quantity', (select coalesce(sum(quantity), 0) from public.products),
    'inventory_value', (select coalesce(sum(quantity * purchase_price), 0) from public.products),
    'low_stock_count', (select count(*) from public.products where quantity <= min_stock)
  );
$$;

-- ---------------------------------------------------------------------------
-- العروض
-- ---------------------------------------------------------------------------

create view public.products_view
with (security_invoker = true) as
select
  p.id,
  p.user_id,
  p.name,
  p.sku,
  p.barcode,
  p.purchase_price,
  p.selling_price,
  p.quantity,
  p.min_stock,
  p.category_id,
  p.supplier_id,
  p.created_at,
  p.updated_at,
  c.name as category_name,
  s.name as supplier_name,
  (p.quantity <= p.min_stock) as is_low
from public.products p
left join public.categories c on c.id = p.category_id
left join public.suppliers s on s.id = p.supplier_id;

create view public.stock_movements_view
with (security_invoker = true) as
select
  m.id,
  m.user_id,
  m.product_id,
  m.type,
  m.quantity,
  m.movement_date,
  m.reason,
  m.created_at,
  p.name as product_name,
  p.sku as product_sku
from public.stock_movements m
join public.products p on p.id = m.product_id;

-- ---------------------------------------------------------------------------
-- الصلاحيات وسياسات RLS
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.categories enable row level security;
alter table public.suppliers enable row level security;
alter table public.products enable row level security;
alter table public.stock_movements enable row level security;

revoke all on public.profiles from anon, public;
revoke all on public.categories from anon, public;
revoke all on public.suppliers from anon, public;
revoke all on public.products from anon, public;
revoke all on public.stock_movements from anon, public;
revoke all on public.products_view from anon, public;
revoke all on public.stock_movements_view from anon, public;

grant select, update on public.profiles to authenticated;
grant select, insert, update, delete on public.categories to authenticated;
grant select, insert, update, delete on public.suppliers to authenticated;
grant select, insert, update, delete on public.products to authenticated;
grant select, insert, delete on public.stock_movements to authenticated;
grant select on public.products_view to authenticated;
grant select on public.stock_movements_view to authenticated;

revoke all on function public.create_product(text, text, text, numeric, numeric, integer, integer, uuid, uuid) from public, anon;
revoke all on function public.apply_stock_movement(uuid, text, integer, date, text) from public, anon;
revoke all on function public.dashboard_stats() from public, anon;
revoke all on function public.set_user_id() from public, anon, authenticated;
revoke all on function public.touch_product() from public, anon, authenticated;
revoke all on function public.guard_movement() from public, anon, authenticated;
revoke all on function public.handle_new_user() from public, anon, authenticated;

grant execute on function public.create_product(text, text, text, numeric, numeric, integer, integer, uuid, uuid) to authenticated;
grant execute on function public.apply_stock_movement(uuid, text, integer, date, text) to authenticated;
grant execute on function public.dashboard_stats() to authenticated;

create policy profiles_select on public.profiles
for select to authenticated
using (id = auth.uid());

create policy profiles_update on public.profiles
for update to authenticated
using (id = auth.uid())
with check (id = auth.uid());

create policy categories_all on public.categories
for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy suppliers_all on public.suppliers
for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy products_all on public.products
for all to authenticated
using (user_id = auth.uid())
with check (user_id = auth.uid());

create policy movements_select on public.stock_movements
for select to authenticated
using (user_id = auth.uid());

create policy movements_insert on public.stock_movements
for insert to authenticated
with check (user_id = auth.uid());

create policy movements_delete on public.stock_movements
for delete to authenticated
using (user_id = auth.uid());
