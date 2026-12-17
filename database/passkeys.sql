-- Run after customer-accounts.sql. Existing sessions must sign in again to manage passkeys.
begin;
alter table public.shop_sessions add column if not exists issued_at timestamptz;
alter table public.shop_sessions alter column issued_at set default now();
create table if not exists public.shop_passkeys (
 id text primary key,
 customer_id uuid not null references public.shop_customers(id) on delete cascade,
 public_key text not null,
 counter bigint not null check (counter >= 0),
 created_at timestamptz not null default now(),
 last_used timestamptz
);
create index if not exists shop_passkey_owner on public.shop_passkeys(customer_id);
create table if not exists public.shop_passkey_challenges (
 digest text primary key,
 challenge text not null,
 purpose text not null check (purpose in ('register','login')),
 binding text not null,
 expires_at timestamptz not null default now()+interval '5 minutes'
);
create index if not exists shop_passkey_expiry on public.shop_passkey_challenges(expires_at);
alter table public.shop_passkeys enable row level security;
alter table public.shop_passkey_challenges enable row level security;
revoke all on public.shop_passkeys, public.shop_passkey_challenges from public, anon, authenticated;
grant select,insert,update,delete on public.shop_passkeys, public.shop_passkey_challenges to service_role;
commit;
