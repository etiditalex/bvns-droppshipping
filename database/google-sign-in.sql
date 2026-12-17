-- Run after customer-accounts.sql in the BVNS Supabase project.
begin;
alter table public.shop_customers add column if not exists google_sub text;
create unique index if not exists shop_google_identity on public.shop_customers(google_sub);

create or replace function public.shop_google_sign_in(p_email text, p_sub text, p_session text)
returns boolean language plpgsql security invoker set search_path = '' as $$
declare owner_id uuid;
begin
  insert into public.shop_customers as c (email, google_sub) values (p_email, p_sub)
  on conflict (email) do update set google_sub = excluded.google_sub
    where c.google_sub is null or c.google_sub = excluded.google_sub
  returning id into owner_id;
  if owner_id is null then return false; end if;
  insert into public.shop_sessions (customer_id, digest) values (owner_id, p_session);
  return true;
exception when unique_violation then
  -- A changed email must never move an existing identity between customers.
  return false;
end;
$$;
revoke all on function public.shop_google_sign_in(text,text,text) from public, anon, authenticated;
grant execute on function public.shop_google_sign_in(text,text,text) to service_role;
commit;
