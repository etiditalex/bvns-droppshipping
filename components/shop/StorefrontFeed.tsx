"use client";
import Link from "next/link";
import { useCart } from "@/contexts/CartContext";
import { classify } from "@/lib/dropship/storefront";
import type { Product } from "@/lib/dropship/catalog";
import ProductCard from "./ProductCard";

export default function StorefrontFeed({
  products,
  pins,
}: {
  products: Product[];
  pins: number[];
}) {
  const { cart } = useCart();
  const interests = new Set(cart.map((p) => classify(p.name, p.category)));
  // Keep the first two desktop rows stable, including all pins.
  const lead = products.slice(0, 10);
  const pool = products.slice(10, 24);
  const picks = interests.size
    ? pool
        .filter(
          (p) =>
            !pins.includes(p.id) &&
            !cart.some((c) => c.id === p.id) &&
            interests.has(classify(p.name, p.category)),
        )
        .slice(0, 5)
    : [];
  if (picks.length < 2) picks.length = 0;
  const budget = pool
    .filter((p) => p.price < 1000 && !picks.includes(p))
    .slice(0, 5);
  if (budget.length < 3) budget.length = 0;
  const rest = products
    .slice(10)
    .filter((p) => !picks.includes(p) && !budget.includes(p));
  const grid = (items: Product[], priority = false) => (
    <div className="market-grid">
      {items.map((p, i) => (
        <ProductCard key={p.id} product={p} priority={priority && i < 4} />
      ))}
    </div>
  );

  if (!picks.length && !budget.length) return grid(products, true);
  return (
    <>
      {grid(lead, true)}
      {budget.length > 0 && (
        <section className="my-8 rounded-2xl bg-red-50 px-3 py-5 sm:px-5">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-xl font-semibold">Under KSh 1,000</h3>
            <Link
              className="text-sm font-semibold text-red-700"
              href="/?view=budget#best"
            >
              View all →
            </Link>
          </div>
          {grid(budget)}
        </section>
      )}
      {picks.length > 0 && (
        <section className="my-8">
          <h3 className="mb-4 text-xl font-semibold">Inspired by your cart</h3>
          {grid(picks)}
        </section>
      )}
      {rest.length > 0 && (
        <>
          <h3 className="mt-7 mb-4 text-xl font-semibold">More to explore</h3>
          {grid(rest)}
        </>
      )}
    </>
  );
}
