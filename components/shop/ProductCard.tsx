"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCart } from "@/contexts/CartContext";
import { canOptimizeRemoteImage } from "@/lib/image-hosts";
import { discountPercent, formatKes, type Product } from "@/lib/dropship/catalog";
import { productPath } from "@/lib/dropship/shop-search";

export default function ProductCard({ product }: { product: Product }) {
  const discount = discountPercent(product.price, product.originalPrice);
  const router = useRouter();
  const { addToCart, cart } = useCart();
  const key = `${product.id}::::`;
  const inCart = cart.some((item) => item.id === product.id);
  const [added, setAdded] = useState(inCart);
  const needsOptions = product.sizes.length > 0 || product.colors.length > 0;

  const onAdd = () => {
    if (!product.inStock) return;
    if (needsOptions) {
      router.push(productPath(product.id));
      return;
    }
    addToCart({
      key,
      id: product.id,
      name: product.name,
      price: product.price,
      image: product.image,
      category: product.category,
      size: null,
      color: null,
      quantity: 1,
    });
    setAdded(true);
  };

  return (
    <article className="flex min-w-0 flex-col gap-2 rounded-2xl bg-white p-2 sm:p-3 [overflow-wrap:anywhere] shadow-[0_1px_4px_rgba(12,12,13,0.08)]">
      <Link href={productPath(product.id)} className="relative block aspect-[4/3] overflow-hidden rounded-lg bg-gray-50" aria-label={product.name}>
        {product.image ? (
          <Image
            src={product.image}
            alt={product.name}
            fill
            sizes="(min-width: 1024px) 22vw, 50vw"
            referrerPolicy="no-referrer"
            unoptimized={!canOptimizeRemoteImage(product.image)}
            className="object-contain object-center p-2"
          />
        ) : null}
        {discount && product.inStock && <span className="absolute right-2 top-2 rounded-full bg-white px-2 py-1 text-xs font-semibold text-red-700">-{discount}%</span>}
        {!product.inStock ? (
          <span className="absolute inset-0 flex items-center justify-center bg-white/70 text-xs font-bold text-ink">Out of stock</span>
        ) : null}
      </Link>
      <h3 className="line-clamp-2 text-sm font-medium text-ink">
        <Link href={productPath(product.id)}>{product.name}</Link>
      </h3>
      <p className="line-clamp-2 text-xs text-ink-muted">{product.description || product.category}</p>
      {product.rating > 0 && <span className="text-xs"><span className="text-amber-500">★</span> {product.rating.toFixed(1)} ({product.reviews})</span>}
      <p className="mt-auto text-base font-bold text-forest">{formatKes(product.price)} {discount && product.originalPrice && <del className="text-xs font-normal text-ink-muted">{formatKes(product.originalPrice)}</del>}</p>
      <div className="flex flex-wrap items-center justify-between gap-1">
      <Link href={productPath(product.id)} className="inline-flex min-h-10 items-center text-xs text-indigo-600">View details</Link>
      <button
        type="button"
        disabled={!product.inStock}
        onClick={onAdd}
        className="min-h-11 w-full rounded-full bg-forest px-2 py-2 sm:w-auto sm:px-4 text-[13px] font-medium text-white hover:bg-forest-dark disabled:cursor-not-allowed disabled:bg-[#E5E7EB] disabled:text-ink-muted"
      >
        {added ? "Added to cart" : "Add to cart"}
      </button>
      </div>
    </article>
  );
}
