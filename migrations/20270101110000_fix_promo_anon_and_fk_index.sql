-- Fix anon read policy on public.promo_codes (separate anon policy so Postgres never
-- evaluates public.admins subquery without anon grant) and add missing covering index
-- on public.wishlist_items(product_id) flagged by `local db lint`.

drop policy "promos_read_active_or_admin" on public.promo_codes;

create policy "promos_anon_read_active" on public.promo_codes
  for select to anon
  using (active = true);

create policy "promos_authenticated_read_active_or_admin" on public.promo_codes
  for select to authenticated
  using (
    active = true
    or exists (select 1 from public.admins a where a.user_id = (select auth.uid()))
  );

create index wishlist_items_product_id_idx on public.wishlist_items (product_id);
