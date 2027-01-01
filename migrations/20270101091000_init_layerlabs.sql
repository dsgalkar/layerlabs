-- LayerLabs — AWS Amplify Gen 3 PostgreSQL Migration 0001
-- Follows Amplify Gen 3 RLS, grant, and policy rules:
--   1. owner_id / user_id columns use `text` matching `auth.uid()` (default auth.uid(), no subquery in DEFAULT)
--   2. Every policy wraps `auth.uid()` as `(select auth.uid())` for statement-level evaluation
--   3. Every table explicitly grants only required operations to `anon` and/or `authenticated`
--   4. Every UPDATE policy has a SELECT policy and explicit USING + WITH CHECK
--   5. Admin authorization uses `public.admins` table (never token claims)
--   6. No `pg_cron` or disallowed extensions; no `SECURITY DEFINER` in `public`

-- ---------------------------------------------------------------------------
-- 1. ADMINS (table-based RBAC; promote via CLI after verified signup)
--    aws amplifygen3 db query "insert into public.admins (user_id) values ('<id>')" --env <env>
-- ---------------------------------------------------------------------------
create table public.admins (
  user_id text primary key,
  created_at timestamptz not null default now()
);
alter table public.admins enable row level security;

create policy "admins_select_self" on public.admins
  for select to authenticated
  using (user_id = (select auth.uid()));

grant select on public.admins to authenticated;

-- ---------------------------------------------------------------------------
-- 2. PROFILES (one row per signed-in user)
-- ---------------------------------------------------------------------------
create table public.profiles (
  user_id text primary key default auth.uid(),
  name text not null,
  email text not null,
  phone text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.profiles enable row level security;

create policy "profiles_select_own_or_admin" on public.profiles
  for select to authenticated
  using (
    user_id = (select auth.uid())
    or exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
  );

create policy "profiles_insert_own" on public.profiles
  for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "profiles_update_own" on public.profiles
  for update to authenticated
  using (user_id = (select auth.uid()))
  with check (user_id = (select auth.uid()));

grant select, insert (name, email, phone), update (name, email, phone) on public.profiles to authenticated;

-- ---------------------------------------------------------------------------
-- 3. PRODUCTS (public catalog read, admin write)
-- ---------------------------------------------------------------------------
create table public.products (
  id text primary key,
  name text not null,
  category text not null check (category in ('lighting', 'planters', 'desk', 'decor', 'gifts')),
  category_label text not null,
  price integer not null check (price >= 1),
  compare_at_price integer check (compare_at_price is null or compare_at_price > price),
  image text not null,
  alt text not null,
  tagline text not null,
  description text not null default '',
  badge text,
  material text not null default 'Matte Bio-PLA+',
  layer_height text not null default '0.16 mm',
  dimensions text not null default '120 × 120 × 140 mm',
  weight_grams integer not null default 220 check (weight_grams > 0),
  print_hours integer not null default 8 check (print_hours > 0),
  lead_time_days text not null default '2–3 days',
  rating numeric(2,1) not null default 5.0 check (rating >= 0 and rating <= 5),
  review_count integer not null default 0 check (review_count >= 0),
  in_stock boolean not null default true,
  customizable_text boolean not null default false,
  swatches jsonb not null default '[]'::jsonb,
  features jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index products_category_stock_idx on public.products (category, in_stock);
alter table public.products enable row level security;

create policy "products_public_read" on public.products
  for select to anon, authenticated
  using (true);

create policy "products_admin_insert" on public.products
  for insert to authenticated
  with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

create policy "products_admin_update" on public.products
  for update to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

create policy "products_admin_delete" on public.products
  for delete to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

grant select on public.products to anon, authenticated;
grant insert, update, delete on public.products to authenticated;

-- ---------------------------------------------------------------------------
-- 4. PROMO CODES (active public read, admin write)
-- ---------------------------------------------------------------------------
create table public.promo_codes (
  code text primary key,
  discount_pct integer not null check (discount_pct between 1 and 75),
  min_order integer not null default 0 check (min_order >= 0),
  active boolean not null default true,
  description text not null default '',
  created_at timestamptz not null default now()
);
alter table public.promo_codes enable row level security;

create policy "promos_read_active_or_admin" on public.promo_codes
  for select to anon, authenticated
  using (
    active = true
    or exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
  );

create policy "promos_admin_insert" on public.promo_codes
  for insert to authenticated
  with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

create policy "promos_admin_update" on public.promo_codes
  for update to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())))
  with check (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

create policy "promos_admin_delete" on public.promo_codes
  for delete to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

grant select on public.promo_codes to anon, authenticated;
grant insert, update, delete on public.promo_codes to authenticated;

-- ---------------------------------------------------------------------------
-- 5. SAVED ADDRESSES (owner only)
-- ---------------------------------------------------------------------------
create table public.addresses (
  id bigint generated always as identity primary key,
  owner_id text not null default auth.uid(),
  label text not null,
  full_name text not null,
  phone text not null,
  address text not null,
  city text not null,
  pincode text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  created_at timestamptz not null default now()
);
create index addresses_owner_id_idx on public.addresses (owner_id);
alter table public.addresses enable row level security;

create policy "addresses_owner_select" on public.addresses
  for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy "addresses_owner_insert" on public.addresses
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy "addresses_owner_update" on public.addresses
  for update to authenticated
  using ((select auth.uid()) = owner_id)
  with check ((select auth.uid()) = owner_id);

create policy "addresses_owner_delete" on public.addresses
  for delete to authenticated
  using ((select auth.uid()) = owner_id);

grant select, insert, update, delete on public.addresses to authenticated;

-- ---------------------------------------------------------------------------
-- 6. WISHLIST ITEMS (owner only)
-- ---------------------------------------------------------------------------
create table public.wishlist_items (
  owner_id text not null default auth.uid(),
  product_id text not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (owner_id, product_id)
);
create index wishlist_items_owner_id_idx on public.wishlist_items (owner_id);
alter table public.wishlist_items enable row level security;

create policy "wishlist_owner_select" on public.wishlist_items
  for select to authenticated
  using ((select auth.uid()) = owner_id);

create policy "wishlist_owner_insert" on public.wishlist_items
  for insert to authenticated
  with check ((select auth.uid()) = owner_id);

create policy "wishlist_owner_delete" on public.wishlist_items
  for delete to authenticated
  using ((select auth.uid()) = owner_id);

grant select, insert (product_id), delete on public.wishlist_items to authenticated;

-- ---------------------------------------------------------------------------
-- 7. ORDERS (owner read/cancel confirmed, admin full; unique payment_ref)
-- ---------------------------------------------------------------------------
create table public.orders (
  id text primary key,
  owner_id text not null default auth.uid(),
  customer_name text not null,
  customer_email text not null,
  customer_phone text not null,
  address text not null,
  city text not null,
  pincode text not null,
  gstin text,
  items jsonb not null default '[]'::jsonb,
  subtotal integer not null check (subtotal >= 0),
  discount integer not null default 0 check (discount >= 0),
  shipping integer not null default 0 check (shipping >= 0),
  total integer not null check (total >= 0),
  promo_code text,
  payment_method text not null check (payment_method in ('upi', 'card', 'netbanking', 'cod')),
  payment_status text not null check (
    payment_status in ('Paid (Razorpay Test)', 'Paid (Razorpay)', 'Paid (Demo)', 'Pending (COD)', 'Failed')
  ),
  payment_ref text not null,
  razorpay_order_id text,
  status text not null default 'Confirmed' check (
    status in ('Confirmed', 'Slicing', 'Printing', 'Quality Check', 'Shipped', 'Delivered', 'Cancelled')
  ),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create unique index orders_payment_ref_unique on public.orders (payment_ref);
create unique index orders_razorpay_order_unique
  on public.orders (razorpay_order_id) where razorpay_order_id is not null;
create index orders_owner_created_idx on public.orders (owner_id, created_at desc);
create index orders_status_created_idx on public.orders (status, created_at desc);
alter table public.orders enable row level security;

create policy "orders_select_own_or_admin" on public.orders
  for select to authenticated
  using (
    owner_id = (select auth.uid())
    or exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
  );

create policy "orders_insert_own_cod_or_trial" on public.orders
  for insert to authenticated
  with check (
    owner_id = (select auth.uid())
    and (
      payment_method = 'cod'
      or payment_status in ('Paid (Demo)', 'Paid (Razorpay Test)')
      or exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
    )
  );

create policy "orders_update_own_cancel_or_admin" on public.orders
  for update to authenticated
  using (
    (owner_id = (select auth.uid()) and status = 'Confirmed')
    or exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
  )
  with check (
    (owner_id = (select auth.uid()) and status = 'Cancelled')
    or exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
  );

create policy "orders_delete_admin" on public.orders
  for delete to authenticated
  using (exists (select 1 from public.admins a where a.user_id = (select auth.uid())));

grant select, insert, update, delete on public.orders to authenticated;

-- ---------------------------------------------------------------------------
-- 8. UPDATED_AT TRIGGER
-- ---------------------------------------------------------------------------
create function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.touch_updated_at();

create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.touch_updated_at();
