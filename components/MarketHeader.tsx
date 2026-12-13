"use client";

import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { useCart } from "@/contexts/CartContext";
import { SHOP_DEPARTMENTS, shopDepartmentPath } from "@/lib/dropship/shop-search";

const HEADER_DEPARTMENTS = ["Fashion", "Phone", "Electronics", "Beauty", "Shoes", "Bags", "Watches"] as const;

export default function MarketHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const urlQuery = params.get("q") ?? "";
  const [query, setQuery] = useState(urlQuery);
  const [trackedQuery, setTrackedQuery] = useState(urlQuery);
  if (urlQuery !== trackedQuery) {
    setTrackedQuery(urlQuery);
    setQuery(urlQuery);
  }
  const { getTotalItems } = useCart();
  const count = getTotalItems();

  const onSearch = (event: FormEvent) => {
    event.preventDefault();
    const value = query.trim();
    router.push(value ? `/?q=${encodeURIComponent(value)}` : "/");
  };

  return (
    <header className="sticky top-0 z-40 bg-white">
      <div className="mx-auto flex h-16 w-full max-w-[1440px] items-center gap-3 px-3 md:h-[88px] md:gap-4 md:px-12">
        <Link href="/" className="flex shrink-0 items-center gap-4" aria-label="BVNS home">
          <span className="hidden h-10 w-10 items-center justify-center rounded-lg bg-[#E10600] text-[22px] font-bold text-white md:flex">B</span>
          <span>
            <span className="block text-[22px] font-bold leading-none text-[#E10600]">BVNS</span>
            <span className="mt-1 hidden text-xs font-semibold leading-none text-[#0E7A3B] md:block">Shop Without Borders.</span>
          </span>
        </Link>

        <form role="search" onSubmit={onSearch} className="relative flex h-9 min-w-0 flex-1 items-center rounded-full border-2 border-[#E10600] bg-white pl-3.5 pr-1.5 md:h-11 md:pl-4">
          <label className="sr-only" htmlFor="shop-search">
            Search products
          </label>
          <input
            id="shop-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            className="peer min-w-0 flex-1 bg-transparent text-sm text-[#191919] outline-none"
          />
          {query ? null : (
            <>
              <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 text-sm text-[#5C6370] peer-focus:hidden md:hidden">Search</span>
              <span className="pointer-events-none absolute left-4 top-1/2 hidden -translate-y-1/2 text-sm text-[#5C6370] peer-focus:hidden md:block">Search products</span>
            </>
          )}
          <button type="submit" className="hidden h-8 shrink-0 rounded-2xl bg-[#E10600] px-4 text-sm font-semibold text-white hover:bg-[#B80E0E] md:inline-flex md:items-center">
            Search
          </button>
        </form>

        <Link href="/cart" className="relative shrink-0 text-sm font-semibold text-[#191919]">
          Cart
          {count > 0 ? (
            <span className="absolute -right-3 -top-2 min-w-4 rounded-full bg-[#E10600] px-1 text-center text-[10px] font-bold leading-4 text-white">
              {count}
            </span>
          ) : null}
        </Link>
      </div>

      <nav
        id="departments"
        aria-label="Shop departments"
        className="mx-auto hidden w-full max-w-[1440px] gap-2 overflow-x-auto px-12 pb-3 [scrollbar-width:none] target:flex md:flex [&::-webkit-scrollbar]:hidden"
      >
        <Link href="/" className={`inline-flex h-7 shrink-0 items-center rounded-full px-3 text-sm font-semibold ${pathname === "/" ? "bg-[#E10600] text-white" : "bg-[#F3F4F6] text-[#191919]"}`}>
          All
        </Link>
        {HEADER_DEPARTMENTS.map((id) => {
          const department = SHOP_DEPARTMENTS.find((item) => item.id === id);
          if (!department) return null;
          const href = shopDepartmentPath(department);
          const active = pathname === href;
          const label = id === "Phone" ? "Phones" : id;
          return (
            <Link
              key={department.slug}
              href={href}
              className={`inline-flex h-7 shrink-0 items-center rounded-full px-3 text-sm font-semibold ${active ? "bg-[#E10600] text-white" : "bg-[#F3F4F6] text-[#191919] hover:bg-[#E8EAED]"}`}
            >
              {label}
            </Link>
          );
        })}
      </nav>
    </header>
  );
}
