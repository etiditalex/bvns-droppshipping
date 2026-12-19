"use client";
import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import Image from "next/image";
import { X } from "lucide-react";
import { type Product } from "@/lib/dropship/catalog";
import { productPath } from "@/lib/dropship/shop-search";
import { cutout } from "./banner-cutout";
import styles from "./ProductSpotlight.module.css";

const captions = ["Shop now", "Shop across borders", "Shipment made easy"];
const dismissal = "bvns:spotlight-closed";

export default function ProductSpotlight({
  products,
}: {
  products: Product[];
}) {
  const [shown, setShown] = useState(false);
  const [paused, setPaused] = useState(false);
  const [message, setMessage] = useState(false);
  const [step, setStep] = useState(0);
  const [failed, setFailed] = useState<string[]>([]);
  const [photo, setPhoto] = useState<{
    item: Product;
    src: string;
    caption: string;
  } | null>(null);
  const picks = useMemo(() => {
    const pool = products.filter(
      (p) =>
        p.inStock &&
        p.price > 0 &&
        p.image &&
        p.name &&
        !failed.includes(p.image),
    );
    const groups = new Map<string, Product[]>();
    for (const p of pool) {
      const group = groups.get(p.category) ?? [];
      group.push(p);
      groups.set(p.category, group);
    }
    return Array.from({ length: Math.min(12, pool.length) }, (_, i) =>
      Array.from(groups.values()).flatMap((list) => (list[i] ? [list[i]] : [])),
    )
      .flat()
      .slice(0, 12);
  }, [products, failed]);
  const next = picks.length ? picks[step % picks.length] : undefined;
  const source = next?.image;
  useEffect(() => {
    try {
      if (sessionStorage.getItem(dismissal)) return;
    } catch {}
    const timer = setTimeout(() => setShown(true), 1400);
    return () => clearTimeout(timer);
  }, []);
  useEffect(() => {
    if (
      !shown ||
      !photo ||
      photo.item.id !== next?.id ||
      paused ||
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const timer = setInterval(
      () => {
        if (document.hidden) return;
        if (message) setStep((n) => n + 1);
        setMessage(!message);
      },
      message ? 2000 : 4000,
    );
    return () => clearInterval(timer);
  }, [shown, photo, next, paused, message]);
  useEffect(() => {
    if (!shown || !source || !next) return;
    const item = next;
    const caption = captions[step % captions.length];
    const controller = new AbortController();
    async function prepare() {
      const images = new Set([item.image, ...(item.gallery ?? [])]);
      for (const url of Array.from(images).filter(Boolean).slice(0, 3)) {
        const src = await cutout(url, controller.signal).catch(() => null);
        if (controller.signal.aborted) return;
        if (src) {
          setPhoto({ item, caption, src });
          return;
        }
      }
      // Never display an unprocessed supplier photo on the red tile.
      setFailed((prev) => [...prev, item.image]);
    }
    void prepare();
    return () => controller.abort();
  }, [source, shown, next, step]);
  if (!shown || !next || !photo || failed.includes(photo.item.image))
    return null;
  const { item: product, caption } = photo;
  const showMessage = message || product.id !== next.id;
  return (
    <aside
      className={styles.card}
      aria-label="Featured product"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <Link
        href={productPath(product.id)}
        prefetch={false}
        className={styles.tile}
        aria-label={caption + " — " + product.name}
        title={product.name}
      >
        {showMessage ? (
          <span>{caption}</span>
        ) : (
          <Image
            key={product.id}
            src={photo.src}
            alt=""
            unoptimized
            width={96}
            height={84}
            onError={() => setFailed((prev) => [...prev, product.image])}
          />
        )}
      </Link>
      <button
        type="button"
        aria-label="Close featured product"
        onClick={() => {
          setShown(false);
          try {
            sessionStorage.setItem(dismissal, "1");
          } catch {}
        }}
      >
        <X size={19} strokeWidth={2.5} />
      </button>
    </aside>
  );
}
