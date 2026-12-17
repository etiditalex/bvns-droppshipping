-- Run after catalog-pagination.sql. Existing price_kes values must be supplier
-- costs. Review previously marked-up imports before enabling these rules.
begin;
create table if not exists public.shop_pricing (
 id integer primary key check(id=1),
 mode text not null check(mode in ('tiers','markup','margin')),
 rate numeric(6,2) not null check(rate between 0 and 300 and (mode <> 'margin' or rate<=90)),
 minimum integer not null check(minimum between 0 and 1000000)
);
alter table public.shop_pricing enable row level security;
revoke all on public.shop_pricing from public,anon,authenticated;
grant select,update on public.shop_pricing to service_role;
insert into public.shop_pricing values (1,'tiers',30,200) on conflict do nothing;

-- Interpolate profit between anchors so a higher cost never lowers the price.
create or replace function public.bvns_retail(cost numeric, mode text, rate numeric, minimum integer)
returns bigint language sql immutable strict set search_path='' as $$
select case when cost<=0 then 0 else cost+greatest(minimum,ceil(case
 when mode='margin' then cost*rate/(100-rate)
 when mode='markup' then cost*rate/100
 when cost<=500 then cost*.60
 when cost<=1000 then 300+(cost-500)*.40
 when cost<=2000 then 500+(cost-1000)*.30
 when cost<=5000 then 800+(cost-2000)*950/3000
 when cost<=10000 then 1750+(cost-5000)*.25
 when cost<=20000 then 3000+(cost-10000)*.20
 when cost<=50000 then 5000+(cost-20000)/6
 when cost<=100000 then 10000+(cost-50000)*.10
 else cost*.15 end)) end::bigint
$$;

alter table public.products alter column shop_price drop expression if exists,
 alter column shop_discount drop expression if exists;
alter table public.products add column if not exists shop_original bigint;
grant select(shop_original,shop_price,shop_discount) on public.products to anon,authenticated;
create or replace function public.bvns_apply_price() returns trigger
language plpgsql set search_path='' as $$
declare rule public.shop_pricing%rowtype;
begin
 new.shop_price:=new.price_kes;
 new.shop_original:=new.original_price_kes;
 if new.source in ('aliexpress','ebay') then
   select * into strict rule from public.shop_pricing where id=1 for share;
   new.shop_price:=public.bvns_retail(new.price_kes,rule.mode,rule.rate,rule.minimum);
   new.shop_original:=public.bvns_retail(new.original_price_kes,rule.mode,rule.rate,rule.minimum);
 end if;
 new.shop_discount:=case when new.shop_original>new.shop_price then round(100.0*(new.shop_original-new.shop_price)/new.shop_original) else 0 end;
 return new;
end $$;
drop trigger if exists bvns_apply_price on public.products;
create trigger bvns_apply_price before insert or update of price_kes,original_price_kes,source,shop_price,shop_original,shop_discount on public.products
 for each row execute function public.bvns_apply_price();
create or replace function public.bvns_reprice_all() returns trigger language plpgsql set search_path='' as $$
begin
 update public.products set shop_price=shop_price where source in ('aliexpress','ebay')
 and (shop_price is distinct from public.bvns_retail(price_kes,new.mode,new.rate,new.minimum)
 or shop_original is distinct from public.bvns_retail(original_price_kes,new.mode,new.rate,new.minimum));
 return new;
end $$;
drop trigger if exists bvns_reprice_all on public.shop_pricing;
create trigger bvns_reprice_all after update on public.shop_pricing for each row execute function public.bvns_reprice_all();
update public.shop_pricing set mode=mode where id=1;
update public.products set shop_price=price_kes where source='catalog' and shop_original is distinct from original_price_kes;
create or replace view public.shop_pricing_audit with (security_invoker=true) as
 select p.source, count(*) as listings,
 count(*) filter (where p.price_kes>0 and p.shop_price=public.bvns_retail(p.price_kes,r.mode,r.rate,r.minimum)) as matched,
 count(*) filter (where p.price_kes<=0) as missing_cost
 from public.products p cross join public.shop_pricing r
 where p.source in ('aliexpress','ebay') and r.id=1 group by p.source;
revoke all on public.shop_pricing_audit from public,anon,authenticated;
grant select on public.shop_pricing_audit to service_role;
notify pgrst,'reload schema';
commit;
