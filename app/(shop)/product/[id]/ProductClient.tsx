"use client";

import { useEffect, useState } from "react";
import AddProduct from "@/components/shop/AddProduct";
import ProductCard from "@/components/shop/ProductCard";
import Link from "next/link";
import Image from "next/image";
import { ChevronRight, ShieldCheck, Star, Truck, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import KesPrice from "@/components/KesPrice";

import { SITE_URL } from "@/lib/site";
import { productPath } from "@/lib/dropship/shop-search";
import { MAX_LINE_QUANTITY } from "@/lib/dropship/limits";

import {
  formatKes,
  discountPercent,
  type Product,
} from "@/lib/dropship/catalog";
import { DELIVERY_WINDOW, SHOP_SHIPPING_KES } from "@/lib/dropship/shipping";
import {
  departmentForProduct,
  shopDepartmentPath,
} from "@/lib/dropship/shop-search";

export default function ProductClient({
  product,
  related = [],
}: {
  product: Product;
  related?: Product[];
}) {
  const photos = Array.from(
    new Set([product.image, ...product.gallery].filter(Boolean)),
  );
  const [shareMessage, setShareMessage] = useState("");
  const [photo, setPhoto] = useState(photos[0] ?? "");
  const [qty, setQty] = useState(1);
  const [variant, setVariant] = useState<{ size: string; color: string }>({
    size: product.sizes[0] ?? "",
    color: product.colors[0] ?? "",
  });
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const off = discountPercent(product.price, product.originalPrice);
  const department = departmentForProduct(product.category, product.name);

  useEffect(() => {
    if (!lightboxOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightboxOpen(false);
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [lightboxOpen]);

  return (
    <div className="purchase-body">
      <div className="purchase-wrap">
        <nav className="mb-5 flex flex-wrap items-center gap-1 text-xs font-semibold text-[#6B6B7A]">
          <Link href="/" className="hover:text-forest">
            Shop
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          {department ? (
            <Link
              href={shopDepartmentPath(department)}
              className="hover:text-forest"
            >
              {product.category}
            </Link>
          ) : (
            <span>{product.category || "Product"}</span>
          )}
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="line-clamp-1 text-[#151321]">{product.name}</span>
        </nav>

        <div className="purchase-layout">
          <section
            aria-label="Product and purchase options"
            className="purchase-panel product-overview grid min-w-0 gap-5 md:grid-cols-[minmax(0,35fr)_minmax(0,65fr)]"
          >
            <div className="min-w-0 overflow-hidden">
              <button
                type="button"
                onClick={() => photo && setLightboxOpen(true)}
                className="relative mx-auto block aspect-square w-full max-w-[355px] cursor-zoom-in bg-white"
                aria-label="Open product image"
              >
                {photo ? (
                  <Image
                    src={photo}
                    alt={product.name}
                    fill
                    priority

                    referrerPolicy="no-referrer"
                    unoptimized
                    className="object-scale-down object-center"
                  />
                ) : null}
              </button>
              {photos.length > 1 ? (
                <div className="flex gap-2 overflow-x-auto py-3 [justify-content:safe_center]">
                  {photos.map((src, index) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setPhoto(src)}
                      className={`relative h-14 w-14 shrink-0 overflow-hidden rounded border ${
                        src === photo ? "border-[#2CBD71]" : "border-[#E4E7EF]"
                      }`}
                      aria-label={"Show product photo " + (index + 1)}
                      aria-pressed={src === photo}
                    >
                      <Image
                        src={src}
                        alt=""
                        fill
                        referrerPolicy="no-referrer"
                        unoptimized
                        className="object-scale-down object-center p-1"
                      />
                    </button>
                  ))}
                </div>
              ) : null}
              <div className="mt-3 border-t pt-4 text-sm">
                <p className="mb-2 text-xs font-semibold uppercase">
                  Share this product
                </p>
                <div className="flex flex-wrap gap-4 text-forest">
                  <button
                    type="button"
                    onClick={async () => {
                      try {
                        await navigator.clipboard.writeText(
                          window.location.href,
                        );
                        setShareMessage("Link copied");
                      } catch {
                        setShareMessage("Copy the address from your browser.");
                      }
                    }}
                  >
                    Copy link
                  </button>
                  <a
                    href={
                      "https://wa.me/?text=" +
                      encodeURIComponent(
                        product.name + " " + SITE_URL + productPath(product.id),
                      )
                    }
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    WhatsApp
                  </a>
                </div>
                <span role="status">{shareMessage}</span>
              </div>
            </div>

            <div className="min-w-0 border-t border-[#E4E7EF] pt-4 md:border-l md:border-t-0 md:pl-5 md:pt-0">
              <h1 className="text-xl font-medium leading-snug text-[#191919] md:text-[23px]">
                {product.name}
              </h1>
              <p className="mt-2 text-sm text-forest">
                {department ? (
                  <Link href={shopDepartmentPath(department)}>
                    {product.category}
                  </Link>
                ) : (
                  product.category || "Shop"
                )}
              </p>
              {product.rating > 0 || product.orders > 0 ? (
                <div className="mt-3 flex items-center gap-2 text-sm font-normal text-[#666666]">
                  {product.rating > 0 ? (
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 fill-[#FFB400] text-[#FFB400]" />
                      {product.rating.toFixed(1)}
                    </span>
                  ) : null}
                  {product.orders > 0 ? (
                    <span className="text-[#191919]">
                      {product.orders.toLocaleString("en-KE")} sold
                    </span>
                  ) : null}
                </div>
              ) : null}

              {off && (
                <div className="mt-4 flex justify-between rounded-t bg-[#d52031] px-3 py-1.5 text-sm text-white">
                  <span>Special offer</span>
                  <strong>Save {off}%</strong>
                </div>
              )}
              <div className="mt-1 flex flex-wrap items-baseline gap-2 border-t border-[#E4E7EF] pt-4">
                <KesPrice
                  amount={product.price}
                  currencyClass="text-base"
                  amountClass="text-[28px]"
                />
                {product.originalPrice != null &&
                product.originalPrice > product.price ? (
                  <p className="text-sm font-normal text-[#999999] line-through">
                    KSh
                    {Math.round(product.originalPrice).toLocaleString("en-KE")}
                  </p>
                ) : null}
                {off ? (
                  <span className="text-sm font-normal text-[#F00633]">
                    -{off}%
                  </span>
                ) : null}
              </div>

              {product.inStock && (
                <p className="mt-2 text-sm text-forest">In stock</p>
              )}
              <div className="mt-6 space-y-4">
                {product.sizes.length > 0 ? (
                  <div>
                    <p className="text-sm font-normal text-[#191919]">Size</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {product.sizes.map((size) => (
                        <button
                          key={size}
                          type="button"
                          onClick={() =>
                            setVariant((current) => ({ ...current, size }))
                          }
                          className={`rounded-full px-3 py-1.5 text-sm font-normal ${
                            variant.size === size
                              ? "bg-[#191919] text-white"
                              : "bg-[#F6F7FB] text-[#191919] ring-1 ring-[#E4E7EF]"
                          }`}
                        >
                          {size}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                {product.colors.length > 0 ? (
                  <div>
                    <p className="text-sm font-normal text-[#191919]">Color</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {product.colors.map((color) => (
                        <button
                          key={color}
                          type="button"
                          onClick={() =>
                            setVariant((current) => ({ ...current, color }))
                          }
                          className={`rounded-full px-3 py-1.5 text-sm font-normal ${
                            variant.color === color
                              ? "bg-[#191919] text-white"
                              : "bg-[#F6F7FB] text-[#191919] ring-1 ring-[#E4E7EF]"
                          }`}
                        >
                          {color}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : null}

                <div className="flex items-center justify-between">
                  <p className="text-sm font-normal text-[#191919]">Quantity</p>
                  <div className="inline-flex items-center rounded-full border border-[#E4E7EF]">
                    <button
                      type="button"
                      className="px-3 py-1.5 text-lg"
                      onClick={() => setQty((value) => Math.max(1, value - 1))}
                      aria-label="Decrease quantity"
                    >
                      −
                    </button>
                    <span className="min-w-8 text-center text-sm font-normal">
                      {qty}
                    </span>
                    <button
                      type="button"
                      className="px-3 py-1.5 text-lg"
                      onClick={() =>
                        setQty((value) =>
                          Math.min(MAX_LINE_QUANTITY, value + 1),
                        )
                      }
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="grid gap-2 pt-1">
                  <AddProduct
                    product={product}
                    selection={variant}
                    quantity={qty}
                  />
                  <Link
                    href="/cart"
                    className="justify-self-center px-4 py-2 text-sm font-medium text-forest underline"
                  >
                    View cart
                  </Link>
                </div>
              </div>
              <div className="mt-4 border-t pt-4">
                <p className="mb-2 text-xs font-semibold uppercase">Payment</p>
                <p className="flex gap-2 text-gray-600">
                  <ShieldCheck className="h-5 w-5 shrink-0 text-forest" />
                  Pay by card or mobile money through Paystack in Kenyan
                  shillings.
                </p>
              </div>
            </div>
          </section>
          <aside className="purchase-aside">
            <section className="purchase-panel">
              <h2 className="text-left text-lg font-bold">
                Delivery and returns
              </h2>
              <ul className="mt-6 space-y-3 border-t border-[#E4E7EF] pt-5 text-sm text-[#151321]">
                <li className="flex gap-2">
                  <Truck className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
                  <span>
                    Estimated delivery to Kenya is{" "}
                    <strong>{DELIVERY_WINDOW}</strong> depending on the type of
                    order.{" "}
                    {product.source === "ebay"
                      ? "Supplier shipping to Kenya is included. "
                      : product.source === "aliexpress"
                        ? "We place this order with the supplier after you pay. "
                        : "This item ships from our own stock. "}
                    <Link href="/shipping" className="underline">
                      Shipping information
                    </Link>
                  </span>
                </li>
                <li>
                  {SHOP_SHIPPING_KES > 0
                    ? `Delivery charged at checkout: KSh ${SHOP_SHIPPING_KES.toLocaleString("en-KE")}.`
                    : "No delivery fee is added at checkout."}
                </li>
                <li>
                  <Link href="/terms" className="underline">
                    Returns and refund terms
                  </Link>
                </li>
              </ul>
            </section>
            <section className="purchase-panel">
              <h2>Seller information</h2>
              <p>BVNS Dropshipping</p>
              <Link href="/contact">Contact support</Link>
            </section>
            <nav className="purchase-panel">
              <a href="#details">Product details</a>
              <a href="#specs">Specifications</a>
              <a href="#feedback">Customer feedback</a>
            </nav>
            <section
              className="purchase-panel hidden lg:block"
              aria-label="Quick purchase"
            >
              <div className="mb-4 flex items-center gap-3">
                {photo && (
                  <Image
                    src={photo}
                    alt=""
                    width={68}
                    height={90}
                    className="h-[90px] w-[68px] shrink-0 object-scale-down"
                    referrerPolicy="no-referrer"
                    unoptimized
                  />
                )}
                <div className="min-w-0">
                  <p className="line-clamp-2">{product.name}</p>
                  <p className="my-1 text-xs text-gray-600">
                    {[variant.size, variant.color, "Qty " + qty]
                      .filter(Boolean)
                      .join(" / ")}
                  </p>
                  <strong>{formatKes(product.price * qty)}</strong>
                </div>
              </div>
              <AddProduct
                product={product}
                selection={variant}
                quantity={qty}
              />
            </section>
          </aside>
          <section className="purchase-panel" id="details">
            <h2>Product details</h2>
            <p className="whitespace-pre-line">
              {product.description || product.name}
            </p>
            {product.gallery
              .filter((src) => src !== product.image)
              .slice(0, 3)
              .map((src) => (
                <Image
                  key={src}
                  src={src}
                  alt={product.name}
                  width={800}
                  height={800}
                  className="mx-auto mt-5 block h-auto w-auto max-w-full object-scale-down"
                  unoptimized
                  referrerPolicy="no-referrer"
                />
              ))}
          </section>
          <section className="purchase-panel" id="specs">
            <h2>Specifications</h2>
            <dl className="grid gap-5 sm:grid-cols-2">
              {Object.entries({
                "Product ID": product.id,
                Category: product.category,
                "Available sizes": product.sizes.join(", "),
                Colours: product.colors.join(", "),
              })
                .filter(([, v]) => v)
                .map(([k, v]) => (
                  <div key={k}>
                    <dt className="text-xs uppercase text-gray-500">{k}</dt>
                    <dd>{v}</dd>
                  </div>
                ))}
            </dl>
          </section>
          {related.length > 0 && (
            <section className="purchase-panel">
              <h2>Related products</h2>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
                {related.map((item) => (
                  <ProductCard key={item.id} product={item} />
                ))}
              </div>
            </section>
          )}
          <section className="purchase-panel" id="feedback">
            <h2>Customer feedback</h2>
            {product.rating > 0 ? (
              <p className="flex items-center gap-2">
                <Star fill="#f6b122" color="#f6b122" />
                <strong>{product.rating.toFixed(1)} / 5</strong>{" "}
                {product.reviews > 0 && (
                  <span>
                    ({product.reviews.toLocaleString("en-KE")} ratings)
                  </span>
                )}
              </p>
            ) : (
              <p>No ratings yet.</p>
            )}
          </section>
        </div>
      </div>

      <AnimatePresence>
        {lightboxOpen && photo ? (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-[100] bg-black/80 p-4"
            role="dialog"
            aria-modal="true"
            aria-label="Product image preview"
            onClick={() => setLightboxOpen(false)}
          >
            <div
              className="relative mx-auto h-full w-full max-w-5xl"
              onClick={(event) => event.stopPropagation()}
            >
              <button
                type="button"
                onClick={() => setLightboxOpen(false)}
                className="absolute right-0 top-0 z-[1] rounded-full bg-white/15 p-2 text-white"
                aria-label="Close image preview"
              >
                <X className="h-5 w-5" />
              </button>
              <div className="relative h-full w-full">
                <Image
                  src={photo}
                  alt={product.name}
                  fill
                  referrerPolicy="no-referrer"
                  unoptimized
                  className="object-scale-down object-center"
                />
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
