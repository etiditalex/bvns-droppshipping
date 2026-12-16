-- BVNS Dropshipping database.
-- Run once in this store's own Supabase project: SQL Editor → New query → paste → Run.
-- Safe to re-run.

-- ---------------------------------------------------------------------------
-- Products
-- ---------------------------------------------------------------------------
create table if not exists public.products (
  id bigint generated always as identity primary key,
  name text not null,
  price_kes integer not null check (price_kes >= 0),
  original_price_kes integer check (original_price_kes is null or original_price_kes >= 0),
  short_description text not null default '',
  image_url text not null default '',
  category text not null default 'General',
  in_stock boolean not null default true,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  available_sizes text[] not null default '{}',
  available_colors text[] not null default '{}',
  source text not null default 'catalog' check (source in ('catalog', 'aliexpress', 'ebay')),
  source_product_id text,
  source_url text,
  rating numeric(3, 1) not null default 0,
  review_count integer not null default 0,
  orders_count integer not null default 0,
  gallery_urls text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint products_source_pid_key unique (source, source_product_id)
);

create index if not exists products_active_sort_idx on public.products (is_active, sort_order, id);
create index if not exists products_category_idx on public.products (lower(category));

-- ---------------------------------------------------------------------------
-- Orders
-- ---------------------------------------------------------------------------
create table if not exists public.orders (
  id bigint generated always as identity primary key,
  reference text not null unique,
  status text not null default 'pending' check (status in ('pending', 'paid', 'failed', 'review')),
  fulfilment_status text not null default 'new'
    check (fulfilment_status in ('new', 'ordered', 'shipped', 'delivered', 'cancelled', 'refunded')),
  customer_name text not null,
  email text not null,
  phone text not null,
  delivery_town text not null,
  delivery_address text not null,
  customer_notes text,
  items jsonb not null,
  subtotal_kes integer not null check (subtotal_kes >= 0),
  shipping_kes integer not null default 0 check (shipping_kes >= 0),
  total_kes integer not null check (total_kes > 0),
  currency text not null default 'KES',
  paid_amount_kes numeric(12, 2),
  paystack_transaction_id text,
  supplier_order_ref text,
  admin_note text,
  paid_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists orders_status_created_idx on public.orders (status, created_at desc);

-- ---------------------------------------------------------------------------
-- updated_at
-- ---------------------------------------------------------------------------
create or replace function public.touch_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists products_touch_updated_at on public.products;
create trigger products_touch_updated_at before update on public.products
  for each row execute function public.touch_updated_at();

drop trigger if exists orders_touch_updated_at on public.orders;
create trigger orders_touch_updated_at before update on public.orders
  for each row execute function public.touch_updated_at();

-- ---------------------------------------------------------------------------
-- Access rules
-- The website's server uses the service-role key for writes and for orders.
-- Browsers only get the anon key, so they can read active products and nothing else.
-- ---------------------------------------------------------------------------
alter table public.products enable row level security;
alter table public.orders enable row level security;

revoke all on public.products from anon, authenticated;
revoke all on public.orders from anon, authenticated;

-- Supplier link and supplier product ID are deliberately not readable by the public.
grant select (
  id, name, price_kes, original_price_kes, short_description, image_url, category, in_stock, is_active,
  sort_order, available_sizes, available_colors, source, rating, review_count, orders_count, gallery_urls
) on public.products to anon, authenticated;

drop policy if exists "Active products are public" on public.products;
create policy "Active products are public" on public.products
  for select to anon, authenticated
  using (is_active = true);

-- ---------------------------------------------------------------------------
-- Product image uploads (admin page). Public read by URL; only the server can write.
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('product-images', 'product-images', true, 5242880, array['image/jpeg', 'image/png', 'image/gif', 'image/webp'])
on conflict (id) do nothing;

-- ---------------------------------------------------------------------------
-- Newsletter addresses. Only the server can read or write them.
-- ---------------------------------------------------------------------------
create table if not exists public.newsletter_subscribers (
  email text primary key,
  created_at timestamptz not null default now()
);

alter table public.newsletter_subscribers enable row level security;
revoke all on public.newsletter_subscribers from anon, authenticated;
