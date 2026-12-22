-- Run after schema.sql and site-activity.sql in the BVNS Supabase SQL editor.
begin;
create table if not exists public.storefront_settings(
 id int primary key check(id=1), config jsonb not null default '{}'::jsonb
);
insert into public.storefront_settings(id) values(1) on conflict do nothing;
create table if not exists public.storefront_events(
 day date not null default ((now() at time zone 'Africa/Nairobi')::date),
 product_id bigint not null references public.products(id) on delete cascade,
 event text not null check(event in ('click','cart','broken')),
 visit text not null check(length(visit)=64),
 primary key(day,product_id,event,visit)
);
alter table public.storefront_settings enable row level security;
alter table public.storefront_events enable row level security;
revoke all on public.storefront_settings, public.storefront_events from public, anon, authenticated;
grant select,update on public.storefront_settings to service_role;
grant select,insert,delete on public.storefront_events to service_role;

create or replace function public.bvns_storefront_metrics() returns jsonb
language sql stable security invoker set search_path=public as $$
with activity as (
 select split_part(page,'/',3)::bigint as pid,count(distinct visit) as views,0 as clicks,0 as carts,0 as sales,0 as broken
 from site_views where created_at>=now()-interval '7 days' and page ~ '^/product/[0-9]{1,16}$' and device <> 'Bot' group by 1
 union all
 select product_id,0,count(distinct visit) filter(where event='click'),count(distinct visit) filter(where event='cart'),0,
 count(distinct visit) filter(where event='broken' and day=(now() at time zone 'Africa/Nairobi')::date)
 from storefront_events where day>=(now() at time zone 'Africa/Nairobi')::date-6 group by 1
 union all
 select (line->>'product_id')::bigint,0,0,0,count(distinct o.id),0
 from orders o cross join lateral jsonb_array_elements(o.items::jsonb) line
 where o.status='paid' and o.fulfilment_status not in ('cancelled','refunded') and o.created_at>=now()-interval '7 days' and line->>'product_id' ~ '^[0-9]{1,16}$' group by 1
), totals as (
 select pid,sum(views) as views,sum(clicks) as clicks,sum(carts) as carts,sum(sales) as sales,sum(broken) as broken from activity group by pid
)
select coalesce(jsonb_object_agg(pid,to_jsonb(totals)-'pid'),'{}'::jsonb) from totals;
$$;
revoke all on function public.bvns_storefront_metrics() from public,anon,authenticated;
grant execute on function public.bvns_storefront_metrics() to service_role;
create or replace function public.bvns_clear_storefront_events() returns trigger language plpgsql security invoker set search_path=public as $$
begin
 delete from storefront_events where day<(now() at time zone 'Africa/Nairobi')::date-6;
 return null;
end;
$$;
drop trigger if exists clear_storefront_events on public.storefront_events;
create trigger clear_storefront_events after insert on public.storefront_events for each statement execute function public.bvns_clear_storefront_events();
commit;
