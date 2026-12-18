-- Apply after schema.sql and pricing.sql, before enabling the daily cron.
alter table public.newsletter_subscribers
 add column if not exists unsubscribe_token uuid not null default gen_random_uuid(),
 add column if not exists unsubscribed_at timestamptz,
 add column if not exists last_digest date;
create unique index if not exists subscriber_token_idx on public.newsletter_subscribers(unsubscribe_token);
create index if not exists new_imports_idx on public.products(created_at desc,id desc)
 where is_active and in_stock and source in ('ebay','aliexpress');

