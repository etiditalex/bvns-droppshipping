create extension if not exists pg_net with schema extensions;
create schema if not exists bvns_jobs;
revoke all on schema bvns_jobs from public, anon, authenticated;
create table bvns_jobs.price_runs (
 token uuid primary key default gen_random_uuid(), started timestamptz default now(), used timestamptz, request_id bigint
);
create function public.consume_price_run(ticket uuid) returns boolean language plpgsql security definer set search_path='' as $$
begin
 update bvns_jobs.price_runs set used=now() where token=ticket and used is null and started>now()-interval '90 seconds';
 return found;
end $$;
revoke all on function public.consume_price_run(uuid) from public,anon,authenticated;
grant execute on function public.consume_price_run(uuid) to service_role;
create function bvns_jobs.run_prices() returns void language plpgsql security definer set search_path='' as $$
declare t uuid; rid bigint;
begin
 if not pg_try_advisory_xact_lock(867354055) then return; end if;
 if exists(select from bvns_jobs.price_runs where started>now()-interval '55 seconds') then return; end if;
 delete from bvns_jobs.price_runs where started<now()-interval '2 days';
 if not exists(select from public.products where is_active and source in ('aliexpress','ebay') and (supplier_attempt_at is null or supplier_attempt_at < now()-case when source='ebay' then interval '24 hours' else interval '6 hours' end)) then return; end if;
 insert into bvns_jobs.price_runs default values returning token into t;
 select net.http_post(url:='https://bvns.co.ke/api/cron',headers:=jsonb_build_object('Content-Type','application/json','Authorization','Bearer '||t::text),body:='{}'::jsonb,timeout_milliseconds:=60000) into rid;
 update bvns_jobs.price_runs set request_id=rid where token=t;
end $$;
revoke all on function bvns_jobs.run_prices() from public,anon,authenticated;
