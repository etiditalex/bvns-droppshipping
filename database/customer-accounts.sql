-- Apply once in the BVNS Supabase SQL editor after schema.sql.
begin;
create table if not exists public.shop_customers (
 id uuid primary key default gen_random_uuid(),
 email text not null unique,
 verified_at timestamptz not null default now()
);
create table if not exists public.shop_codes (
 email text primary key,
 digest text not null,
 sent_at timestamptz not null default now(),
 attempts integer not null default 0
);
create table if not exists public.shop_sessions (
 digest text primary key,
 customer_id uuid not null references public.shop_customers on delete cascade,
 expires_at timestamptz not null default now() + interval '30 days'
);
create index if not exists shop_sessions_expiry on public.shop_sessions(expires_at);
alter table public.orders add column if not exists customer_id uuid references public.shop_customers(id);
create index if not exists orders_by_customer on public.orders(customer_id,created_at desc);
alter table public.shop_customers enable row level security;
alter table public.shop_codes enable row level security;
alter table public.shop_sessions enable row level security;
revoke all on public.shop_customers, public.shop_codes, public.shop_sessions from public, anon, authenticated;
grant select, insert, update, delete on public.shop_customers, public.shop_codes, public.shop_sessions to service_role;

create or replace function public.shop_request_code(p_email text, p_digest text)
returns boolean language plpgsql security invoker set search_path = '' as $$
begin
 delete from public.shop_codes where sent_at < now() - interval '10 minutes';
 insert into public.shop_codes(email,digest) values(p_email,p_digest)
 on conflict(email) do update set digest=excluded.digest, sent_at=now(), attempts=0
 where shop_codes.sent_at <= now() - interval '60 seconds';
 return found;
end;
$$;

create or replace function public.shop_verify_code(p_email text, p_digest text, p_session text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare
 expected text;
 owner_id uuid;
begin
 update public.shop_codes set attempts=attempts+1
 where email=p_email and attempts<5 and sent_at>now()-interval '10 minutes'
 returning digest into expected;
 if not found or expected is distinct from p_digest then return false; end if;
 delete from public.shop_codes where email=p_email;
 insert into public.shop_customers(email) values(p_email) on conflict(email) do nothing;
 select id into strict owner_id from public.shop_customers where email=p_email;
 delete from public.shop_sessions where expires_at<=now();
 insert into public.shop_sessions(digest,customer_id) values(p_session,owner_id);
 return true;
end;
$$;
revoke execute on function public.shop_request_code(text,text), public.shop_verify_code(text,text,text) from public,anon,authenticated;
grant execute on function public.shop_request_code(text,text), public.shop_verify_code(text,text,text) to service_role;
commit;
