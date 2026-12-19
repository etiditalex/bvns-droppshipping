-- Run after hot-deals.sql. CSV-only contacts never join automatic newsletters.
begin;
alter table public.newsletter_subscribers add column if not exists campaign_only boolean not null default false;
alter table public.hot_deal_jobs
 add column if not exists campaign_subject text,
 add column if not exists campaign_categories text[],
 add column if not exists recipient_count integer,
 add column if not exists accepted_count integer not null default 0,
 add column if not exists requested_by uuid;
create table if not exists public.campaign_audience (
 job_id uuid references public.hot_deal_jobs(id) on delete cascade,
 email text references public.newsletter_subscribers(email) on delete cascade,
 primary key(job_id,email)
);
alter table public.campaign_audience enable row level security;
revoke all on public.campaign_audience from public,anon,authenticated;
grant select,insert,delete on public.campaign_audience to service_role;

create or replace function public.campaign_categories() returns table(category text)
language sql stable set search_path='' as $$
 select distinct p.category from public.products p where p.is_active and p.in_stock and p.shop_price>0 and p.image_url like 'https://%' order by 1
$$;

create or replace function public.campaign_queue(addresses text[], campaign uuid, title text, categories text[], products bigint[], actor uuid)
returns int language plpgsql set search_path='' as $$
declare eligible text[]; total int;
begin
 select array_agg(distinct a) into eligible from unnest(addresses) a
 where not exists(select 1 from public.newsletter_subscribers s where lower(s.email)=a and s.unsubscribed_at is not null);
 total:=coalesce(cardinality(eligible),0);
 if campaign is null or total=0 then return total; end if;
 insert into public.hot_deal_jobs(id,product_ids,campaign_subject,campaign_categories,recipient_count,requested_by)
 values(campaign,products,title,categories,total,actor)
 on conflict(id) do nothing;
 if not found then return (select recipient_count from public.hot_deal_jobs where id=campaign); end if;
 insert into public.newsletter_subscribers(email,campaign_only)
 select a,true from unnest(eligible) a on conflict(email) do nothing;
 insert into public.campaign_audience(job_id,email) select campaign,a from unnest(eligible) a;
 return total;
end;
$$;
create or replace function public.campaign_batch(campaign uuid, cursor_token uuid)
returns table(email text,unsubscribe_token uuid) language sql stable set search_path='' as $$
 select s.email,s.unsubscribe_token from public.campaign_audience a join public.newsletter_subscribers s on a.email=s.email
 where a.job_id=campaign and s.unsubscribed_at is null and (cursor_token is null or s.unsubscribe_token>cursor_token)
 order by s.unsubscribe_token limit 50
$$;
revoke execute on function public.campaign_categories(),public.campaign_queue(text[],uuid,text,text[],bigint[],uuid),public.campaign_batch(uuid,uuid) from public,anon,authenticated;
grant execute on function public.campaign_categories(),public.campaign_queue(text[],uuid,text,text[],bigint[],uuid),public.campaign_batch(uuid,uuid) to service_role;
commit;
