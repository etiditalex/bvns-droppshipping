-- Apply after schema.sql and pricing.sql, before enabling the admin import emails.
-- Import newsletters to subscribers go out at most once per Kenya day. Admin CSV campaigns still send immediately.
alter table public.newsletter_subscribers
 add column if not exists unsubscribe_token uuid not null default gen_random_uuid(),
 add column if not exists unsubscribed_at timestamptz,
 add column if not exists last_digest date;
create unique index if not exists subscriber_token_idx on public.newsletter_subscribers(unsubscribe_token);
create index if not exists new_imports_idx on public.products(created_at desc,id desc)
 where is_active and in_stock and source in ('ebay','aliexpress');


-- Only new rows tagged by the authenticated admin import create campaigns.
alter table public.products add column if not exists admin_import_id uuid;
create table if not exists public.hot_deal_jobs (
 id uuid primary key,
 product_ids bigint[] not null,
 created_at timestamptz not null default now(),
 last_token uuid,
 lease_until timestamptz not null default '-infinity',
 completed_at timestamptz
);
alter table public.hot_deal_jobs enable row level security;
revoke all on public.hot_deal_jobs from public, anon, authenticated;
grant select, insert, update on public.hot_deal_jobs to service_role;

create or replace function public.queue_admin_deals() returns trigger
language plpgsql set search_path = '' as $$
begin
 insert into public.hot_deal_jobs(id,product_ids) values(new.admin_import_id,array[new.id])
 on conflict(id) do update set product_ids=array_append(hot_deal_jobs.product_ids,new.id);
 return new;
end;
$$;
drop trigger if exists queue_admin_deals on public.products;
create trigger queue_admin_deals after insert on public.products
for each row when (new.admin_import_id is not null and new.source in ('ebay','aliexpress')
 and new.is_active and new.in_stock and new.shop_price>0 and new.image_url like 'https://%')
execute function public.queue_admin_deals();
