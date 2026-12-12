"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Heart, Search, ShoppingCart, SlidersHorizontal, Star, X } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useCart } from "@/contexts/CartContext";
import { canOptimizeRemoteImage } from "@/lib/image-hosts";
import { SUPPLIER_DEPARTMENTS, discountPercent, type Product } from "@/lib/dropship/catalog";
import {
  productPath,
  shopDepartmentBySlug,
  shopDepartmentPath,
  type ShopDepartment,
} from "@/lib/dropship/shop-search";
import { SITE_NAME } from "@/lib/site";

type SortKey = "featured" | "price-asc" | "price-desc" | "rating" | "discount";
type PriceBand = "all" | "under" | "mid" | "over";

const WISHLIST_KEY = "bvns-wishlist";
const SALE_WORD = SITE_NAME.split(" ")[0];

function soldLabel(orders: number): string {
  if (orders >= 1000) {
    const value = orders / 1000;
    return `${value >= 10 ? Math.round(value) : value.toFixed(1)}k sold`;
  }
  return `${orders.toLocaleString("en-KE")} sold`;
}

function needsOptions(item: Product): boolean {
  return item.sizes.length > 0 || item.colors.length > 0;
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

function DealLane({ title, items }: { title: string; items: Product[] }) {
  if (!items.length) return null;
  return (
    <div className="min-w-0 bg-white p-4 lg:px-5">
      <div className="mb-3 flex flex-wrap items-center justify-center gap-2">
        <h3 className="shop-lane-title m-0 text-left text-[#222]">{title}</h3>
      </div>
      <div
        role="region"
        aria-label={title}
        className="grid auto-cols-[calc((100%_-_0.5rem)/2)] grid-flow-col snap-x snap-mandatory gap-2 overflow-x-auto sm:grid-flow-row sm:grid-cols-3 sm:gap-3 sm:overflow-visible"
      >
        {items.map((item) => {
          const off = discountPercent(item.price, item.originalPrice);
          return (
            <Link key={`${title}-${item.id}`} href={productPath(item.id)} className="min-w-0 snap-start break-words">
              <span className="relative block aspect-square overflow-hidden bg-white [&_img]:object-contain">
                <ProductPhoto src={item.image} alt={item.name} sizes="(max-width: 639px) 46vw, (max-width: 1023px) 30vw, 15vw" />
              </span>
              <strong className="mt-2 block text-left text-base font-bold leading-tight text-[#191919]">{priceLabel(item.price)}</strong>
              {off && item.originalPrice != null ? <del className="block text-xs text-[#666]">{priceLabel(item.originalPrice)}</del> : null}
              <span className="mt-1 line-clamp-2 text-left text-xs leading-4 text-[#444]">{item.name}</span>
            </Link>
          );
        })}
      </div>
    </div>
  );
}

export default function ShopClient({
  initialProducts,
  departments = [],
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
  const { addToCart, cart, getTotalItems } = useCart();
  const [showToast, setShowToast] = useState(false);
  const [addedItem, setAddedItem] = useState("");
  const [filtersOpen, setFiltersOpen] = useState(false);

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
  const bundleRow = [...featured].sort((a, b) => a.price - b.price).slice(0, 3);
  const superRow = (deals.length ? deals : featured).slice(0, 8);
  const bundleIds = new Set(bundleRow.map((item) => item.id));
  const superDealsRow = featured
    .filter((item) => !bundleIds.has(item.id))
    .sort((a, b) => (discountPercent(b.price, b.originalPrice) ?? 0) - (discountPercent(a.price, a.originalPrice) ?? 0))
    .slice(0, 3);
  const heroTickets = superRow.slice(0, 3);
  const heroTiles = [superRow[0], featured.find((item) => item.id !== superRow[0]?.id) ?? featured[1]].filter(Boolean) as Product[];
  const maxOff = superDealsRow.reduce((max, item) => Math.max(max, discountPercent(item.price, item.originalPrice) ?? 0), 0);

  const categories = useMemo(() => {
    const names = new Set<string>(SUPPLIER_DEPARTMENTS.map((item) => item.id));
    for (const item of products) {
      if (item.category?.trim()) names.add(item.category.trim());
    }
    const supplierIds: string[] = SUPPLIER_DEPARTMENTS.map((item) => item.id);
    const extras = Array.from(names)
      .filter((name) => !supplierIds.includes(name))
      .sort((a, b) => a.localeCompare(b));
    return ["All", ...supplierIds, ...extras];
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const focusing = q.length >= 2 && focusIds.length > 0;
    const list = products.filter((item) => {
      if (focusing && !focusIds.includes(item.id)) return false;
      const matchesCategory = focusing || selectedCategory === "All" || item.category === selectedCategory;
      const matchesSearch =
        focusing ||
        !q ||
        item.name.toLowerCase().includes(q) ||
        item.description.toLowerCase().includes(q) ||
        item.category.toLowerCase().includes(q);
      const matchesStock = !inStockOnly || item.inStock;
      const matchesSale = !saleOnly || discountPercent(item.price, item.originalPrice) != null;
      const matchesSaved = !savedOnly || saved.includes(item.id);
      const matchesPrice =
        priceBand === "all" ||
        (priceBand === "under" && item.price < 2000) ||
        (priceBand === "mid" && item.price >= 2000 && item.price <= 5000) ||
        (priceBand === "over" && item.price > 5000);
      return matchesCategory && matchesSearch && matchesStock && matchesSale && matchesSaved && matchesPrice;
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
    return sorted;
  }, [products, selectedCategory, searchQuery, focusIds, inStockOnly, saleOnly, savedOnly, saved, priceBand, sort]);

  const toggleSaved = (id: number) => {
    setSaved((prev) => (prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]));
  };

  const addItem = (item: Product) => {
    if (!item.inStock || needsOptions(item)) return;
    addToCart({
      key: `${item.id}::::`,
      id: item.id,
      name: item.name,
      price: item.price,
      image: item.image,
      category: item.category,
      size: null,
      color: null,
    });
    setAddedItem(item.name);
    setShowToast(true);
    window.setTimeout(() => setShowToast(false), 2800);
  };

  const activeFilterCount = (priceBand !== "all" ? 1 : 0) + (inStockOnly ? 1 : 0) + (saleOnly ? 1 : 0) + (savedOnly ? 1 : 0);

  const selectCategory = (category: string) => {
    const department = SUPPLIER_DEPARTMENTS.find((item) => item.id === category);
    setSearchQuery("");
    setFocusIds([]);
    setSavedOnly(false);
    if (department && supplierConfigured === false) {
      setSupplierNote("Supplier catalog is not connected yet. You are browsing this shop’s own products.");
      if (products.some((item) => item.category === category)) setSelectedCategory(category);
      return;
    }
    setSelectedCategory(category);
    if (department) void pullSupplier(department.query, department.id);
  };

  const cartCount = getTotalItems();

  return (
    <div className="shop-market min-h-screen overflow-x-hidden bg-[#F5F5F5] bg-[linear-gradient(90deg,#FAF8F4_50%,#F5F5F5_50%)] pb-[max(1.5rem,env(safe-area-inset-bottom))] text-[#222]">
      <header className="bg-white">
        <div className="mx-auto flex w-full max-w-[1400px] items-center gap-3 px-3 py-3 sm:gap-5 sm:px-5">
          <h1 className="shop-wordmark m-0 shrink-0 text-left text-[#191919]">
            <Link href="/">{SITE_NAME}</Link>
          </h1>
          <form
            className="min-w-0 flex-1"
            onSubmit={(event) => {
              event.preventDefault();
              setSelectedCategory("All");
              void pullSupplier(searchQuery);
            }}
          >
            <label className="flex h-10 items-center overflow-hidden rounded-full border-2 border-[#222] bg-white sm:h-11">
              <Search className="ml-3 h-4 w-4 shrink-0 text-[#999]" />
              <input
                type="search"
                aria-label="Search products"
                value={searchQuery}
                onChange={(event) => {
                  setSearchQuery(event.target.value);
                  setFocusIds([]);
                }}
                placeholder="Search products"
                className="min-w-0 flex-1 bg-transparent px-2 text-[14px] font-normal text-[#222] outline-none"
              />
              <button
                type="submit"
                disabled={pulling}
                className="h-full shrink-0 bg-[#FF4747] px-4 text-[14px] font-normal text-white hover:bg-[#E53E3E] disabled:opacity-60 sm:px-7"
              >
                {pulling ? "…" : "Search"}
              </button>
            </label>
          </form>
          <Link href="/cart" className="relative inline-flex shrink-0 items-center gap-1.5 text-[14px] font-normal text-[#222]">
            <ShoppingCart size={22} />
            <span className="hidden sm:inline">Cart</span>
            {cartCount > 0 ? (
              <span className="absolute -right-2 -top-2 min-w-5 rounded-full bg-[#FF4747] px-1.5 text-center text-[11px] font-bold leading-5 text-white">
                {cartCount}
              </span>
            ) : null}
          </Link>
        </div>
        {supplierNote ? <p className="mx-auto w-full max-w-[1400px] px-3 pb-3 text-sm text-[#666] sm:px-5">{supplierNote}</p> : null}
      </header>

      <div className="mx-auto w-full max-w-[1400px] px-3 py-3 sm:px-5">
        <nav aria-label="Shop categories" className="mb-3 flex gap-1 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
          {departments
            .filter((d) => !categories.some((c) => c.toLowerCase() === d.id.toLowerCase()))
            .map((d) => (
              <Link key={d.slug} href={shopDepartmentPath(d)} className="flex w-[76px] shrink-0 items-center justify-center text-center text-xs">
                {d.id}
              </Link>
            ))}
          {categories.map((category) => {
            const active = selectedCategory === category;
            const sample = category === "All" ? featured[0] : products.find((item) => item.category === category && item.image);
            return (
              <button
                key={category}
                type="button"
                onClick={() => selectCategory(category)}
                className={`flex w-[76px] shrink-0 flex-col items-center gap-1.5 px-1 py-1 ${active ? "is-active text-[#FF4747]" : "text-[#222]"}`}
              >
                <span className={`relative h-14 w-14 overflow-hidden rounded-full bg-white ${active ? "ring-2 ring-[#FF4747]" : ""}`}>
                  {sample?.image ? <ProductPhoto src={sample.image} alt="" sizes="56px" /> : null}
                </span>
                <span className="shop-cat line-clamp-2 text-center">{category === "Phone" ? "Phones" : category}</span>
              </button>
            );
          })}
        </nav>

        {browsing ? (
          <section className="relative mb-3 min-h-[240px] overflow-hidden bg-[#2A0858]" aria-label="Shop sale">
            <div className="pointer-events-none absolute -left-6 top-0 h-full w-[46%] bg-[radial-gradient(circle_at_30%_40%,#ff4fd8_0%,#7a15d6_38%,transparent_70%)]" />
            <div className="pointer-events-none absolute left-[8%] top-6 hidden select-none sm:block">
              <p className="m-0 text-left text-[28px] font-bold leading-none text-white">{SALE_WORD}</p>
              <p className="m-0 text-left text-[28px] font-bold leading-none text-[#FF4FD8]">SALE</p>
            </div>
            <div className="relative grid min-h-[240px] grid-cols-[minmax(0,1fr)] lg:grid-cols-[minmax(0,1.15fr)_minmax(300px,0.85fr)]">
              <div className="flex min-w-0 flex-col justify-end px-3 py-4 sm:px-5 sm:pb-5">
                <p className="m-0 text-left text-[16px] font-bold leading-6 text-white">Sale on now</p>
                <div className="mt-3 flex flex-wrap gap-2 lg:flex-nowrap lg:overflow-x-auto">
                  {heroTickets.length
                    ? heroTickets.map((item) => {
                        const savedAmount =
                          item.originalPrice != null && item.originalPrice > item.price ? item.originalPrice - item.price : null;
                        return (
                          <Link
                            key={item.id}
                            href={productPath(item.id)}
                            className="min-w-0 flex-[1_1_110px] rounded-md border border-[#ffd0dc] bg-white px-2 py-2 text-left lg:w-[132px] lg:flex-none"
                          >
                            <strong className="block text-[14px] font-bold leading-5 text-[#FF2751]">
                              {savedAmount != null ? `${priceLabel(savedAmount)} OFF` : priceLabel(item.price)}
                            </strong>
                            <span className="mt-0.5 block text-[11px] leading-4 text-[#FF7D97]">from {priceLabel(item.price)}</span>
                            <span className="mt-2 block truncate text-[12px] font-bold text-[#FF2751]">{item.category || SITE_NAME}</span>
                          </Link>
                        );
                      })
                    : ["fashion", "phone", "electronics"].map((slug) => {
                        const department = shopDepartmentBySlug(slug);
                        if (!department) return null;
                        return (
                          <Link
                            key={department.slug}
                            href={shopDepartmentPath(department)}
                            className="min-w-0 flex-[1_1_110px] rounded-md border border-[#ffd0dc] bg-white px-2 py-2 text-left lg:w-[132px] lg:flex-none"
                          >
                            <strong className="block text-[14px] font-bold leading-5 text-[#FF2751]">
                              {department.title.replace(" in Kenya", "")}
                            </strong>
                            <span className="mt-0.5 block text-[11px] leading-4 text-[#FF7D97]">Shop this department</span>
                            <span className="mt-2 block truncate text-[12px] font-bold text-[#FF2751]">Kenya shillings</span>
                          </Link>
                        );
                      })}
                </div>
              </div>
              <div className="grid min-h-[180px] grid-cols-2">
                {(heroTiles.length ? heroTiles : [null, null]).slice(0, 2).map((item, index) => {
                  const fallback = shopDepartmentBySlug(index === 0 ? "electronics" : "fashion");
                  const href = item ? productPath(item.id) : fallback ? shopDepartmentPath(fallback) : "/";
                  const label = index === 0 ? "Top deals" : item?.category || fallback?.title.replace(" in Kenya", "") || "Fashion";
                  return (
                    <Link
                      key={href + index}
                      href={href}
                      className={`relative min-h-[180px] min-w-0 overflow-hidden max-sm:[&_img]:object-contain ${index === 0 ? "bg-[#12324A]" : "bg-[#4A3014]"}`}
                    >
                      {item?.image ? <ProductPhoto src={item.image} alt={item.name} sizes="280px" /> : null}
                      <span className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent" />
                      <span className={`absolute left-3 top-3 text-[16px] font-bold ${index === 0 ? "text-[#9AD7FF]" : "text-[#FFD7A8]"}`}>
                        {label}
                      </span>
                      <span className="absolute bottom-3 left-3 rounded bg-black/55 px-2 py-1 text-[15px] font-semibold text-white">
                        {item ? priceLabel(item.price) : "Shop"}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </section>
        ) : null}

        {browsing && (bundleRow.length > 0 || superRow.length > 0) ? (
          <section
            aria-labelledby="deals-title"
            className="mb-4 bg-[linear-gradient(100deg,#121319,#2A0858)] p-4 sm:p-7 lg:p-9"
          >
            <div className="mb-6 flex flex-wrap items-start justify-between gap-4 text-white">
              <div>
                <h2 id="deals-title" className="m-0 text-left text-2xl font-bold text-white">
                  Today&apos;s deals
                </h2>
                <a href="#shop-products" className="mt-3 inline-block bg-white px-4 py-2 text-sm font-semibold text-[#191919]">
                  Shop now
                </a>
              </div>
              <div className="flex flex-wrap gap-5 text-sm">
                <p className="border-l-2 border-white/60 pl-3">
                  <strong className="block text-lg">{bundleRow.length + superDealsRow.length}</strong>Featured products
                </p>
                {maxOff > 0 && (
                  <p className="border-l-2 border-white/60 pl-3">
                    <strong className="block text-lg">{maxOff}%</strong>Highest discount
                  </p>
                )}
              </div>
            </div>
            <div className="grid gap-4 lg:grid-cols-2">
              <DealLane title="Bundle deals" items={bundleRow} />
              <DealLane title="SuperDeals" items={superDealsRow} />
            </div>
          </section>
        ) : null}

        <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
          <h2 id="shop-products" className="shop-section-title m-0 scroll-mt-28 text-center text-[#191919]">
            {browsing ? "More to love" : selectedCategory === "All" ? "Shop results" : selectedCategory === "Phone" ? "Phones" : selectedCategory}
          </h2>
        </div>
        <div className="mb-3 bg-white px-3 py-2">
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
                  priceBand === id ? "bg-[#DDF6E8] text-[#157A48]" : "text-[#6B6B7A] hover:bg-[#F6F7FB]"
                }`}
              >
                {label}
              </button>
            ))}
            <button
              type="button"
              onClick={() => setInStockOnly((value) => !value)}
              className={`min-h-10 rounded-full px-3 py-2 text-xs font-semibold ${inStockOnly ? "bg-[#DDF6E8] text-[#157A48]" : "text-[#6B6B7A]"}`}
            >
              In stock
            </button>
            <button
              type="button"
              onClick={() => setSaleOnly((value) => !value)}
              className={`min-h-10 rounded-full px-3 py-2 text-xs font-semibold ${saleOnly ? "bg-[#DDF6E8] text-[#157A48]" : "text-[#6B6B7A]"}`}
            >
              On sale
            </button>
            <button
              type="button"
              onClick={() => setSavedOnly((value) => !value)}
              className={`min-h-10 rounded-full px-3 py-2 text-xs font-semibold ${savedOnly ? "bg-[#DDF6E8] text-[#157A48]" : "text-[#6B6B7A]"}`}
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

        <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6">
          {filteredProducts.map((item) => {
            const off = discountPercent(item.price, item.originalPrice);
            const lineKey = `${item.id}::::`;
            const inCart = cart.some((cartItem) => cartItem.key === lineKey);
            const choose = needsOptions(item);
            return (
              <article key={item.id} className="group flex flex-col bg-white p-2">
                <div className="relative aspect-square overflow-hidden bg-[#F7F7F7]">
                  <Link href={productPath(item.id)} className="absolute inset-0" aria-label={item.name}>
                    {item.image ? <ProductPhoto src={item.image} alt={item.name} sizes="(min-width: 1024px) 16vw, 50vw" /> : null}
                  </Link>
                  {off ? <span className="absolute left-1.5 top-1.5 bg-[#FF4747] px-1 text-[11px] font-bold leading-4 text-white">-{off}%</span> : null}
                  {!item.inStock ? (
                    <div className="absolute inset-0 flex items-center justify-center bg-white/70">
                      <span className="bg-[#222] px-2 py-0.5 text-[11px] font-bold text-white">Out of stock</span>
                    </div>
                  ) : null}
                  <button
                    type="button"
                    onClick={() => toggleSaved(item.id)}
                    className="absolute right-1.5 top-1.5 rounded-full bg-white/90 p-1.5"
                    aria-label={saved.includes(item.id) ? "Remove from saved" : "Save product"}
                  >
                    <Heart className={`h-3.5 w-3.5 ${saved.includes(item.id) ? "fill-[#FF4747] text-[#FF4747]" : "text-[#222]"}`} />
                  </button>
                  {!choose && item.inStock ? (
                    <button
                      type="button"
                      onClick={() => addItem(item)}
                      className="absolute bottom-1.5 right-1.5 hidden rounded-full bg-white p-1.5 shadow-sm group-hover:inline-flex"
                      aria-label={inCart ? "Added to cart" : "Add to cart"}
                    >
                      {inCart ? <Check className="h-3.5 w-3.5 text-[#2CBD71]" /> : <ShoppingCart className="h-3.5 w-3.5 text-[#222]" />}
                    </button>
                  ) : null}
                </div>
                <div className="flex flex-1 flex-col pt-2">
                  <h2 className="shop-card-title line-clamp-2 min-h-8 text-left">
                    <Link href={productPath(item.id)}>{item.name}</Link>
                  </h2>
                  <div className="mt-1 flex flex-wrap items-baseline gap-x-1.5">
                    <strong className="shop-price">{priceLabel(item.price)}</strong>
                    {item.originalPrice != null && item.originalPrice > item.price ? (
                      <span className="shop-was">{priceLabel(item.originalPrice)}</span>
                    ) : null}
                  </div>
                  {item.rating > 0 || item.orders > 0 ? (
                    <div className="shop-sold mt-0.5 flex items-center gap-1">
                      {item.rating > 0 ? (
                        <>
                          <Star className="h-3 w-3 fill-[#FFB400] text-[#FFB400]" />
                          <span>{item.rating.toFixed(1)}</span>
                        </>
                      ) : null}
                      {item.orders > 0 ? <span>{soldLabel(item.orders)}</span> : null}
                    </div>
                  ) : null}
                </div>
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

      <AnimatePresence>
        {showToast ? (
          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 16 }}
            className="fixed bottom-[max(1rem,env(safe-area-inset-bottom))] left-1/2 z-50 w-[min(92vw,380px)] -translate-x-1/2"
          >
            <div className="flex items-center gap-3 rounded-2xl border border-[#E4E7EF] bg-white p-3 shadow-xl">
              <div className="flex h-10 w-10 items-center justify-center rounded-full bg-[#2CBD71]">
                <Check className="h-5 w-5 text-white" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-bold text-[#151321]">Added to cart</p>
                <p className="truncate text-xs text-[#6B6B7A]">{addedItem}</p>
              </div>
              <Link href="/cart" className="text-xs font-bold text-[#FF4747]">
                View
              </Link>
              <button type="button" onClick={() => setShowToast(false)} aria-label="Dismiss">
                <X className="h-4 w-4 text-[#6B6B7A]" />
              </button>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
