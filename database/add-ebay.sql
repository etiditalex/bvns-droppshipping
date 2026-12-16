begin;
alter table public.products drop constraint if exists products_source_check;
alter table public.products add constraint products_source_check check (source in ('catalog','aliexpress','ebay'));
commit;
