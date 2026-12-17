"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { Check, ChevronRight, ShieldCheck, ShoppingCart, Star, Truck, X } from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import KesPrice from "@/components/KesPrice";
import { useCart } from "@/contexts/CartContext";
import { MAX_LINE_QUANTITY } from "@/lib/dropship/limits";
import { canOptimizeRemoteImage } from "@/lib/image-hosts";
import { discountPercent, type Product } from "@/lib/dropship/catalog";
import { DELIVERY_WINDOW, SHOP_SHIPPING_KES } from "@/lib/dropship/shipping";
import { departmentForProduct, shopDepartmentPath } from "@/lib/dropship/shop-search";

export default function ProductClient({ product }: { product: Product }) {
  const router = useRouter();
  const { addToCart, cart } = useCart();
  const photos = [product.image, ...product.gallery].filter(Boolean);
  const [photo, setPhoto] = useState(photos[0] ?? "");
  const [qty, setQty] = useState(1);
  const [variant, setVariant] = useState<{ size: string; color: string }>({
    size: product.sizes[0] ?? "",
    color: product.colors[0] ?? "",
  });
  const [lightboxOpen, setLightboxOpen] = useState(false);

  const key = useMemo(() => `${product.id}::${variant.size ?? ""}::${variant.color ?? ""}`, [product.id, variant]);
  const alreadyInCart = cart.some((item) => item.key === key);
  const off = discountPercent(product.price, product.originalPrice);
  const optionsReady =
    (product.sizes.length === 0 || Boolean(variant.size)) && (product.colors.length === 0 || Boolean(variant.color));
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
    <div className="min-h-screen bg-white">
      <div className="container-custom py-6 md:py-10">
        <nav className="mb-5 flex flex-wrap items-center gap-1 text-xs font-semibold text-[#6B6B7A]">
          <Link href="/" className="hover:text-forest">
            Shop
          </Link>
          <ChevronRight className="h-3.5 w-3.5" />
          {department ? (
            <Link href={shopDepartmentPath(department)} className="hover:text-forest">
              {product.category}
            </Link>
          ) : (
            <span>{product.category || "Product"}</span>
          )}
          <ChevronRight className="h-3.5 w-3.5" />
          <span className="line-clamp-1 text-[#151321]">{product.name}</span>
        </nav>

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(245px,1fr)]">
          <section
            aria-label="Product and purchase options"
            className="grid min-w-0 gap-5 rounded-xl border border-[#E4E7EF] bg-white p-4 md:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] md:p-5"
          >
            <div className="min-w-0 overflow-hidden">
              <button
                type="button"
                onClick={() => photo && setLightboxOpen(true)}
                className="relative block aspect-square w-full cursor-zoom-in bg-white"
                aria-label="Open product image"
              >
                {photo ? (
                  <Image
                    src={photo}
                    alt={product.name}
                    fill
                    priority
                    sizes="(min-width: 1024px) 30vw, (min-width: 768px) 40vw, 100vw"
                    referrerPolicy="no-referrer"
                    unoptimized={!canOptimizeRemoteImage(photo)}
                    className="object-contain object-center p-4"
                  />
                ) : null}
              </button>
              {photos.length > 1 ? (
                <div className="flex gap-2 overflow-x-auto border-t border-[#E4E7EF] p-3">
                  {photos.map((src) => (
                    <button
                      key={src}
                      type="button"
                      onClick={() => setPhoto(src)}
                      className={`relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border ${
                        src === photo ? "border-[#2CBD71]" : "border-[#E4E7EF]"
                      }`}
                      aria-label="Show product photo"
                    >
                      <Image src={src} alt="" fill referrerPolicy="no-referrer" unoptimized={!canOptimizeRemoteImage(src)} className="object-contain object-center p-1" />
                    </button>
                  ))}
                </div>
              ) : null}
            </div>

            <div className="min-w-0 border-t border-[#E4E7EF] pt-4 md:border-l md:border-t-0 md:pl-5 md:pt-0">
              <p className="text-sm font-normal text-[#666666]">{product.category || "Shop"}</p>
              <h1 className="mt-2 text-xl font-normal leading-snug text-[#191919] md:text-2xl">{product.name}</h1>
              {product.rating > 0 || product.orders > 0 ? (
                <div className="mt-3 flex items-center gap-2 text-sm font-normal text-[#666666]">
                  {product.rating > 0 ? (
                    <span className="inline-flex items-center gap-1">
                      <Star className="h-3.5 w-3.5 fill-[#FFB400] text-[#FFB400]" />
                      {product.rating.toFixed(1)}
                    </span>
                  ) : null}
                  {product.orders > 0 ? <span className="text-[#191919]">{product.orders.toLocaleString("en-KE")} sold</span> : null}
                </div>
              ) : null}

              <div className="mt-4 flex flex-wrap items-baseline gap-2 border-t border-[#E4E7EF] pt-4">
                <KesPrice amount={product.price} currencyClass="text-base" amountClass="text-[28px]" />
                {product.originalPrice != null && product.originalPrice > product.price ? (
                  <p className="text-sm font-normal text-[#999999] line-through">
                    KSh{Math.round(product.originalPrice).toLocaleString("en-KE")}
                  </p>
                ) : null}
                {off ? <span className="text-sm font-normal text-[#F00633]">-{off}%</span> : null}
              </div>

              <div className="mt-6 space-y-4">
                {product.sizes.length > 0 ? (
                  <div>
                    <p className="text-sm font-normal text-[#191919]">Size</p>
                    <div className="mt-2 flex flex-wrap gap-2">
                      {product.sizes.map((size) => (
                        <button
                          key={size}
                          type="button"
                          onClick={() => setVariant((current) => ({ ...current, size }))}
                          className={`rounded-full px-3 py-1.5 text-sm font-normal ${
                            variant.size === size ? "bg-[#191919] text-white" : "bg-[#F6F7FB] text-[#191919] ring-1 ring-[#E4E7EF]"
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
                          onClick={() => setVariant((current) => ({ ...current, color }))}
                          className={`rounded-full px-3 py-1.5 text-sm font-normal ${
                            variant.color === color ? "bg-[#191919] text-white" : "bg-[#F6F7FB] text-[#191919] ring-1 ring-[#E4E7EF]"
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
                    <span className="min-w-8 text-center text-sm font-normal">{qty}</span>
                    <button
                      type="button"
                      className="px-3 py-1.5 text-lg"
                      onClick={() => setQty((value) => Math.min(MAX_LINE_QUANTITY, value + 1))}
                      aria-label="Increase quantity"
                    >
                      +
                    </button>
                  </div>
                </div>

                <div className="grid gap-2 pt-1">
                  <button
                    type="button"
                    disabled={!product.inStock || !optionsReady}
                    onClick={() => {
                      addToCart({
                        key,
                        id: product.id,
                        name: product.name,
                        price: product.price,
                        image: product.image,
                        category: product.category,
                        size: variant.size || null,
                        color: variant.color || null,
                        quantity: qty,
                      });
                      router.push("/cart");
                    }}
                    className={`inline-flex min-h-12 flex-1 items-center justify-center gap-2 rounded-full px-4 text-base font-medium text-white ${
                      product.inStock && optionsReady
                        ? alreadyInCart
                          ? "bg-[#2CBD71]"
                          : "bg-forest hover:bg-forest-dark"
                        : "cursor-not-allowed bg-[#E4E7EF] text-[#6B6B7A]"
                    }`}
                  >
                    {alreadyInCart ? <Check className="h-5 w-5" /> : <ShoppingCart className="h-5 w-5" />}
                    {alreadyInCart ? "Added to cart" : "Add to cart"}
                  </button>
                  <Link href="/cart" className="justify-self-center px-4 py-2 text-sm font-medium text-forest underline">
                    View cart
                  </Link>
                </div>
                {!product.inStock ? <p className="text-sm font-semibold text-amber-700">Out of stock</p> : null}
              </div>
            </div>
          </section>
          <aside className="min-w-0 rounded-2xl border border-[#E4E7EF] bg-white p-5">
            <h2 className="text-left text-lg font-bold">Delivery and payment</h2>
            <ul className="mt-6 space-y-3 border-t border-[#E4E7EF] pt-5 text-sm text-[#151321]">
              <li className="flex gap-2">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
                <span>
                  Estimated delivery to Kenya is <strong>{DELIVERY_WINDOW}</strong> depending on the type of order.{" "}
                  {product.source === "ebay" ? "Supplier shipping to Kenya is included. " : product.source === "aliexpress"
                    ? "We place this order with the supplier after you pay. "
                    : "This item ships from our own stock. "}
                  <Link href="/shipping" className="underline">Shipping information</Link>
                </span>
              </li>
              <li className="flex gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-forest" />
                <span>Pay by card or mobile money through Paystack. The charge is in Kenya shillings.</span>
              </li>
              <li>
                {SHOP_SHIPPING_KES > 0
                  ? `Delivery charged at checkout: KSh ${SHOP_SHIPPING_KES.toLocaleString("en-KE")}.`
                  : "No delivery fee is added at checkout."}
              </li>
              <li>
                <Link href="/contact" className="underline">
                  Ask us about delivery, import charges or returns before ordering
                </Link>
              </li>
            </ul>
          </aside>
        </div>
        {product.description ? (
          <section className="mt-4 rounded-2xl border border-[#E4E7EF] bg-white p-5">
            <h2 className="text-left text-lg font-bold">Product details</h2>
            <p className="mt-3 whitespace-pre-line break-words text-sm leading-relaxed text-[#6B6B7A]">{product.description}</p>
          </section>
        ) : null}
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
            <div className="relative mx-auto h-full w-full max-w-5xl" onClick={(event) => event.stopPropagation()}>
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
                  unoptimized={!canOptimizeRemoteImage(photo)}
                  className="object-contain object-center"
                />
              </div>
            </div>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
