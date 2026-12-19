-- Apply after schema.sql and customer-accounts.sql.
begin;
create table if not exists public.bvns_reviews (
  product_id bigint not null references public.products(id) on delete cascade,
  customer_id uuid not null references public.shop_customers(id) on delete cascade,
  stars smallint not null check (stars between 1 and 5),
  matches_description boolean not null,
  primary key(product_id, customer_id)
);
alter table public.bvns_reviews enable row level security;
revoke all on public.bvns_reviews from public, anon, authenticated;
grant select, insert, update on public.bvns_reviews to service_role;
create index if not exists bvns_review_orders on public.orders(customer_id)
  where status='paid' and fulfilment_status='delivered';

create or replace function public.bvns_product_feedback(
  p_product bigint, p_customer uuid, p_stars integer default null, p_matches boolean default null
) returns jsonb language plpgsql security invoker set search_path = public, pg_temp as $$
declare eligible boolean;
begin
  if not exists(select 1 from public.products where id=p_product and is_active) then
    return null;
  end if;
  select exists (
    select 1 from public.orders where customer_id=p_customer and status='paid'
      and fulfilment_status='delivered'
      and items @> jsonb_build_array(jsonb_build_object('product_id',p_product))
  ) into eligible;
  if p_stars is not null then
    if not eligible then raise insufficient_privilege; end if;
    insert into public.bvns_reviews(product_id,customer_id,stars,matches_description)
      values(p_product,p_customer,p_stars,p_matches)
      on conflict(product_id,customer_id) do update
      set stars=excluded.stars,matches_description=excluded.matches_description;
  end if;
  return (select jsonb_build_object(
    'count',count(*),'average',round(avg(stars),1),
    'matches',count(*) filter(where matches_description),
    'eligible',eligible,
    'mine',max(stars) filter(where customer_id=p_customer),
    'myMatch',bool_or(matches_description) filter(where customer_id=p_customer)
  ) from public.bvns_reviews where product_id=p_product);
end;
$$;
revoke all on function public.bvns_product_feedback(bigint,uuid,integer,boolean) from public, anon, authenticated;
grant execute on function public.bvns_product_feedback(bigint,uuid,integer,boolean) to service_role;
commit;
