-- LayerLabs — Production Supabase PostgreSQL Schema & Row-Level Security (RLS)
-- Safe to run on a fresh Supabase Free project via SQL Editor.
-- Features:
--   1. Real auth-backed profiles with trigger forcing role = 'customer' on signup
--   2. Strictly enforced admin RBAC via public.is_admin() SECURITY DEFINER helper
--   3. Indexed tables for 1,000+ concurrent shoppers
--   4. Idempotent Razorpay payment_ref unique index
--   5. Atomic order status & updated_at triggers

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. PROFILES (extends auth.users)
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  name text not null default 'Customer',
  email text not null unique,
  phone text,
  role text not null default 'customer' check (role in ('admin', 'customer')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'admin'
  );
$$;

-- Auto-create customer profile on Supabase Auth signup (never trusts client role)
create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, name, email, phone, role)
  values (
    new.id,
    coalesce(nullif(trim(new.raw_user_meta_data ->> 'name'), ''), split_part(new.email, '@', 1)),
    lower(new.email),
    nullif(trim(new.raw_user_meta_data ->> 'phone'), ''),
    'customer'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 2. PRODUCTS (public catalog, admin write)
-- ---------------------------------------------------------------------------
create table if not exists public.products (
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

create index if not exists idx_products_category_stock on public.products (category, in_stock);

-- ---------------------------------------------------------------------------
-- 3. PROMO CODES
-- ---------------------------------------------------------------------------
create table if not exists public.promo_codes (
  code text primary key,
  discount_pct integer not null check (discount_pct between 1 and 75),
  min_order integer not null default 0 check (min_order >= 0),
  active boolean not null default true,
  description text not null default '',
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 4. SAVED ADDRESSES (per user)
-- ---------------------------------------------------------------------------
create table if not exists public.addresses (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  label text not null,
  full_name text not null,
  phone text not null,
  address text not null,
  city text not null,
  pincode text not null check (pincode ~ '^[1-9][0-9]{5}$'),
  created_at timestamptz not null default now()
);

create index if not exists idx_addresses_user on public.addresses (user_id);

-- ---------------------------------------------------------------------------
-- 5. WISHLIST ITEMS (per user)
-- ---------------------------------------------------------------------------
create table if not exists public.wishlist_items (
  user_id uuid not null references auth.users(id) on delete cascade,
  product_id text not null references public.products(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, product_id)
);

-- ---------------------------------------------------------------------------
-- 6. ORDERS & ORDER ITEMS
-- ---------------------------------------------------------------------------
create table if not exists public.orders (
  id text primary key,
  user_id uuid references auth.users(id) on delete set null,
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

create unique index if not exists idx_orders_payment_ref_unique on public.orders (payment_ref);
create unique index if not exists idx_orders_razorpay_order_unique
  on public.orders (razorpay_order_id) where razorpay_order_id is not null;
create index if not exists idx_orders_user_created on public.orders (user_id, created_at desc);
create index if not exists idx_orders_status_created on public.orders (status, created_at desc);

-- ---------------------------------------------------------------------------
-- 7. UPDATED_AT TRIGGER
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_profiles_updated_at on public.profiles;
create trigger trg_profiles_updated_at
  before update on public.profiles
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_products_updated_at on public.products;
create trigger trg_products_updated_at
  before update on public.products
  for each row execute function public.touch_updated_at();

drop trigger if exists trg_orders_updated_at on public.orders;
create trigger trg_orders_updated_at
  before update on public.orders
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- 8. ROW-LEVEL SECURITY (RLS) POLICIES
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.products enable row level security;
alter table public.promo_codes enable row level security;
alter table public.addresses enable row level security;
alter table public.wishlist_items enable row level security;
alter table public.orders enable row level security;

-- PROFILES
create policy "profiles_select_own_or_admin" on public.profiles
  for select using (auth.uid() = id or public.is_admin());

create policy "profiles_update_own_safe" on public.profiles
  for update using (auth.uid() = id)
  with check (auth.uid() = id and role = (select p.role from public.profiles p where p.id = auth.uid()));

create policy "profiles_admin_all" on public.profiles
  for all using (public.is_admin()) with check (public.is_admin());

-- PRODUCTS (public read, admin write)
create policy "products_public_read" on public.products
  for select using (true);

create policy "products_admin_write" on public.products
  for all using (public.is_admin()) with check (public.is_admin());

-- PROMO CODES (active public read, admin write)
create policy "promos_public_read_active" on public.promo_codes
  for select using (active = true or public.is_admin());

create policy "promos_admin_write" on public.promo_codes
  for all using (public.is_admin()) with check (public.is_admin());

-- ADDRESSES (owner only)
create policy "addresses_owner_all" on public.addresses
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- WISHLIST (owner only)
create policy "wishlist_owner_all" on public.wishlist_items
  for all using (auth.uid() = user_id) with check (auth.uid() = user_id);

-- ORDERS (owner read/cancel confirmed, admin full; server service_role writes verified orders)
create policy "orders_select_own_or_admin" on public.orders
  for select using (auth.uid() = user_id or public.is_admin());

create policy "orders_insert_cod_or_admin" on public.orders
  for insert with check (
    public.is_admin()
    or (
      payment_method = 'cod'
      and payment_status = 'Pending (COD)'
      and (user_id is null or user_id = auth.uid())
    )
    or (
      payment_status = 'Paid (Demo)'
      and (user_id is null or user_id = auth.uid())
    )
  );

create policy "orders_customer_cancel_confirmed" on public.orders
  for update using (auth.uid() = user_id and status = 'Confirmed')
  with check (auth.uid() = user_id and status = 'Cancelled');

create policy "orders_admin_all" on public.orders
  for all using (public.is_admin()) with check (public.is_admin());

-- Promote your own user to admin AFTER signing up via SQL Editor:
-- update public.profiles set role = 'admin' where email = 'you@yourdomain.com';
