-- Run in the existing BVNS Supabase project BEFORE deploying the new admin code.
begin;
create table if not exists public.site_views (
 id bigint generated always as identity primary key,
 created_at timestamptz not null default now(),
 visit text not null check (length(visit)=64),
 ip inet,
 page text not null check(length(page) between 1 and 110),
 device text not null check(device in ('Phone','Tablet','Desktop','Bot'))
);
create index if not exists site_views_time on public.site_views(created_at desc,id desc);
create index if not exists site_views_ip on public.site_views(ip,created_at desc);
create table if not exists public.admin_code_checks (
 sid text primary key,
 challenge text not null,
 attempts integer not null default 0,
 expires_at timestamptz not null
);
create table if not exists public.request_buckets (
 bucket text primary key,
 hits integer not null,
 until_at timestamptz not null
);
alter table public.site_views enable row level security;
alter table public.admin_code_checks enable row level security;
alter table public.request_buckets enable row level security;
revoke all on public.site_views,public.admin_code_checks,public.request_buckets from public,anon,authenticated;
grant select,insert,delete on public.site_views to service_role;
grant select,insert,update,delete on public.admin_code_checks,public.request_buckets to service_role;

-- Concurrent requests across serverless instances share one counter.
create or replace function public.bvns_allow(p_bucket text,p_cap int,p_seconds int)
returns boolean language plpgsql security invoker set search_path='' as $$
declare total int;
begin
 insert into public.request_buckets as b values(p_bucket,1,now()+make_interval(secs=>p_seconds))
 on conflict(bucket) do update set
 hits=case when b.until_at<=now() then 1 else b.hits+1 end,
 until_at=case when b.until_at<=now() then excluded.until_at else b.until_at end
 where b.hits<p_cap or b.until_at<=now()
 returning hits into total;
 return total is not null;
end $$;

-- A correct code consumes the challenge atomically. Restoring old cookies cannot reset attempts.
create or replace function public.bvns_check_admin(p_sid text,p_challenge text,p_correct boolean)
returns boolean language plpgsql security invoker set search_path='' as $$
begin
 update public.admin_code_checks set attempts=attempts+1,
 expires_at=case when p_correct then now() else expires_at end
 where sid=p_sid and challenge=p_challenge and attempts<5 and expires_at>now();
 return found and p_correct;
end $$;

create or replace function public.bvns_activity(p_days integer)
returns jsonb language sql stable security invoker set search_path='' as $$
 with views as (
 select *, (created_at at time zone 'Africa/Nairobi')::date as local_day
 from public.site_views where created_at>=greatest(now()-interval '30 days',
 (((now() at time zone 'Africa/Nairobi')::date - (least(greatest(p_days,1),30)-1))::timestamp at time zone 'Africa/Nairobi'))
 ), people as (select * from views where device <> 'Bot')
 select jsonb_build_object(
 'views',count(*),'visits',count(distinct visit),'ips',count(distinct ip),
 'recent',count(distinct visit) filter(where created_at>=now()-interval '5 minutes'),
 'bots',(select count(*) from views where device='Bot'),
 'pages',coalesce((select jsonb_agg(x) from (select page,count(*) as hits from people group by page order by hits desc,page limit 10)x),'[]'::jsonb),
 'daily',coalesce((select jsonb_agg(x) from (select local_day as day,count(*) as views,count(distinct visit) as visits from people group by local_day order by local_day)x),'[]'::jsonb),
 'devices',coalesce((select jsonb_agg(x) from (select device,count(*) as hits from people group by device order by hits desc)x),'[]'::jsonb)
 ) from people
$$;
revoke all on function public.bvns_activity(int),public.bvns_check_admin(text,text,boolean),public.bvns_allow(text,int,int) from public,anon,authenticated;
grant execute on function public.bvns_activity(int),public.bvns_check_admin(text,text,boolean),public.bvns_allow(text,int,int) to service_role;

-- Supabase Cron
create extension if not exists pg_cron;
select cron.schedule('bvns-activity-cleanup','12 * * * *', $job$
 delete from public.site_views where created_at < now()-interval '30 days';
 delete from public.admin_code_checks where expires_at <= now();
 delete from public.request_buckets where until_at <= now();
$job$);
commit;
