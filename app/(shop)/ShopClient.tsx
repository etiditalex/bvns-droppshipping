"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Heart, SlidersHorizontal } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { canOptimizeRemoteImage } from "@/lib/image-hosts";
import { discountPercent, type Product } from "@/lib/dropship/catalog";
import { productPath, shopDepartmentByCategory, type ShopDepartment } from "@/lib/dropship/shop-search";

type SortKey = "featured" | "price-asc" | "price-desc" | "rating" | "discount";
type PriceBand = "all" | "under" | "mid" | "over";

const WISHLIST_KEY = "bvns-wishlist";

function useDayCountdown(): string {
  const [label, setLabel] = useState("00:00:00");
  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const end = new Date(now);
      end.setHours(24, 0, 0, 0);
      const ms = Math.max(0, end.getTime() - now.getTime());
      const parts = [Math.floor(ms / 3600000), Math.floor((ms % 3600000) / 60000), Math.floor((ms % 60000) / 1000)];
      setLabel(parts.map((part) => String(part).padStart(2, "0")).join(":"));
    };
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);
  return label;
}

function soldLabel(orders: number): string {
  if (orders >= 1000) {
    const value = orders / 1000;
    return `${value >= 10 ? Math.round(value) : value.toFixed(1)}k sold`;
  }
  return `${orders.toLocaleString("en-KE")} sold`;
}

function priceLabel(amount: number): string {
  return `KSh ${Math.round(amount).toLocaleString("en-KE")}`;
}

function ProductPhoto({ src, alt, sizes }: { src: string; alt: string; sizes: string }) {
  if (!src) return null;
  return (
    <Image
      src={src}
      alt={alt}
      fill
      sizes={sizes}
      referrerPolicy="no-referrer"
      unoptimized={!canOptimizeRemoteImage(src)}
      className="object-cover"
    />
  );
}

export default function ShopClient({
  initialProducts,
}: {
  departments?: ShopDepartment[];
  initialProducts: Product[];
}) {
  const [products, setProducts] = useState<Product[]>(initialProducts);
  const [selectedCategory, setSelectedCategory] = useState("All");
  const [searchQuery, setSearchQuery] = useState("");
  const [sort, setSort] = useState<SortKey>("featured");
  const [priceBand, setPriceBand] = useState<PriceBand>("all");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [saleOnly, setSaleOnly] = useState(false);
  const [savedOnly, setSavedOnly] = useState(false);
  const [saved, setSaved] = useState<number[]>([]);
  const [supplierConfigured, setSupplierConfigured] = useState<boolean | null>(null);
  const [pulling, setPulling] = useState(false);
  const [supplierNote, setSupplierNote] = useState<string | null>(null);
  const [focusIds, setFocusIds] = useState<number[]>([]);
  const pullRequest = useRef(0);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const urlQuery = useSearchParams().get("q") ?? "";
  const countdown = useDayCountdown();
  const [trackedQuery, setTrackedQuery] = useState(urlQuery);
  if (urlQuery !== trackedQuery) {
    setTrackedQuery(urlQuery);
    setSearchQuery(urlQuery);
  }

  useEffect(() => {
    try {
      const raw = localStorage.getItem(WISHLIST_KEY);
      const parsed = raw ? (JSON.parse(raw) as unknown) : [];
      // localStorage is only readable after hydration, so the wishlist has to load in an effect.
      // eslint-disable-next-line react-hooks/set-state-in-effect
      if (Array.isArray(parsed)) setSaved(parsed.map((id) => Number(id)).filter((id) => Number.isFinite(id)));
    } catch {
      /* wishlist is optional */
    }
  }, []);

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_KEY, JSON.stringify(saved));
    } catch {
      /* wishlist is optional */
    }
  }, [saved]);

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
      setSupplierConfigured(Boolean(body.configured));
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
        setSavedOnly(false);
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
      if (requestId === pullRequest.current) setSupplierNote("Supplier search is unavailable right now.");
    } finally {
      if (requestId === pullRequest.current) setPulling(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;
    const status = async () => {
      let configured = false;
      try {
        const response = await fetch("/api/dropship/search", { cache: "no-store" });
        const body = (await response.json()) as { configured?: boolean };
        configured = Boolean(body.configured);
      } catch {
        configured = false;
      }
      if (cancelled) return;
      setSupplierConfigured(configured);
      if (configured && !initialProducts.some((item) => item.source === "aliexpress")) {
        void pullSupplier("fashion clothes", "Fashion");
      }
    };
    void status();
    return () => {
      cancelled = true;
    };
  }, [initialProducts, pullSupplier]);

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
    selectedCategory === "All" && !searchQuery.trim() && !savedOnly && !saleOnly && !inStockOnly && priceBand === "all" && sort === "featured";
  const featured = products.filter((item) => item.image && item.inStock);
  const deals = [...featured]
    .filter((item) => discountPercent(item.price, item.originalPrice))
    .sort((a, b) => (discountPercent(b.price, b.originalPrice) ?? 0) - (discountPercent(a.price, a.originalPrice) ?? 0));
  const superRow = (deals.length ? deals : featured).slice(0, 4);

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
      const matchesSaved = !savedOnly || saved.includes(item.id);
      const matchesPrice =
        priceBand === "all" ||
        (priceBand === "under" && item.price < 2000) ||
        (priceBand === "mid" && item.price >= 2000 && item.price <= 5000) ||
        (priceBand === "over" && item.price > 5000);
      return matchesCategory && matchesQuery && matchesStock && matchesSale && matchesSaved && matchesPrice;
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
  }, [products, selectedCategory, searchQuery, focusIds, inStockOnly, saleOnly, savedOnly, saved, priceBand, sort]);

  const toggleSaved = (id: number) => {
    setSaved((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const activeFilterCount = (priceBand !== "all" ? 1 : 0) + (inStockOnly ? 1 : 0) + (saleOnly ? 1 : 0) + (savedOnly ? 1 : 0);

  return (
    <div className="shop-market overflow-x-hidden">
      {browsing ? (
        <section className="bg-[#E10600] text-white" aria-label="BVNS">
          <div className="mx-auto flex max-w-[1440px] flex-col gap-2 px-4 py-6 md:gap-3 md:px-8 md:py-9">
            <p className="hidden text-[13px] font-semibold md:block">Kenya · Prices in KES</p>
            <h1 className="text-[34px] font-bold leading-none md:text-[40px]">Shop without borders.</h1>
            <p className="text-base">
              <span className="md:hidden">Pay by card or mobile money.</span>
              <span className="hidden md:inline">Fashion, phones, electronics and more. Pay by card or mobile money.</span>
            </p>
          </div>
        </section>
      ) : null}

      <div className="mx-auto w-full max-w-[1440px] px-3 pt-3 md:px-12 md:pt-5">
        {supplierNote ? <p className="mb-3 text-sm text-[#6B7280]">{supplierNote}</p> : null}
        {pulling ? <p className="mb-3 text-sm text-[#6B7280]">Searching the supplier catalog…</p> : null}
        {browsing && superRow.length > 0 ? (
          <section aria-labelledby="deals-title" className="mb-3 hidden md:block">
            <div className="mb-3 flex items-center gap-2">
              <h2 id="deals-title" className="text-[22px] font-bold text-[#191919]">
                Today&apos;s deals
              </h2>
              <span className="rounded bg-[#191919] px-2 py-0.5 font-mono text-sm font-bold leading-6 text-white">{countdown}</span>
              <span className="text-sm text-[#6B7280]">Ends tonight</span>
            </div>
            <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {superRow.map((item) => {
                const off = discountPercent(item.price, item.originalPrice);
                return (
                  <Link key={item.id} href={productPath(item.id)} className="w-[200px] shrink-0 rounded-xl bg-white p-2">
                    <span className="relative block aspect-square overflow-hidden rounded-lg bg-[#F3F4F6]">
                      <ProductPhoto src={item.image} alt={item.name} sizes="200px" />
                    </span>
                    {off ? <span className="mt-1.5 inline-block rounded bg-[#E10600] px-1.5 text-[11px] font-bold leading-[17px] text-white">-{off}%</span> : null}
                    <span className="mt-1 line-clamp-1 block text-[13px] leading-5 text-[#191919]">{item.name}</span>
                    <strong className="mt-0.5 block text-base font-bold leading-5 text-[#E10600]">{priceLabel(item.price)}</strong>
                    {item.rating > 0 || item.orders > 0 ? (
                      <span className="mt-0.5 block text-xs leading-4 text-[#9CA3AF]">
                        {item.rating > 0 ? item.rating.toFixed(1) : ""}
                        {item.rating > 0 && item.orders > 0 ? " · " : ""}
                        {item.orders > 0 ? soldLabel(item.orders) : ""}
                      </span>
                    ) : null}
                  </Link>
                );
              })}
            </div>
          </section>
        ) : null}

        <h2 id="shop-products" className={`mb-3 scroll-mt-28 text-[22px] font-bold text-[#191919] ${browsing ? "hidden md:block" : ""}`}>
          {browsing ? "More to love" : selectedCategory === "All" ? "Shop results" : selectedCategory === "Phone" ? "Phones" : selectedCategory}
        </h2>
        <div className={`mb-3 rounded-2xl bg-white px-3 py-2 shadow-sm ${browsing ? "hidden" : ""}`}>
          <div className="flex items-center gap-2 sm:hidden">
            <button
              type="button"
              onClick={() => setFiltersOpen((open) => !open)}
              aria-expanded={filtersOpen}
              className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-[#F6F7FB] px-3 text-xs font-semibold text-[#151321]"
            >
              <SlidersHorizontal className="h-4 w-4 text-[#6B6B7A]" />
              Filters{activeFilterCount > 0 ? ` (${activeFilterCount})` : ""}
            </button>
            <p className="ml-auto text-xs font-semibold text-[#6B6B7A]">{filteredProducts.length}</p>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
              aria-label="Sort products"
              className="min-h-11 max-w-[46%] rounded-full border border-[#E4E7EF] bg-white px-3 text-xs font-semibold text-[#151321]"
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="rating">Top rated</option>
              <option value="discount">Biggest discount</option>
            </select>
          </div>
          <div className={`${filtersOpen ? "mt-3 flex" : "hidden"} flex-wrap items-center gap-2 text-sm sm:mt-0 sm:flex`}>
            <SlidersHorizontal className="hidden h-4 w-4 text-[#6B6B7A] sm:block" />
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
                  priceBand === id ? "bg-forest/10 text-forest" : "text-[#6B6B7A] hover:bg-[#F6F7FB]"
                }`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setInStockOnly((value) => !value)}
              className={`min-h-10 rounded-full px-3 py-2 text-xs font-semibold ${inStockOnly ? "bg-forest/10 text-forest" : "text-[#6B6B7A]"}`}
            >
              In stock
            </button>
            <button
              type="button"
              onClick={() => setSaleOnly((value) => !value)}
              className={`min-h-10 rounded-full px-3 py-2 text-xs font-semibold ${saleOnly ? "bg-forest/10 text-forest" : "text-[#6B6B7A]"}`}
            >
              On sale
            </button>
            <button
              type="button"
              onClick={() => setSavedOnly((value) => !value)}
              className={`min-h-10 rounded-full px-3 py-2 text-xs font-semibold ${savedOnly ? "bg-forest/10 text-forest" : "text-[#6B6B7A]"}`}
            >
              Saved
            </button>
          </div>
          <div className="mt-3 hidden items-center justify-end gap-3 sm:flex">
            <p className="text-xs font-semibold text-[#6B6B7A]">
              {`${filteredProducts.length} product${filteredProducts.length === 1 ? "" : "s"}`}
            </p>
            <select
              value={sort}
              onChange={(event) => setSort(event.target.value as SortKey)}
              aria-label="Sort products"
              className="rounded-full border border-[#E4E7EF] bg-white px-3 py-2 text-xs font-semibold text-[#151321]"
            >
              <option value="featured">Featured</option>
              <option value="price-asc">Price: low to high</option>
              <option value="price-desc">Price: high to low</option>
              <option value="rating">Top rated</option>
              <option value="discount">Biggest discount</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2 pb-6 md:gap-3 lg:grid-cols-4">
          {filteredProducts.map((item) => {
            const off = discountPercent(item.price, item.originalPrice);
            return (
              <article key={item.id} className="group flex flex-col rounded-xl bg-white p-2">
                <div className="relative aspect-square overflow-hidden rounded-lg bg-[#F3F4F6]">
                  <Link href={productPath(item.id)} className="absolute inset-0" aria-label={item.name}>
                    {item.image ? <ProductPhoto src={item.image} alt={item.name} sizes="(min-width: 768px) 22vw, 50vw" /> : null}
                  </Link>
                  {!item.inStock ? (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/70">
                      <span className="bg-[#191919] px-2 py-0.5 text-[11px] font-bold text-white">Out of stock</span>
                    </div>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => toggleSaved(item.id)}
                    className="absolute right-1.5 top-1.5 hidden rounded-full bg-white/90 p-1.5 opacity-0 group-hover:opacity-100 md:block"
                    aria-label={saved.includes(item.id) ? "Remove from saved" : "Save product"}
                  >
                    <Heart className={`h-3.5 w-3.5 ${saved.includes(item.id) ? "fill-[#E10600] text-[#E10600]" : "text-[#191919]"}`} />
                  </button>
                </div>
                {off ? <span className="mt-1.5 inline-flex w-fit rounded bg-[#E10600] px-1.5 text-[11px] font-bold leading-[17px] text-white">-{off}%</span> : null}
                <h2 className="mt-1 line-clamp-1 text-[13px] font-normal leading-5 text-[#191919]">
                  <Link href={productPath(item.id)}>{item.name}</Link>
                </h2>
                <strong className="mt-0.5 text-base font-bold leading-5 text-[#E10600]">{priceLabel(item.price)}</strong>
                {item.rating > 0 || item.orders > 0 ? (
                  <p className="mt-0.5 text-xs text-[#9CA3AF]">
                    {item.rating > 0 ? item.rating.toFixed(1) : ""}
                    {item.rating > 0 && item.orders > 0 ? " · " : ""}
                    {item.orders > 0 ? soldLabel(item.orders) : ""}
                  </p>
                ) : null}
              </article>
            );
          })}
        </div>

        {filteredProducts.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-[#E4E7EF] bg-white px-6 py-16 text-center">
            <p className="text-lg font-bold text-[#151321]">No products match.</p>
            <p className="mt-2 text-sm text-[#6B6B7A]">
              {products.length === 0
                ? "The shop is empty. Search a product name to pull it from the supplier catalog."
                : "Try another department, clear the price filter, or search a different word."}
            </p>
          </div>
        ) : null}
      </div>
    </div>
  );
}
