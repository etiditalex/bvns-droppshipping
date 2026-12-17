"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  ShieldCheck,
  ShoppingCart,
  Check,
  CreditCard,
  Truck,
  ChevronRight,
  LockKeyhole,
  SlidersHorizontal,
} from "lucide-react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { catalogMatcher } from "@/lib/dropship/search-match";
import { useCart } from "@/contexts/CartContext";
import { productPath } from "@/lib/dropship/shop-search";
import ProductCard from "@/components/shop/ProductCard";
import { discountPercent, type Product } from "@/lib/dropship/catalog";
import {
  departmentForProduct,
  shopDepartmentPath,
  type ShopDepartment,
} from "@/lib/dropship/shop-search";

type SortKey = "featured" | "price-asc" | "price-desc" | "rating" | "discount";
type PriceBand = "all" | "under" | "mid" | "over";

function CartAction({ item }: { item: Product }) {
  const { cart, addToCart } = useCart();
  const { id, name, price, image, category } = item;
  const key = id + "::::";
  if (item.colors?.length || item.sizes?.length)
    return (
      <Link
        className="quick-cart"
        href={productPath(id)}
        aria-label={"Choose options for " + name}
      >
        <ShoppingCart size={17} />
      </Link>
    );
  if (cart.some((line) => line.key === key))
    return (
      <Link
        className="quick-cart"
        href="/cart"
        aria-label={"View " + name + " in cart"}
      >
        <Check size={17} />
      </Link>
    );
  return (
    <button
      className="quick-cart"
      aria-label={"Add " + name + " to cart"}
      onClick={() =>
        addToCart({
          id,
          key,
          name,
          price,
          image,
          category,
          size: null,
          color: null,
        })
      }
    >
      <ShoppingCart size={17} />
    </button>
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
  const [sort, setSort] = useState<SortKey>("featured");
  const [priceBand, setPriceBand] = useState<PriceBand>("all");
  const [inStockOnly, setInStockOnly] = useState(false);
  const [saleOnly, setSaleOnly] = useState(false);
  const view = useSearchParams().get("view") ?? "";
  const collection =
    (
      {
        best: "Best sellers",
        rated: "Top rated",
        deals: "Top deals",
        budget: "Under KSh 1,000",
      } as Record<string, string>
    )[view] || "All items";
  const [limit, expand] = useState(24);
  const [pulling, setPulling] = useState(false);
  const [supplierNote, setSupplierNote] = useState<string | null>(null);
  const [focus, setFocus] = useState<{ query: string; ids: number[] }>({
    query: "",
    ids: [],
  });
  const [filtersOpen, setFiltersOpen] = useState(false);
  const urlQuery = useSearchParams().get("q") ?? "";
  const catalogView = useSearchParams().get("catalog") === "1";
  const searchQuery = urlQuery;
  const focusIds = useMemo(
    () => (focus.query === searchQuery.trim() ? focus.ids : []),
    [focus, searchQuery],
  );

  const pullSupplier = useCallback(
    async (query: string, signal: AbortSignal) => {
      const q = query.trim();
      if (q.length < 2) return;
      setPulling(true);
      setSupplierNote(null);
      try {
        const params = new URLSearchParams({ q });
        const response = await fetch(
          `/api/dropship/search?${params.toString()}`,
          { cache: "no-store", signal },
        );
        const body = (await response.json()) as {
          configured?: boolean;
          products?: Product[];
          warning?: string | null;
        };
        if (signal.aborted) return;
        const incoming = Array.isArray(body.products) ? body.products : [];
        if (incoming.length > 0) {
          setProducts((prev) => {
            const incomingIds = new Set(incoming.map((item) => item.id));
            return [
              ...incoming,
              ...prev.filter((item) => !incomingIds.has(item.id)),
            ];
          });
          setFocus({ query: q, ids: incoming.map((item) => item.id) });
          setPriceBand("all");
          setInStockOnly(false);
          setSaleOnly(false);
          setSupplierNote(
            `${incoming.length} supplier product${incoming.length === 1 ? "" : "s"} added to the shop.`,
          );
        } else if (body.configured === false) {
          setFocus({ query: q, ids: [] });
          setSupplierNote(
            "Supplier catalog is not connected yet. You are browsing this shop's own products.",
          );
        } else if (body.warning) {
          setFocus({ query: q, ids: [] });
          setSupplierNote(body.warning);
        } else if (!response.ok) {
          setSupplierNote("Supplier search is unavailable right now.");
        }
      } catch {
        if (signal.aborted) return;
        setSupplierNote("Supplier search is unavailable right now.");
      } finally {
        if (!signal.aborted) setPulling(false);
      }
    },
    [],
  );

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      setSelectedCategory("All");
      void pullSupplier(q, controller.signal);
    }, 700);
    return () => {
      window.clearTimeout(timer);
      controller.abort();
    };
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
    const match = catalogMatcher(q);
    const focusing = q.length >= 2 && focusIds.length > 0;
    const list = products.filter((item) => {
      const matchesSearch = !q || match(item.name, item.price);
      const matchesCategory =
        selectedCategory === "All" ||
        item.category === selectedCategory ||
        departmentForProduct(item.category, item.name)?.id === selectedCategory;
      const matchesQuery =
        matchesSearch ||
        (/^(?:https?:|\d{8,}$)/i.test(q) && focusIds.includes(item.id));
      const matchesStock = !inStockOnly || item.inStock;
      const matchesSale =
        !saleOnly || discountPercent(item.price, item.originalPrice) != null;
      const matchesPrice =
        priceBand === "all" ||
        (priceBand === "under" && item.price < 2000) ||
        (priceBand === "mid" && item.price >= 2000 && item.price <= 5000) ||
        (priceBand === "over" && item.price > 5000);
      return (
        matchesCategory &&
        matchesQuery &&
        matchesStock &&
        matchesSale &&
        matchesPrice
      );
    });
    const sorted = [...list];
    if (sort === "price-asc") sorted.sort((a, b) => a.price - b.price);
    else if (sort === "price-desc") sorted.sort((a, b) => b.price - a.price);
    else if (sort === "rating")
      sorted.sort((a, b) => b.rating - a.rating || b.orders - a.orders);
    else if (sort === "discount") {
      sorted.sort(
        (a, b) =>
          (discountPercent(b.price, b.originalPrice) ?? 0) -
          (discountPercent(a.price, a.originalPrice) ?? 0),
      );
    }
    if (focusing && sort === "featured") {
      const rank = new Map(focusIds.map((id, index) => [id, index]));
      sorted.sort(
        (a, b) => (rank.get(a.id) ?? 1000) - (rank.get(b.id) ?? 1000),
      );
    }
    return sorted;
  }, [
    products,
    selectedCategory,
    searchQuery,
    focusIds,
    inStockOnly,
    saleOnly,
    priceBand,
    sort,
  ]);

  const available = products.filter(
    (item) => item.image && item.inStock && item.price > 0,
  );
  const stocked = [
    ...new Map(
      [...available.filter((p) => p.source !== "catalog"), ...available].map(
        (p) => [p.id, p],
      ),
    ).values(),
  ];
  const deals = [...stocked]
    .filter((item) => discountPercent(item.price, item.originalPrice))
    .sort(
      (a, b) =>
        (discountPercent(b.price, b.originalPrice) ?? 0) -
        (discountPercent(a.price, a.originalPrice) ?? 0),
    );

  const best = stocked
    .filter((p) => p.orders > 0)
    .sort((a, b) => b.orders - a.orders);
  const collections: Record<string, Product[]> = {
    "All items": stocked,
    "Top deals": deals,
    "Best sellers": best,
    "Under KSh 1,000": stocked.filter((p) => p.price < 1000),
    "Top rated": stocked
      .filter((p) => p.rating > 0)
      .sort((a, b) => b.rating - a.rating),
  };
  const current = Object.hasOwn(collections, collection)
    ? collection
    : "All items";
  const feed = collections[current];
  const maxOff = deals.length
    ? discountPercent(deals[0].price, deals[0].originalPrice)
    : null;
  const activeFilterCount =
    (priceBand !== "all" ? 1 : 0) + (inStockOnly ? 1 : 0) + (saleOnly ? 1 : 0);

  return (
    <div className="shop-market overflow-x-hidden bg-white">
      {searchQuery && supplierNote ? (
        <p className="px-4 pt-3 text-sm text-ink-muted md:px-12 lg:px-20">
          {supplierNote}
        </p>
      ) : null}
      {pulling && searchQuery.trim().length >= 2 && !browsing ? (
        <p className="px-4 pt-3 text-sm text-ink-muted md:px-12 lg:px-20">
          Searching the supplier catalog.
        </p>
      ) : null}

      {browsing ? (
        <div className="market-home">
          <div className="market-wrap">
            <section className="promo" id="trending">
              <div>
                <h1>
                  {maxOff ? "Save more with BVNS" : "Shop without borders"}
                </h1>
                <div className="tickets">
                  <Link href="/?view=deals#best">
                    {maxOff ? "Up to " + maxOff + "% off" : "Top deals"}
                    <small>{maxOff ? "Selected items" : "Browse offers"}</small>
                  </Link>
                  <Link href="/?view=budget#best">
                    Under KSh 1,000<small>Budget picks</small>
                  </Link>
                  <Link href="/?view=rated#best">
                    Top rated<small>Customer favourites</small>
                  </Link>
                </div>
              </div>
              <div className="promo-side">
                <strong>
                  From global stores
                  <br />
                  to Kenya
                </strong>
                <Link href="/?catalog=1">
                  Shop all <ChevronRight size={16} />
                </Link>
              </div>
            </section>
            <div className="guide-bar">
              <Link href="/#faq">
                <ShieldCheck />
                BVNS shopping guide
              </Link>
              <Link href="/privacy">
                <LockKeyhole />
                Privacy
              </Link>
              <Link href="/#faq">
                <CreditCard />
                Payments
              </Link>
              <Link href="/shipping">
                <Truck />
                Delivery <ChevronRight />
              </Link>
            </div>
            <section id="best">
              <h2>Explore your interests</h2>
              <div className="pill-row">
                <nav
                  className="market-tabs"
                  id="categories"
                  aria-label="Shop by category"
                >
                  <Link
                    href="/#best"
                    aria-current={current === "All items" ? "page" : undefined}
                  >
                    Recommended
                  </Link>
                  <Link href="/?catalog=1">All</Link>
                  {departments.map((d) => (
                    <Link key={d.slug} href={shopDepartmentPath(d)}>
                      {d.title.replace(" in Kenya", "")}
                    </Link>
                  ))}
                  {Object.entries({
                    deals: "Top deals",
                    best: "Best sellers",
                    rated: "Top rated",
                    budget: "Under KSh 1,000",
                  }).map(([key, label]) => (
                    <Link
                      key={key}
                      aria-current={current === label ? "page" : undefined}
                      href={"/?view=" + key + "#best"}
                    >
                      {label}
                    </Link>
                  ))}
                </nav>
                <button
                  aria-label="More categories"
                  onClick={() => {
                    const n = document.getElementById("categories");
                    if (n)
                      n.scrollTo({
                        left:
                          n.scrollLeft + n.clientWidth >= n.scrollWidth - 2
                            ? 0
                            : n.scrollLeft + n.clientWidth * 0.7,
                        behavior: "smooth",
                      });
                  }}
                >
                  <ChevronRight size={18} />
                </button>
              </div>
              {current !== "All items" && (
                <h3 className="mb-4 font-bold">{current}</h3>
              )}
              <div className="market-grid">
                {feed.slice(0, limit).map((product) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    action={<CartAction item={product} />}
                  />
                ))}
              </div>
              {!feed.length && (
                <p role="status">
                  No products are available here right now.{" "}
                  <Link className="underline" href="/?catalog=1">
                    Browse all products
                  </Link>
                </p>
              )}
              {limit < feed.length && (
                <button
                  className="market-more"
                  onClick={() => expand(limit + 24)}
                >
                  View more
                </button>
              )}
            </section>
          </div>
        </div>
      ) : (
        <div className="mx-auto w-full max-w-[1440px] px-4 pt-5 md:px-12 lg:px-20">
          <h1 className="mb-4 text-[22px] font-bold text-ink">
            {selectedCategory === "All" ? "Shop results" : selectedCategory}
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
              <p className="ml-auto text-xs font-semibold text-ink-muted">
                {filteredProducts.length}
              </p>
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
            <div
              className={`${filtersOpen ? "mt-3 flex" : "hidden"} flex-wrap items-center gap-2 text-sm sm:mt-0 sm:flex`}
            >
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
                    priceBand === id
                      ? "bg-forest/10 text-forest"
                      : "text-ink-muted hover:bg-mint"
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
