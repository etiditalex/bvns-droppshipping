"use client";

import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { MapPin, Search, ShoppingCart, UserRound, Menu } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import {
  shopDepartmentPath,
  type ShopDepartment,
} from "@/lib/dropship/shop-search";

export default function MarketHeader({
  departments = [],
}: {
  departments?: ShopDepartment[];
}) {
  const params = useSearchParams();
  const query = params.get("q") ?? "";
  const count = useCart().getTotalItems();
  const home = usePathname() === "/" && !params.has("catalog") && !query;
  if (home)
    return (
      <header className="market-head">
        <div>
          <span>Shop without borders</span> Kenya • Prices in KSh{" "}
          <Link href="/contact">Customer support</Link>
        </div>
        <div className="market-wrap">
          <Link href="/" aria-label="BVNS home">
            <Image
              src="/brand/bvns-logo.jpg"
              width={140}
              height={44}
              alt="BVNS"
              priority
            />
          </Link>
          <nav>
            <a href="#categories">
              <Menu size={17} />
              Categories
            </a>
            <a href="#best">Explore</a>
            <a href="#trending">Top picks</a>
          </nav>
          <form role="search" action="/">
            <input
              name="q"
              aria-label="Search products"
              placeholder="Search products"
              type="search"
              required
            />
            <button>
              <Search size={17} />
              Search
            </button>
          </form>
          <Link href="/contact" aria-label="Account help">
            <UserRound size={20} /> Help
          </Link>
          <Link href="/cart">
            <ShoppingCart size={20} /> Cart {count || ""}
          </Link>
        </div>
      </header>
    );
  return (
    <header className="bv-header mx-auto max-w-[1440px] px-4 text-sm text-[#12383b] md:px-8 lg:px-[min(7vw,100px)]">
      <div className="flex flex-wrap items-center justify-between gap-1 py-2 sm:gap-3 md:py-5">
        <Link href="/" aria-label="BVNS home">
          <Image
            src="/brand/bvns-logo.jpg"
            alt="BVNS Shop Without Borders"
            width={155}
            height={48}
            className="h-8 w-auto min-[400px]:h-10"
            priority
          />
        </Link>
        <span className="hidden min-[370px]:flex items-center gap-1 border-l pl-2 text-xs">
          <MapPin size={17} /> Kenya · KSh
        </span>
        <form
          role="search"
          action="/"
          className="order-last flex w-full items-center rounded-full bg-[#eaf8e7] p-1 md:order-none md:ml-auto md:w-[42%]"
        >
          <input
            key={query}
            name="q"
            defaultValue={query}
            type="search"
            aria-label="Search products"
            placeholder="Search products"
            className="min-w-0 flex-1 rounded-full bg-transparent px-4 py-2"
          />
          <button className="flex items-center gap-2 rounded-full bg-white px-5 py-2">
            <Search size={16} /> Search
          </button>
        </form>
        <Link href="/contact" aria-label="Account help">
          <UserRound size={20} />
        </Link>
        <Link
          href="/cart"
          className="flex items-center gap-1"
          aria-label={`Cart, ${count} items`}
        >
          <ShoppingCart size={20} /> Cart {count || ""}
        </Link>
      </div>
      <nav
        aria-label="Main"
        className="hidden items-center gap-5 lg:gap-9 py-1 font-medium md:flex"
      >
        <Link className="flex items-center gap-2" href="/#categories">
          <Menu size={18} /> Categories
        </Link>
        <Link href="/#trending">Trending</Link>
        <Link href="/#best">Best sellers</Link>
        <Link className="ml-auto text-forest" href="/">
          Home
        </Link>
        <Link href="/?catalog=1">Products</Link>
        <Link href="/#faq">Help</Link>
        <Link href="/contact">Contact</Link>
      </nav>
      <nav
        aria-label="Departments"
        className="bv-departments py-1 text-xs lg:text-sm"
      >
        {departments.map((d) => (
          <Link
            key={d.slug}
            className="shrink-0 hover:text-forest"
            href={shopDepartmentPath(d)}
          >
            {d.title}
          </Link>
        ))}
      </nav>
    </header>
  );
}
