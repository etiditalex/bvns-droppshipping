"use client";
import Image from "next/image";
import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import {
  Truck,
  Headset,
  UserRound,
  ShoppingCart,
  Search,
  ChevronDown,
  Star,
  ThumbsUp,
  MapPin,
  Tag,
} from "lucide-react";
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
  const path = usePathname();
  const query = params.get("q") ?? "";
  const count = useCart().getTotalItems();
  return (
    <header className="market-head">
      <div className="market-info">
        <div className="market-wrap">
          <Link href="/#faq">
            <Truck /> Delivery to Kenya
          </Link>
          <span>
            <MapPin /> Prices in KSh
          </span>
          <Link href="/#faq">Shopping guide</Link>
          <Link href="/contact">Customer support</Link>
        </div>
      </div>
      <div className="market-wrap market-nav">
        <Link href="/" aria-label="BVNS home">
          <Image
            src="/brand/bvns-logo.jpg"
            width={140}
            height={44}
            alt="BVNS"
            priority
            style={{ width: "clamp(90px,9vw,126px)", height: "auto" }}
          />
        </Link>
        <nav aria-label="Shop">
          <Link href="/?view=best#best">
            <ThumbsUp />
            Best sellers
          </Link>
          <Link href="/?view=rated#best">
            <Star />
            Top rated
          </Link>
          <Link href="/?view=deals#best">
            <Tag />
            Top deals
          </Link>
          <details
            key={path + params.toString()}
            onBlur={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget))
                e.currentTarget.open = false;
            }}
            onKeyDown={(e) => {
              if (e.key === "Escape") {
                e.currentTarget.open = false;
                e.currentTarget.querySelector("summary")?.focus();
              }
            }}
          >
            <summary>
              Categories <ChevronDown />
            </summary>
            <div
              onClick={(e) => {
                if (e.target instanceof HTMLAnchorElement)
                  e.currentTarget.parentElement?.removeAttribute("open");
              }}
            >
              <Link href="/?catalog=1">All products</Link>
              {departments.map((d) => (
                <Link
                  href={shopDepartmentPath(d)}
                  key={d.slug}
                  aria-current={
                    path === shopDepartmentPath(d) ? "page" : undefined
                  }
                >
                  {d.title.replace(" in Kenya", "")}
                </Link>
              ))}
            </div>
          </details>
        </nav>
        <form role="search" action="/">
          <input
            key={query}
            defaultValue={query}
            type="search"
            name="q"
            placeholder="Search products"
            aria-label="Search products"
            required
          />
          <button aria-label="Search">
            <Search size={20} />
          </button>
        </form>
        <Link href="/account" aria-label="My account">
          <UserRound size={22} />
          <span className="hidden xl:inline">Account</span>
        </Link>
        <Link href="/contact">
          <Headset size={23} />
          Support
        </Link>
        <Link href="/cart" aria-label={"Cart, " + count + " items"}>
          <ShoppingCart size={24} />
          {count || null}
        </Link>
      </div>
    </header>
  );
}
