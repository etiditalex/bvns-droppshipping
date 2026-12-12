"use client";

import Link from "next/link";
import { ShoppingCart } from "lucide-react";
import { useCart } from "@/contexts/CartContext";
import { SITE_NAME } from "@/lib/site";

export default function SiteHeader() {
  const { getTotalItems } = useCart();
  const count = getTotalItems();
  return (
    <header className="border-b border-[#E4E7EF] bg-white">
      <div className="mx-auto flex w-full max-w-[1400px] items-center justify-between gap-3 px-3 py-3 sm:px-5">
        <Link href="/" className="text-[22px] font-bold leading-tight text-[#191919]">
          {SITE_NAME}
        </Link>
        <Link href="/cart" className="relative inline-flex items-center gap-1.5 text-[14px] text-[#222]">
          <ShoppingCart size={22} />
          <span className="hidden sm:inline">Cart</span>
          {count > 0 ? (
            <span className="absolute -right-2 -top-2 min-w-5 rounded-full bg-[#FF4747] px-1.5 text-center text-[11px] font-bold leading-5 text-white">
              {count}
            </span>
          ) : null}
        </Link>
      </div>
    </header>
  );
}
