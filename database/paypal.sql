-- Run in Supabase before enabling PayPal. Existing Paystack references stay unchanged.
alter table public.orders
 add column if not exists charge_subunit bigint,
 add column if not exists paypal_order_id text,
 add column if not exists paypal_capture_id text,
 add column if not exists paypal_usd_to_kes numeric(12,4),
 add column if not exists paypal_environment text;
create unique index if not exists paypal_order_unique on public.orders(paypal_order_id) where paypal_order_id is not null;
create unique index if not exists paypal_capture_unique on public.orders(paypal_capture_id) where paypal_capture_id is not null;
