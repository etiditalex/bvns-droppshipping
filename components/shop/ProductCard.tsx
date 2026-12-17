import AddProduct from "./AddProduct";
import Image from "next/image";
import Link from "next/link";
import { Star } from "lucide-react";
import { canOptimizeRemoteImage } from "@/lib/image-hosts";
import {
  discountPercent,
  formatKes,
  type Product,
} from "@/lib/dropship/catalog";
import { productPath } from "@/lib/dropship/shop-search";

export default function ProductCard({ product }: { product: Product }) {
  const discount = discountPercent(product.price, product.originalPrice);

  return (
    <article className="shop-product relative h-full min-w-0">
      <Link
        href={productPath(product.id)}
        className="group flex h-full min-w-0 flex-col rounded-lg bg-white font-normal text-ink outline-offset-[-2px] focus-visible:outline focus-visible:outline-2 focus-visible:outline-forest"
      >
        <div className="relative aspect-square overflow-hidden rounded-lg bg-[#f7f8f8]">
          {product.image && (
            <Image
              src={product.image}
              alt=""
              fill
              sizes="(min-width: 1440px) 320px, (min-width: 1024px) 23vw, 48vw"
              referrerPolicy="no-referrer"
              unoptimized={!canOptimizeRemoteImage(product.image)}
              className="object-contain motion-safe:transition-transform motion-safe:duration-300 motion-safe:group-hover:scale-[1.03]"
            />
          )}
          {!product.inStock ? (
            <span className="absolute inset-0 grid place-items-center bg-white/80 text-sm">
              Out of stock
            </span>
          ) : discount ? (
            <span className="absolute left-2 top-2 rounded bg-rose-50 px-1.5 py-0.5 text-xs text-red-700">
              -{discount}%
            </span>
          ) : null}
        </div>
        <div className="flex flex-1 flex-col gap-1 px-1 pb-3 pt-2.5 [overflow-wrap:anywhere]">
          <h3 className="line-clamp-2 text-[13px] font-normal leading-5 text-[#303632] group-hover:text-forest sm:text-sm">
            {product.name}
          </h3>
          <div
            className={`flex flex-wrap items-baseline gap-x-2 gap-y-0.5 ${product.inStock ? "pr-11 min-h-8" : ""}`}
          >
            <span className="text-[15px] font-medium text-forest sm:text-base">
              {formatKes(product.price)}
            </span>
            {discount && product.originalPrice != null && (
              <del className="text-xs text-gray-500">
                {formatKes(product.originalPrice)}
              </del>
            )}
          </div>
          {(product.rating > 0 || product.orders > 0) && (
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-gray-600">
              {product.rating > 0 && (
                <span className="inline-flex items-center gap-1">
                  <Star
                    aria-hidden="true"
                    size={13}
                    className="fill-amber-400 text-amber-400"
                  />
                  <span className="sr-only">Rating </span>
                  {product.rating.toFixed(1)}
                  {product.reviews > 0 && (
                    <span>({product.reviews.toLocaleString("en-KE")})</span>
                  )}
                </span>
              )}
              {product.orders > 0 && (
                <span>{product.orders.toLocaleString("en-KE")} sold</span>
              )}
            </div>
          )}
        </div>
      </Link>
      <AddProduct product={product} />
    </article>
  );
}
