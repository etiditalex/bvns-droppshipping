alter table public.products add column if not exists supplier_attempt_at timestamptz;
alter table public.products add column if not exists supplier_checked_at timestamptz;
create index if not exists products_supplier_rotation on public.products (source, supplier_attempt_at nulls first, id);
