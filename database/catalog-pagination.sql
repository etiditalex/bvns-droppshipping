-- Apply once to the existing BVNS Supabase database before deploying.
-- These derived fields are populated for existing products and on every import.
begin;
create or replace function public.bvns_department(label text) returns text
language sql immutable strict parallel safe set search_path='' as $$
select case
 when label ~* '^(https?:|[0-9]{6,}$)' then null
 -- Skip the exact department tests for ordinary product titles.
 when label ~* '\m(?:Computers/Tablets & Networking|Clothing, Shoes & Accessories|Musical Instruments & Gear|Cell Phones & Accessories|Home Theater Projectors|TV, Video & Home Audio|Satellite TV Receivers|DVD & Blu-ray Players|Business & Industrial|Consumer Electronics|Specialty Services|Everything Else|Health & Beauty|Cameras & Photo|Toys & Hobbies|Home & Garden|Dolls & Bears|Collectibles|Movies & TV|TV & Video|Crafts|Baby|TVs)\M' then case
 when label ~* '\mComputers/Tablets & Networking\M' then 'Computers/Tablets & Networking'
 when label ~* '\mClothing, Shoes & Accessories\M' then 'Clothing, Shoes & Accessories'
 when label ~* '\mMusical Instruments & Gear\M' then 'Musical Instruments & Gear'
 when label ~* '\mCell Phones & Accessories\M' then 'Cell Phones & Accessories'
 when label ~* '\mHome Theater Projectors\M' then 'Home Theater Projectors'
 when label ~* '\mTV, Video & Home Audio\M' then 'TV, Video & Home Audio'
 when label ~* '\mSatellite TV Receivers\M' then 'Satellite TV Receivers'
 when label ~* '\mDVD & Blu-ray Players\M' then 'DVD & Blu-ray Players'
 when label ~* '\mBusiness & Industrial\M' then 'Business & Industrial'
 when label ~* '\mConsumer Electronics\M' then 'Consumer Electronics'
 when label ~* '\mSpecialty Services\M' then 'Specialty Services'
 when label ~* '\mEverything Else\M' then 'Everything Else'
 when label ~* '\mHealth & Beauty\M' then 'Health & Beauty'
 when label ~* '\mCameras & Photo\M' then 'Cameras & Photo'
 when label ~* '\mToys & Hobbies\M' then 'Toys & Hobbies'
 when label ~* '\mHome & Garden\M' then 'Home & Garden'
 when label ~* '\mDolls & Bears\M' then 'Dolls & Bears'
 when label ~* '\mCollectibles\M' then 'Collectibles'
 when label ~* '\mMovies & TV\M' then 'Movies & TV'
 when label ~* '\mTV & Video\M' then 'TV & Video'
 when label ~* '\mCrafts\M' then 'Crafts'
 when label ~* '\mBaby\M' then 'Baby'
 when label ~* '\mTVs\M' then 'TVs'
 end
 when label ~* '\y(?:projectors?|home\s+theat(?:er|re))\y' then 'Home Theater Projectors'
 when label ~* '\ysatellite\y' then 'Satellite TV Receivers'
 when label ~* '\y(?:dvd|blu-?ray)\y' then 'DVD & Blu-ray Players'
 when label ~* '\y(?:home\s+audio|sound\s*bars?)\y' then 'TV, Video & Home Audio'
 when label ~* '\y(?:tvs?|televisions?)\y' then 'TVs'
 when label ~* '\ytv\s+(?:and|&)\s+video\y' then 'TV & Video'
 when label ~* '\y(?:computers?|laptops?|notebooks?|tablets?|macbooks?|networking)\y' then 'Computers/Tablets & Networking'
 when label ~* '\y(?:smart\s*phones?|cell\s*phones?|mobile\s*phones?|iphones?|phones?)\y' then 'Cell Phones & Accessories'
 when label ~* '\y(?:cameras?|photography)\y' then 'Cameras & Photo'
 when label ~* '\y(?:furnitures?|gardens?|kitchens?|homes?|office\s+furniture|home\s+decor)\y' then 'Home & Garden'
 when label ~* '\y(?:movies?|films?)\y' then 'Movies & TV'
 when label ~* '\y(?:clothing|clothes|apparels?|fashions?|shoes?|sneakers?|dresses?|accessories)\y' then 'Clothing, Shoes & Accessories'
 when label ~* '\y(?:skincare|make-?up|cosmetics?|beauty)\y' then 'Health & Beauty'
 when label ~* '\y(?:toys?|hobbies|hobby)\y' then 'Toys & Hobbies'
 when label ~* '\y(?:babies|baby|infants?|newborns?)\y' then 'Baby'
 when label ~* '\y(?:guitars?|pianos?|musical|instruments?)\y' then 'Musical Instruments & Gear'
 when label ~* '\y(?:dolls?|teddy\s+bears?)\y' then 'Dolls & Bears'
 when label ~* '\ycrafts?\y' then 'Crafts'
 when label ~* '\ycollectibles?\y' then 'Collectibles'
 when label ~* '\y(?:electronics?|gadgets?)\y' then 'Consumer Electronics'
 when label ~* '\y(?:industrial|machinery)\y' then 'Business & Industrial'
 else null end
$$;
create or replace function public.bvns_terms(label text) returns text[]
language plpgsql immutable strict parallel safe set search_path='' as $$
declare
 s text:=lower(normalize(label,NFKC));
 word text;
 words text[]:='{}';
 synonyms constant jsonb:='{"television":"tv","theater":"theatre","smartphones":"phone","smartphone":"phone","phones":"phone","cellphone":"phone","notebooks":"laptop","notebook":"laptop","laptops":"laptop","women":"woman","womens":"woman","mens":"man","men":"man","children":"kid","kids":"kid","accessories":"accessory","watches":"watch","dresses":"dress","shelves":"shelf","grey":"gray","colour":"color"}';
begin
 s:=regexp_replace(s,'''s\M','','g');
 s:=regexp_replace(s,'\m(smart|mobile|cell)\s+phones?\M','phone','g');
 s:=regexp_replace(s,'\m([0-9]+)\s*(inch(es)?|")','\1 inch','g');
 s:=regexp_replace(s,'\m(iphone|ipad|macbook|pixel|redmi)([0-9])','\1 \2','g');
 s:=regexp_replace(s,'([0-9])\s+(gb|tb|mb|mah|hz|mm|cm|kg|w|g|k)\M','\1\2','g');
 foreach word in array regexp_split_to_array(s,'[^[:alnum:]]+') loop
  if word='' then continue; end if;
  if synonyms ? word then word:=synonyms->>word;
  elsif length(word)>3 and word !~ '(ss|us|is|os|as|[0-9]+s)$' then word:=regexp_replace(word,'s$',''); end if;
  words:=array_append(words,word);
  if word='iphone' then words:=array_append(words,'phone'); end if;
  if word='macbook' then words:=array_append(words,'laptop'); end if;
  if word in ('laptop','desktop','macbook') then words:=array_append(words,'computer'); end if;
  if word in ('chair','desk','sofa','table') then words:=array_append(words,'furniture'); end if;
 end loop;
 return words;
end $$;

create or replace function public.bvns_markup(src text,category_name text) returns integer
language sql immutable parallel safe set search_path='' as $$
select case when src in ('aliexpress','ebay') then case lower(trim(category_name))
when 'fashion' then 300 when 'beauty' then 100 when 'electronics' then 500
when 'computers' then 2500 when 'accessories' then 250 when 'sports' then 800
when 'shoes' then 500 when 'bags' then 500 when 'phone' then 3000 when 'watches' then 1000
else 0 end else 0 end
$$;

alter table public.products
 add column if not exists shop_department text generated always as
 (coalesce(public.bvns_department(name),public.bvns_department(category),trim(category))) stored,
 add column if not exists shop_terms text[] generated always as (public.bvns_terms(name)) stored,
 add column if not exists shop_price bigint generated always as (price_kes::bigint+public.bvns_markup(source,category)) stored,
 add column if not exists shop_discount int generated always as
 (case when original_price_kes>price_kes then round(100.0*(original_price_kes-price_kes)/(original_price_kes::bigint+public.bvns_markup(source,category)))::int else 0 end) stored,
 add column if not exists shop_supplier boolean generated always as (source in ('ebay','aliexpress')) stored;
grant select(shop_department,shop_terms,shop_price,shop_discount,shop_supplier) on public.products to anon,authenticated;
create index if not exists bvns_terms_idx on public.products using gin(shop_terms) where is_active;
create index if not exists bvns_dept_idx on public.products(shop_department,id) where is_active;
create index if not exists bvns_price_idx on public.products(shop_price,id) where is_active;
create index if not exists bvns_discount_idx on public.products(shop_discount desc,id) where is_active;
create index if not exists bvns_home_idx on public.products(shop_supplier desc,sort_order,id) where is_active and in_stock;
create index if not exists bvns_rating_idx on public.products(rating desc,id) where is_active;
create index if not exists bvns_best_idx on public.products(orders_count desc,id) where is_active;
create index if not exists bvns_source_idx on public.products(source,created_at);
create index if not exists bvns_admin_sort_idx on public.products(sort_order,id desc);
create or replace view public.shop_departments with (security_invoker=true) as
 select distinct shop_department from public.products where is_active;
grant select on public.shop_departments to anon,authenticated,service_role;
create or replace view public.shop_stored_categories with (security_invoker=true) as
 select distinct category from public.products;
revoke all on public.shop_stored_categories from public,anon,authenticated;
grant select on public.shop_stored_categories to service_role;
notify pgrst, 'reload schema';
commit;
