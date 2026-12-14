"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { FormEvent, useState } from "react";
import { useCart } from "@/contexts/CartContext";

const NAV = [
  { href: "/", label: "Home" },
  { href: "/#trending", label: "Shop" },
  { href: "/#products", label: "Products" },
  { href: "/terms", label: "Pages" },
  { href: "/#faq", label: "Blog" },
  { href: "/contact", label: "Contact" },
] as const;

export default function MarketHeader() {
  const router = useRouter();
  const pathname = usePathname();
  const params = useSearchParams();
  const urlQuery = params.get("q") ?? "";
  const [query, setQuery] = useState(urlQuery);
  const [trackedQuery, setTrackedQuery] = useState(urlQuery);
  const [searchOpen, setSearchOpen] = useState(Boolean(urlQuery));
  if (urlQuery !== trackedQuery) {
    setTrackedQuery(urlQuery);
    setQuery(urlQuery);
    setSearchOpen(Boolean(urlQuery));
  }
  const { getTotalItems } = useCart();
  const count = getTotalItems();

  const onSearch = (event: FormEvent) => {
    event.preventDefault();
    const value = query.trim();
    router.push(value ? `/?q=${encodeURIComponent(value)}` : "/");
  };

  return (
    <header className="sticky top-0 z-40 border-b border-hairline bg-white">
      <div className="relative mx-auto flex w-full max-w-[1440px] items-center justify-between gap-4 px-4 py-[18px] md:px-12 lg:px-20">
        <Link href="/" className="z-10 shrink-0" aria-label="BVNS home">
          <Image src="/brand/bvns-logo.jpg" alt="BVNS Shop Without Borders" width={220} height={56} className="h-9 w-auto md:h-10" priority />
        </Link>

        <nav aria-label="Shop" className="absolute left-1/2 hidden -translate-x-1/2 items-center gap-7 text-sm md:flex">
          {NAV.map((item) => {
            const active = item.href === "/" ? pathname === "/" && !urlQuery : pathname === item.href;
            return (
              <Link
                key={item.label}
                href={item.href}
                className={active ? "font-semibold text-forest" : "font-medium text-ink hover:text-forest"}
              >
                {item.label}
              </Link>
            );
          })}
        </nav>

        <div className="flex items-center gap-4">
          <button type="button" onClick={() => setSearchOpen((open) => !open)} aria-expanded={searchOpen} aria-controls="shop-search" className="p-1">
            {/* Figma SVG: keep native width/height; next/image rejects some SVG fills. */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/home/icon-search.svg" alt="" width={20} height={20} />
            <span className="sr-only">Search</span>
          </button>
          <Link href="/contact" className="hidden p-1 sm:block" aria-label="Account help">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/home/icon-user.svg" alt="" width={20} height={20} />
          </Link>
          <Link href="/cart" className="relative p-1" aria-label="Cart">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/brand/home/icon-bag.svg" alt="" width={20} height={20} />
            {count > 0 ? (
              <span className="absolute -right-1 -top-1 min-w-4 rounded-full bg-forest px-1 text-center text-[10px] font-bold leading-4 text-white">
                {count}
              </span>
            ) : null}
          </Link>
        </div>
      </div>

      {searchOpen ? (
        <form role="search" onSubmit={onSearch} className="mx-auto flex w-full max-w-[1440px] items-center gap-2 px-4 pb-4 md:px-12 lg:px-20">
          <label className="sr-only" htmlFor="shop-search">
            Search products
          </label>
          <input
            id="shop-search"
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Search products"
            className="min-h-11 min-w-0 flex-1 rounded-full border border-[#E5E7EB] px-4 text-sm text-ink outline-none focus:ring-2 focus:ring-forest/30"
            autoFocus
          />
          <button type="submit" className="rounded-full bg-forest px-5 py-2.5 text-[13px] font-medium text-white hover:bg-forest-dark">
            Search
          </button>
        </form>
      ) : null}
    </header>
  );
}
