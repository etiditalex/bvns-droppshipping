"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { CircleHelp, Home, LayoutGrid, ShoppingCart } from "lucide-react";
import { useCart } from "@/contexts/CartContext";

const items = [
  { href: "/", label: "Home", icon: Home },
  { href: "/#categories", label: "Categories", icon: LayoutGrid },
  { href: "/cart", label: "Cart", icon: ShoppingCart },
  { href: "/contact", label: "Help", icon: CircleHelp },
] as const;

export default function MobileDock() {
  const pathname = usePathname();
  const { getTotalItems } = useCart();
  const count = getTotalItems();

  return (
    <nav
      aria-label="Shop"
      className="fixed inset-x-0 bottom-0 z-40 border-t border-hairline bg-white pb-[env(safe-area-inset-bottom)] md:hidden"
    >
      <ul className="grid grid-cols-4">
        {items.map((item) => {
          const active = item.href === "/" ? pathname === "/" : pathname === item.href;
          const Icon = item.icon;
          return (
            <li key={item.label}>
              <Link
                href={item.href}
                className={`flex min-h-14 flex-col items-center justify-center gap-0.5 text-[11px] font-semibold ${active ? "text-forest" : "text-ink-muted"}`}
              >
                <span className="relative">
                  <Icon className="h-5 w-5" />
                  {item.href === "/cart" && count > 0 ? (
                    <span className="absolute -right-2 -top-1.5 min-w-4 rounded-full bg-forest px-1 text-center text-[10px] leading-4 text-white">
                      {count}
                    </span>
                  ) : null}
                </span>
                {item.label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
