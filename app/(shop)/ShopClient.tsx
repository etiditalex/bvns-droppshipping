"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ShoppingBag, ArrowLeft, ArrowRight, Shirt, Glasses, Lamp, Flower2, Headphones, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import ProductCard from "@/components/shop/ProductCard";
import { canOptimizeRemoteImage } from "@/lib/image-hosts";
import { formatKes, discountPercent, type Product } from "@/lib/dropship/catalog";
import { categoryNeedsFill, HOME_CATEGORIES, HOME_FILL, pickCategoryCover } from "@/lib/dropship/home-visual";
import { productPath, shopDepartmentByCategory, SHOP_DEPARTMENTS } from "@/lib/dropship/shop-search";

type SortKey = "featured" | "price-asc" | "price-desc" | "rating" | "discount";
type PriceBand = "all" | "under" | "mid" | "over";

const categoryIcons = { fashion: Shirt, accessories: Glasses, home: Lamp, beauty: Flower2, electronics: Headphones };

const REVIEWS = [
  {
    name: "Amina K.",
    quote: "Quality finds and fair Kenya prices. Delivery was smooth.",
    photo: "/brand/home/avatar-1.png",
  },
  {
    name: "Brian O.",
    quote: "The jacket matched the photo. Checkout in KSh was easy.",
    photo: "/brand/home/avatar-2.png",
  },
  {
    name: "Njeri W.",
    quote: "Finally a shop that feels local and still has unique pieces.",
    photo: "/brand/home/avatar-3.png",
  },
] as const;

function SectionHeader({ title, href }: { title: string; href: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-[22px] font-bold text-ink">{title}</h2>
      <Link href={href} className="inline-flex min-h-11 shrink-0 items-center rounded-full border border-gray-300 px-3 sm:px-4 py-2 text-xs font-bold text-ink">
        View All
      </Link>
    </div>
  );
}

function ProductRow({ title, href, items, loading }: { title: string; href: string; items: Product[]; loading: boolean }) {

  return (
    <section className="bv-block">
      <SectionHeader title={title} href={href} />
      {loading && !items.length ? <ShelfLoading/> : !items.length ? <EmptyShelf /> : <div className="bv-rail mt-5 grid auto-cols-[calc((100%_-_0.75rem)/2)] grid-flow-col gap-3 overflow-x-auto pb-3 sm:auto-cols-[calc((100%_-_1.5rem)/3)] lg:auto-cols-[calc((100%_-_2.25rem)/4)]">
        {items.map((item) => (
          <ProductCard key={item.id} product={item} />
        ))}
      </div>}
    </section>
  );
}

function ShelfLoading() {
  return <div role="status" className="my-6 grid grid-cols-2 gap-4 md:grid-cols-4"><span className="sr-only">Loading products</span>{[0,1,2,3].map(i => <div key={i} className="aspect-[3/4] rounded-xl bg-gray-100 motion-safe:animate-pulse"/>)}</div>;
}

function EmptyShelf() {
  return <div className="bv-empty"><p>No offers available right now.</p><Link href="/#categories" className="bv-pill">Shop by category</Link></div>;
}

function Photo({ item }: { item?: Product }) {
  return item?.image ? (
    <Image
      src={item.image}
      fill
      alt={item.name}
      sizes="(max-width:768px) 45vw, 23vw"
      unoptimized={!canOptimizeRemoteImage(item.image)}
      referrerPolicy="no-referrer"
      className="object-contain object-center p-2 transition-transform duration-300 group-hover:scale-105"
    />
  ) : null;
}

function Showcase({ stock, discount }: { stock: Product[]; discount: number | null }) {
  const [slide, setSlide] = useState(0);
  const covers = HOME_CATEGORIES.map((c) => pickCategoryCover(stock, c.slug));

  const banners = [
    ["Discover the Latest Deals", discount ? `Up to ${discount}% Off` : "Shop Without Borders", "/?catalog=1"],
    ["Explore the collection", "Shop Fashion", "/department/fashion"],
    ["Shop by department", "Electronics", "/department/electronics"],
  ] as const;
  const count = covers[4] ? banners.length : 2;
  useEffect(() => {
    if (count < 2) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setSlide((current) => (current + 1) % count), 5000);
    return () => window.clearInterval(timer);
  }, [count]);
  const activeSlide = slide % count;
  const banner = banners[activeSlide];
  const slideProduct = activeSlide === 2 ? covers[4] : activeSlide === 1 ? covers[0] : undefined;
  const picks = stock.slice(0, 4);
  return (
    <>
    <section aria-label="Featured collections" className="bv-banner">
      {slideProduct ? (
        <div className="absolute inset-y-0 right-0 w-[56%] bg-white">
          <Photo item={slideProduct} />
        </div>
      ) : (
        <Image src="/brand/home/hero.png" fill sizes="100vw" priority alt="" className="object-cover object-center" />
      )}
      <div className="absolute inset-0 bg-[linear-gradient(90deg,#023439_0%,#023439_33%,rgba(2,52,57,.78)_49%,rgba(2,52,57,.08)_89%)]"/>
      <div className="bv-hero-copy relative ml-[14.5%] max-w-[68%] text-white" aria-live="polite">
        <p className="text-[clamp(14px,1.95vw,30px)]">{banner[0]}</p>
        <h1 className="mb-5 mt-2 text-[clamp(26px,3.3vw,54px)] font-bold leading-tight">{banner[1]}</h1>
        <Link className="bv-pill" href={banner[2]}>Shop Now</Link>
      </div>
      {[-1,1].map(dir => <button key={dir} aria-label={dir < 0 ? "Previous banner" : "Next banner"} className={`absolute top-[44%] grid size-11 -translate-y-1/2 place-items-center rounded-full bg-white text-ink md:size-11 ${dir < 0 ? "left-1 sm:left-[3%]" : "right-1 sm:right-[3%]"}`} onClick={() => setSlide((slide + dir + count) % count)}>
        {dir < 0 ? <ArrowLeft size={20}/> : <ArrowRight size={20}/>}
      </button>)}
    </section>
    <div className="bv-panels" role="region" aria-label="Featured deals" tabIndex={0}>
      <Link href="/department/fashion" className="group relative flex flex-col">
        <h2>Featured fashion</h2>
        <div className="relative flex-1 overflow-hidden rounded-md bg-mint">
          {covers[0] ? <Photo item={covers[0]}/> : <Image src="/brand/home/hero.png" alt="" fill sizes="32vw" className="object-cover object-left"/>}
        </div>
        <span className="bv-pill relative -mt-6 self-center">Shop Now</span>
      </Link>
      <div className="flex flex-col">
        <h2 className="flex justify-between">Deals around you <Link href="/?catalog=1" className="text-xs text-forest">View all</Link></h2>
        <div className="grid flex-1 grid-cols-2 grid-rows-2 gap-2">
          {HOME_CATEGORIES.slice(1).map((c,i) => {
            const item = picks[i] ?? covers[i+1];
            const Icon = categoryIcons[c.slug];
            return <Link key={c.slug} className="group relative flex flex-col border-b" href={item ? productPath(item.id) : "/department/"+c.slug}>
              <span className="relative grid flex-1 place-items-center overflow-hidden">{item ? <Photo item={item}/> : <Icon size={36} className="text-forest"/>}</span>
              <span className="max-w-full truncate text-xs">{item ? formatKes(item.price) : c.label}</span>
            </Link>;
          })}
        </div>
      </div>
      <div className="grid grid-cols-2 grid-rows-2 gap-3 !bg-transparent !p-0 !shadow-none">
        {[4,1,2].map((k,i) => {
          const c = HOME_CATEGORIES[k], Icon = categoryIcons[c.slug], item = stock[i+4] ?? covers[k];
          return <Link key={k} href={item ? productPath(item.id) : "/department/"+c.slug} className={`group relative grid place-items-center overflow-hidden rounded-lg bg-white shadow-sm ${i===2 ? "col-span-2 grid-cols-2" : ""}`}>
            <span className={`relative grid h-full w-full place-items-center ${["bg-red-100","bg-indigo-100","bg-sky-100"][i]}`}>{item ? <Photo item={item}/> : <Icon size={46}/>}</span>
            {i===2 && <span className="px-2 text-sm font-bold"><span className="line-clamp-2 [overflow-wrap:anywhere]">{item?.name ?? c.label}</span><span className="bv-pill mt-2 !px-4">Shop Now</span></span>}
          </Link>;
        })}
      </div>
    </div>
    <div className="mx-auto grid w-[94%] max-w-[1440px] grid-cols-2 gap-3 md:grid-cols-4">
      {HOME_CATEGORIES.slice(0,4).map((c,i) => {
        const Icon=categoryIcons[c.slug];
        return <Link key={c.slug} href={"/department/"+c.slug} className="group relative grid aspect-[1.7] place-items-center overflow-hidden rounded-lg bg-mint">
          {covers[i] ? <Photo item={covers[i]}/> : <Icon size={54} className="text-forest"/>}
          <span className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/70 to-transparent pt-8 pb-3 text-center text-sm font-semibold text-white">{c.label}</span>
        </Link>;
      })}
    </div>
    </>
  );
}

export default function ShopClient({
  initialProducts,
}: {
  departments?: unknown;
  initialProducts: Product[];
}) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("featured");
  const [priceBand, setPriceBand] = useState<PriceBand>("all");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [saleOnly, setSaleOnly] = useState(false);
  const [hydrating, setHydrating] = useState(true);
  const [pulling, setPulling] = useState(false);
  const [supplierNote, setSupplierNote] = useState<string | null>(null);
  const [focusIds, setFocusIds] = useState<number[]>([]);
  const pullRequest = useRef(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const urlQuery = useSearchParams().get("q") ?? "";
  const catalogView = useSearchParams().get("catalog") === "1";
  const [trackedQuery, setTrackedQuery] = useState(urlQuery);
  if (urlQuery !== trackedQuery) {
    setTrackedQuery(urlQuery);
    setSearchQuery(urlQuery);
  }

  const pullSupplier = useCallback(async (query: string, category?: string) => {
    const q = query.trim();
    if (q.length < 2) return;
    const requestId = ++pullRequest.current;
    setPulling(true);
    setSupplierNote(null);
    try {
      const params = new URLSearchParams({ q });
      if (category) params.set("category", category);
      const response = await fetch(`/api/dropship/search?${params.toString()}`, { cache: "no-store" });
      const body = (await response.json()) as {
        configured?: boolean;
        products?: Product[];
        warning?: string | null;
      };
      if (requestId !== pullRequest.current) return;
      const incoming = Array.isArray(body.products) ? body.products : [];
      if (incoming.length > 0) {
        setProducts((prev) => {
          const incomingIds = new Set(incoming.map((item) => item.id));
          return [...incoming, ...prev.filter((item) => !incomingIds.has(item.id))];
        });
        setFocusIds(category ? [] : incoming.map((item) => item.id));
        setPriceBand("all");
        setInStockOnly(false);
        setSaleOnly(false);
        setSupplierNote(`${incoming.length} supplier product${incoming.length === 1 ? "" : "s"} added to the shop.`);
      } else if (body.configured === false) {
        setFocusIds([]);
        setSupplierNote("Supplier catalog is not connected yet. You are browsing this shop's own products.");
      } else if (body.warning && !category) {
        setFocusIds([]);
        setSupplierNote(body.warning);
      } else if (!response.ok && !category) {
        setSupplierNote("Supplier search is unavailable right now.");
      }
    } catch {
      if (requestId !== pullRequest.current) return;
      setSupplierNote("Supplier search is unavailable right now.");
    } finally {
      if (requestId === pullRequest.current) setPulling(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const hydrate = async () => {
      let configured = false;
      try {
        const response = await fetch("/api/dropship/search", { cache: "no-store" });
        const body = (await response.json()) as { configured?: boolean };
        configured = Boolean(body.configured);
      } catch {
        return;
      }
      if (!configured || cancelled) return;

      const merge = (incoming: Product[]) => {
        if (incoming.length === 0) return;
        setProducts((prev) => {
          const incomingIds = new Set(incoming.map((item) => item.id));
          return [...incoming, ...prev.filter((item) => !incomingIds.has(item.id))];
        });
      };

      let catalog = initialProducts;
      for (const category of HOME_FILL) {
        if (cancelled) return;
        if (!categoryNeedsFill(catalog, category.slug)) continue;
        const params = new URLSearchParams({ q: category.query, category: category.department });
        try {
          const response = await fetch(`/api/dropship/search?${params.toString()}`, { cache: "no-store" });
          const body = (await response.json()) as { products?: Product[] };
          const incoming = Array.isArray(body.products) ? body.products : [];
          if (cancelled) return;
          merge(incoming);
          if (incoming.length > 0) {
            const incomingIds = new Set(incoming.map((item) => item.id));
            catalog = [...incoming, ...catalog.filter((item) => !incomingIds.has(item.id))];
          }
        } catch {
          /* keep filling remaining departments */
        }
      }
    };
    void hydrate().finally(() => { if (!cancelled) setHydrating(false); });
    return () => {
      cancelled = true;
    };
  }, [initialProducts]);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) return;
    const timer = window.setTimeout(() => {
      setSelectedCategory("All");
      void pullSupplier(q);
    }, 700);
    return () => window.clearTimeout(timer);
  }, [searchQuery, pullSupplier]);

  const browsing =
    !catalogView &&
    selectedCategory === "All" &&
    !searchQuery.trim() &&
    !saleOnly &&
    !inStockOnly &&
    priceBand === "all" &&
    sort === "featured";

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const focusing = q.length >= 2 && focusIds.length > 0;
    const list = products.filter((item) => {
      const matchesSearch =
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      if (focusing && !focusIds.includes(item.id) && !matchesSearch) return false;
      const matchesCategory =
        focusing ||
        selectedCategory === "All" ||
        item.category === selectedCategory ||
        shopDepartmentByCategory(item.category)?.id === selectedCategory;
      const matchesQuery = focusing || matchesSearch;
      const matchesStock = !inStockOnly || item.inStock;
      const matchesSale = !saleOnly || discountPercent(item.price, item.originalPrice) != null;
      const matchesPrice =
        priceBand === "all" ||
        (priceBand === "under" && item.price < 2000) ||
        (priceBand === "mid" && item.price >= 2000 && item.price <= 5000) ||
        (priceBand === "over" && item.price > 5000);
      return matchesCategory && matchesQuery && matchesStock && matchesSale && matchesPrice;
    });
    const sorted = [...list];
    if (sort === "price-asc") sorted.sort((a, b) => a.price - b.price);
    else if (sort === "price-desc") sorted.sort((a, b) => b.price - a.price);
    else if (sort === "rating") sorted.sort((a, b) => b.rating - a.rating || b.orders - a.orders);
    else if (sort === "discount") {
      sorted.sort(
        (a, b) => (discountPercent(b.price, b.originalPrice) ?? 0) - (discountPercent(a.price, a.originalPrice) ?? 0)
      );
    }
    if (focusing && sort === "featured") {
      const rank = new Map(focusIds.map((id, index) => [id, index]));
      sorted.sort((a, b) => (rank.get(a.id) ?? 1000) - (rank.get(b.id) ?? 1000));
    }
    return sorted;
  }, [products, selectedCategory, searchQuery, focusIds, inStockOnly, saleOnly, priceBand, sort]);

  const available = products.filter(item => item.image && item.inStock && item.price > 0);
  const stocked = [...new Map([...available.filter(p => p.source === "aliexpress"), ...available].map(p => [p.id, p])).values()];
  const trending = stocked.slice(0, 3);
  const loading = hydrating && !stocked.length;
  const deals = [...stocked]
    .filter((item) => discountPercent(item.price, item.originalPrice))
    .sort((a, b) => (discountPercent(b.price, b.originalPrice) ?? 0) - (discountPercent(a.price, a.originalPrice) ?? 0));
  const best = [...stocked].sort((a, b) => b.orders - a.orders).slice(0, 6);
  const limited = deals.slice(0, 10);
  const maxOff = deals.length ? discountPercent(deals[0].price, deals[0].originalPrice) : null;
  const activeFilterCount = (priceBand !== "all" ? 1 : 0) + (inStockOnly ? 1 : 0) + (saleOnly ? 1 : 0);

  return (
    <div className="shop-market overflow-x-hidden bg-white">
      {supplierNote ? <p className="px-4 pt-3 text-sm text-ink-muted md:px-12 lg:px-20">{supplierNote}</p> : null}
      {pulling && !browsing ? <p className="px-4 pt-3 text-sm text-ink-muted md:px-12 lg:px-20">Searching the supplier catalog.</p> : null}

      {browsing ? (
        <>
          <Showcase stock={stocked} discount={maxOff}/>
          <div className="mx-auto max-w-[1440px]">
          <div id="trending" className="bv-block">
            <SectionHeader title="Trending Product" href="/?catalog=1" />
            {trending.length ? <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-[1fr_1fr_1fr_1.35fr]">
              {trending.map(item => <ProductCard key={item.id} product={item}/>)}
              {stocked.length > 3 && <div className="grid grid-cols-2 gap-2 rounded-xl p-2 shadow-sm">
                <h3 className="col-span-2 font-semibold">More to explore</h3>
                {stocked.slice(3,7).map(item => <Link key={item.id} href={productPath(item.id)} className="group relative min-h-24 overflow-hidden"><Photo item={item}/></Link>)}
              </div>}
            </div> : loading ? <ShelfLoading/> : <p role="status" className="py-6 text-ink-muted">{pulling ? "Loading products." : "No products are available right now. Please check back soon."}</p>}
          </div>
          <section id="categories" className="bv-block">
            <SectionHeader title="Start exploring now" href="/?catalog=1"/>
            <div className="bv-rail mt-6 grid auto-cols-[38%] grid-flow-col gap-3 overflow-x-auto sm:auto-cols-[23%] lg:auto-cols-[17%]">
              {SHOP_DEPARTMENTS.map(d => {
                const item = pickCategoryCover(stocked,d.slug) ?? stocked.find(p => shopDepartmentByCategory(p.category)?.slug === d.slug);
                return <Link key={d.slug} href={"/department/"+d.slug} className="group min-w-0 rounded-lg border p-2 text-center text-xs sm:text-sm [overflow-wrap:anywhere]">
                  <span className="relative grid aspect-square place-items-center overflow-hidden">{item ? <Photo item={item}/> : <ShoppingBag className="text-forest" size={40}/>}</span>
                  {d.title.replace(" in Kenya","")}
                </Link>;
              })}
            </div>
          </section>
          <section id="best" className="bv-block">
            <SectionHeader title="Best selling product" href="/?catalog=1"/>
            {loading ? <ShelfLoading/> : !best.length ? <EmptyShelf/> : <div className={best.length === 6 ? "bv-mosaic" : "bv-mosaic bv-small"}>
              {best.map(item => <Link key={item.id} className="group relative overflow-hidden rounded-lg bg-gray-50" href={productPath(item.id)}>
                <Photo item={item}/><span className="absolute bottom-2 left-1/2 max-w-[90%] -translate-x-1/2 truncate rounded-full bg-white px-3 py-1 text-xs shadow">{formatKes(item.price)}</span>
              </Link>)}
            </div>}
          </section>
          <ProductRow title="Limited Time Deal" href="/?catalog=1" items={limited} loading={hydrating} />

          <section className="bv-block pb-12 text-center">
            <h2 className="text-2xl font-bold text-forest">Our Happy Customers</h2>
            <p className="mx-auto mt-2 max-w-md text-sm text-ink-muted">What shoppers say about their orders, from checkout to delivery.</p>
            <div className="my-8 grid items-center gap-5 text-left md:grid-cols-[1fr_1.15fr_1fr]">
              {REVIEWS.map(review => <article key={review.name} className="min-w-0 rounded-xl border p-4 lg:p-5 shadow-sm even:bg-[#eaf8e7] md:even:py-9">
                <div className="mb-3 flex flex-wrap items-center gap-2"><Image src={review.photo} alt="" width={40} height={40} className="rounded-md object-cover"/><strong>{review.name}</strong><span className="text-amber-400" aria-label="5 stars">★★★★★</span></div>
                <p className="text-sm">{review.quote}</p>
              </article>)}
            </div>
            <div className="bv-rail mb-8 flex gap-4 overflow-x-auto">
              {stocked.filter(p => p.reviews > 0 && p.rating > 0).slice(0,8).map(p => <Link key={p.id} href={productPath(p.id)} className="flex min-w-0 basis-[78%] shrink-0 items-center gap-3 rounded-xl border p-4 text-left md:basis-[29%]">
                <span className="relative size-16 shrink-0"><Photo item={p}/></span>
                <span className="min-w-0 text-sm"><span className="line-clamp-2">{p.name}</span><span className="text-amber-600">★ {p.rating.toFixed(1)}</span> · {p.reviews} reviews</span>
              </Link>)}
            </div>
            <Link href="/contact" className="bv-pill !bg-[#023439] !text-white">Get in touch</Link>
          </section>
          </div>
        </>
      ) : (
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-5 md:px-12 lg:px-20">
          <h1 className="mb-4 text-[22px] font-bold text-ink">
            {selectedCategory === "All" ? "Shop results" : selectedCategory === "Phone" ? "Phones" : selectedCategory}
          </h1>
          <div className="mb-3 rounded-2xl bg-white px-3 py-2 shadow-sm">
            <div className="flex items-center gap-2 sm:hidden">
              <button
                type="button"
                onClick={() => setFiltersOpen((open) => !open)}
                aria-expanded={filtersOpen}
                className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-mint px-3 text-xs font-semibold text-ink"
              >
                <SlidersHorizontal className="h-4 w-4 text-ink-muted" />
                Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
              </button>
              <p className="ml-auto text-xs font-semibold text-ink-muted">{filteredProducts.length}</p>
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value as SortKey)}
                aria-label="Sort products"
                className="min-h-11 max-w-[46%] rounded-full border border-[#E5E7EB] bg-white px-3 text-xs font-semibold text-ink"
              >
                <option value="featured">Featured</option>
                <option value="price-asc">Price: low to high</option>
                <option value="price-desc">Price: high to low</option>
                <option value="rating">Top rated</option>
                <option value="discount">Biggest discount</option>
              </select>
            </div>
            <div className={`${filtersOpen ? "mt-3 flex" : "hidden"} flex-wrap items-center gap-2 text-sm sm:mt-0 sm:flex`}>
              {(
                [
                  ["all", "Any price"],
                  ["under", "Under 2,000"],
                  ["mid", "2,000 - 5,000"],
                  ["over", "Over 5,000"],
                ] as const
              ).map(([id, label]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => setPriceBand(id)}
                  className={`min-h-10 rounded-full px-3 py-2 text-xs font-semibold ${
                    priceBand === id ? "bg-forest/10 text-forest" : "text-ink-muted hover:bg-mint"
                  }`}
                >
                  {label}
                </button>
              ))}
              <button
                type="button"
                onClick={() => setInStockOnly((value) => !value)}
                className={`min-h-10 rounded-full px-3 py-2 text-xs font-semibold ${inStockOnly ? "bg-forest/10 text-forest" : "text-ink-muted"}`}
              >
                In stock
              </button>
              <button
                type="button"
                onClick={() => setSaleOnly((value) => !value)}
                className={`min-h-10 rounded-full px-3 py-2 text-xs font-semibold ${saleOnly ? "bg-forest/10 text-forest" : "text-ink-muted"}`}
              >
                On sale
              </button>
            </div>
          </div>
          <div className="grid grid-cols-2 gap-3 pb-8 sm:grid-cols-3 lg:grid-cols-4">
            {filteredProducts.map((item) => (
              <ProductCard key={item.id} product={item} />
            ))}
          </div>
          {filteredProducts.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-[#E5E7EB] bg-white px-6 py-16 text-center">
              <p className="text-lg font-bold text-ink">No products match.</p>
              <p className="mt-2 text-sm text-ink-muted">
                {products.length === 0
                  ? "The shop is empty. Search a product name to pull it from the supplier catalog."
                  : "Try another department, clear the price filter, or search a different word."}
              </p>
            </div>
          ) : null}
        </div>
      )}
    </div>
  );
}
