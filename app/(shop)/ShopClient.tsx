"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import ProductCard from "@/components/shop/ProductCard";
import { canOptimizeRemoteImage } from "@/lib/image-hosts";
import { discountPercent, type Product } from "@/lib/dropship/catalog";
import { categoryNeedsFill, HOME_CATEGORIES, pickCategoryCover } from "@/lib/dropship/home-visual";
import { productPath, shopDepartmentByCategory, shopDepartmentBySlug } from "@/lib/dropship/shop-search";

type SortKey = "featured" | "price-asc" | "price-desc" | "rating" | "discount";
type PriceBand = "all" | "under" | "mid" | "over";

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

function takeUnique(source: Product[], count: number, used: Set<number>): Product[] {
  const picked: Product[] = [];
  for (const item of source) {
    if (used.has(item.id) || !item.image) continue;
    used.add(item.id);
    picked.push(item);
    if (picked.length >= count) break;
  }
  if (picked.length < count) {
    for (const item of source) {
      if (picked.some((entry) => entry.id === item.id) || !item.image) continue;
      picked.push(item);
      if (picked.length >= count) break;
    }
  }
  return picked;
}

function SectionHeader({ title, href }: { title: string; href: string }) {
  return (
    <div className="flex items-center justify-between gap-3">
      <h2 className="text-[22px] font-bold text-ink">{title}</h2>
      <Link href={href} className="text-[13px] font-bold text-forest">
        See All
      </Link>
    </div>
  );
}

function ProductRow({ title, href, items }: { title: string; href: string; items: Product[] }) {
  if (items.length === 0) return null;
  return (
    <section className="px-4 pb-7 pt-3 md:px-12 lg:px-20">
      <SectionHeader title={title} href={href} />
      <div className="mt-4 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {items.map((item) => (
          <ProductCard key={item.id} product={item} />
        ))}
      </div>
    </section>
  );
}

function HeroShowcase({ items }: { items: Product[] }) {
  const [index, setIndex] = useState(0);
  const count = items.length;
  useEffect(() => {
    if (count < 2) return;
    const timer = window.setInterval(() => setIndex((current) => (current + 1) % count), 4500);
    return () => window.clearInterval(timer);
  }, [count]);
  const featured = count > 0 ? items[index % count] : null;
  return (
    <div className="flex w-full min-w-0 flex-col overflow-hidden rounded-2xl bg-mint md:w-[52%]">
      <div className="relative h-[220px] w-full md:h-[380px]">
        {featured?.image ? (
          <Link href={productPath(featured.id)} className="absolute inset-0 flex items-center justify-center p-5 md:p-8" aria-label={featured.name}>
            <Image
              src={featured.image}
              alt={featured.name}
              fill
              sizes="(min-width: 768px) 52vw, 100vw"
              referrerPolicy="no-referrer"
              unoptimized={!canOptimizeRemoteImage(featured.image)}
              className="object-contain object-center p-5 md:p-8"
              priority
            />
          </Link>
        ) : null}
      </div>
      {count > 1 ? (
        <div className="flex gap-2 overflow-x-auto px-3 pb-3">
          {items.slice(0, 8).map((item, thumbIndex) => (
            <button
              key={item.id}
              type="button"
              onClick={() => setIndex(thumbIndex)}
              className={`relative h-14 w-14 shrink-0 overflow-hidden rounded-lg bg-white ${
                index % count === thumbIndex ? "ring-2 ring-forest" : "opacity-80"
              }`}
              aria-label={item.name}
            >
              <Image
                src={item.image}
                alt=""
                fill
                sizes="56px"
                referrerPolicy="no-referrer"
                unoptimized
                className="object-contain object-center p-1"
              />
            </button>
          ))}
        </div>
      ) : null}
    </div>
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
        setSupplierNote("Supplier catalog is not connected yet. You are browsing this shop’s own products.");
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

      setPulling(true);
      try {
        let catalog = initialProducts;
        for (const category of HOME_CATEGORIES) {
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
      } finally {
        if (!cancelled) setPulling(false);
      }
    };
    void hydrate();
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

  const imported = products.filter((item) => item.image && item.inStock && item.source === "aliexpress");
  const stocked = imported.length > 0 ? imported : products.filter((item) => item.image && item.inStock);
  const used = new Set<number>();
  const trending = takeUnique(stocked, 4, used);
  const deals = [...stocked]
    .filter((item) => discountPercent(item.price, item.originalPrice))
    .sort((a, b) => (discountPercent(b.price, b.originalPrice) ?? 0) - (discountPercent(a.price, a.originalPrice) ?? 0));
  const best = takeUnique([...stocked].sort((a, b) => b.orders - a.orders), 4, used);
  const limited = takeUnique(deals.length ? deals : stocked, 4, used);
  const promoThumbs = [...trending, ...best, ...limited].filter((item) => item.image);
  const maxOff = Math.max(30, ...stocked.map((item) => discountPercent(item.price, item.originalPrice) ?? 0));
  const activeFilterCount = (priceBand !== "all" ? 1 : 0) + (inStockOnly ? 1 : 0) + (saleOnly ? 1 : 0);

  return (
    <div className="shop-market overflow-x-hidden bg-white">
      {supplierNote ? <p className="px-4 pt-3 text-sm text-ink-muted md:px-12 lg:px-20">{supplierNote}</p> : null}
      {pulling ? <p className="px-4 pt-3 text-sm text-ink-muted md:px-12 lg:px-20">Searching the supplier catalog…</p> : null}

      {browsing ? (
        <>
          <section className="flex flex-col items-center justify-between gap-8 px-4 py-10 md:flex-row md:px-12 lg:px-20">
            <div className="min-w-0 flex-1">
              <h1 className="text-[34px] font-bold leading-[1.1] text-ink md:text-[52px]">
                Discover Unique
                <br />
                and Stylish Deals
              </h1>
              <p className="mt-4 text-[28px] font-bold text-forest md:text-[36px]">Up to {maxOff}% Off</p>
              <Link
                href={stocked[0] ? productPath(stocked[0].id) : "#trending"}
                className="mt-4 inline-flex rounded-full bg-forest px-[18px] py-2 text-[13px] font-medium text-white hover:bg-forest-dark"
              >
                Shop Now
              </Link>
            </div>
            <HeroShowcase items={stocked} />
          </section>

          <section id="categories" className="px-4 pb-7 pt-2 md:px-12 lg:px-20">
            <SectionHeader title="Top Selling Product" href="/?catalog=1" />
            <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-5">
              {HOME_CATEGORIES.map((category) => {
                const department = shopDepartmentBySlug(category.slug);
                const cover = pickCategoryCover(stocked, category.slug);
                return (
                  <Link key={category.slug} href={department ? `/department/${department.slug}` : "/"} className="flex min-w-0 flex-col items-center gap-2">
                    <span className="relative block h-[140px] w-full overflow-hidden rounded-2xl bg-mint sm:h-[196px]">
                      {cover?.image ? (
                        <Image
                          src={cover.image}
                          alt={cover.name}
                          fill
                          sizes="20vw"
                          referrerPolicy="no-referrer"
                          unoptimized={!canOptimizeRemoteImage(cover.image)}
                          className="object-contain object-center p-3"
                        />
                      ) : null}
                    </span>
                    <span className="text-[13px] font-medium text-ink">{category.label}</span>
                  </Link>
                );
              })}
            </div>
          </section>

          <div id="trending">
            <ProductRow title="Trending Product" href="/?catalog=1" items={trending} />
          </div>

          {promoThumbs.length > 0 ? (
          <section className="px-4 pb-7 md:px-12 lg:px-20">
            <div className="grid gap-4 md:grid-cols-3">
              {[0, 1, 2].map((index) => {
                const left = promoThumbs[index * 2];
                const right = promoThumbs[index * 2 + 1];
                return (
                  <div key={index} className="flex items-center justify-between gap-4 rounded-2xl bg-mint px-6 py-7">
                    <div className="min-w-0">
                      <p className="text-xs text-ink-muted">Start launching now</p>
                      <p className="mt-1 text-[26px] font-bold leading-tight text-ink">Get 50% Off</p>
                      <Link
                        href="#products"
                        className="mt-3 inline-flex rounded-full bg-forest px-[18px] py-2 text-[13px] font-medium text-white hover:bg-forest-dark"
                      >
                        Shop Now
                      </Link>
                    </div>
                    <div className="flex shrink-0 gap-2">
                      {[left, right].map((item, photoIndex) =>
                        item?.image ? (
                          <span key={`${item.id}-${photoIndex}`} className="relative h-24 w-24 overflow-hidden rounded-lg bg-white">
                            <Image
                              src={item.image}
                              alt=""
                              fill
                              sizes="96px"
                              referrerPolicy="no-referrer"
                              unoptimized
                              className="object-contain object-center p-1.5"
                            />
                          </span>
                        ) : (
                          <span key={photoIndex} className="h-24 w-24 rounded-lg bg-white" />
                        )
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </section>
          ) : null}

          <ProductRow title="Best selling product" href="/?catalog=1" items={best} />
          <ProductRow title="Limited Time Deal" href="/?catalog=1" items={limited} />

          <section id="products" className="px-4 pb-10 pt-3 md:px-12 lg:px-20">
            <div className="text-center">
              <h2 className="text-[22px] font-bold text-ink">Our Happy Customers</h2>
            </div>
            <div className="mt-4 grid gap-4 md:grid-cols-3">
              {REVIEWS.map((review) => (
                <article
                  key={review.name}
                  className="flex flex-col items-center gap-2 rounded-2xl bg-white p-5 text-center shadow-[0_1px_4px_rgba(12,12,13,0.08)]"
                >
                  <span className="flex gap-1" aria-label="5 stars">
                    {Array.from({ length: 5 }).map((_, index) => (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img key={index} src="/brand/home/icon-star.svg" alt="" width={14} height={14} />
                    ))}
                  </span>
                  <p className="text-[13px] text-ink-muted">{review.quote}</p>
                  <Image src={review.photo} alt="" width={40} height={40} className="h-10 w-10 rounded-full object-cover" />
                  <p className="text-[13px] font-medium text-ink">{review.name}</p>
                </article>
              ))}
            </div>
          </section>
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
                  ["mid", "2,000 – 5,000"],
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
          <div className="grid grid-cols-2 gap-4 pb-8 lg:grid-cols-4">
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
