"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import { Pause, Play } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import styles from "./DecemberBanners.module.css";

import { formatKes, type Product } from "@/lib/dropship/catalog";
import { productPath } from "@/lib/dropship/shop-search";
import { cutout } from "./banner-cutout";

const campaigns = [
  [
    "Duvets & Bed Sheets",
    "Cosy nights in",
    "Layer up with soft bedding for the holidays.",
    "duvet",
  ],
  [
    "Headphones & Audio",
    "Turn up the music",
    "From solo listening to festive get-togethers.",
    "headphones",
  ],
  [
    "Everyday Sneakers",
    "Step into December",
    "Fresh pairs for your holiday plans.",
    "sneakers",
  ],
  [
    "Kitchen Appliances",
    "Festive cooking",
    "Make room for air fryers, kettles and more.",
    "air fryer",
  ],
];

const featured = [
  /\b(?:tv|tvs|televisions?|smarttv)\b/i,
  /\b(?:shoes?|sneakers?|trainers?|loafers?|boots?|sandals?)\b/i,
];
function groupProducts(products: Product[]) {
  const groups = new Map<string, Product[]>([
    ["TV", []],
    ["Shoes", []],
  ]);
  for (const p of products) {
    if (!p.inStock || !p.image || !p.name.trim() || !(p.price > 0)) continue;
    const tv =
      featured[0].test(p.name) &&
      !/\b(remote|mount|bracket|stand|box|stick|cable|antenna|adapter|cover|backlight)\b/i.test(
        p.name,
      );
    const shoe =
      featured[1].test(p.name) &&
      !/\b(rack|organizer|cleaner|bag|laces|insole)\b/i.test(p.name);
    const key = tv ? "TV" : shoe ? "Shoes" : "category:" + p.category;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(p);
  }
  return [...groups.values()].filter((g) => g.length);
}

export default function DecemberBanners({ products }: { products: Product[] }) {
  const [photos, setPhotos] = useState<Map<number, string>>(() => new Map());
  useEffect(() => {
    const controller = new AbortController();
    const groups = groupProducts(products);
    async function prepare() {
      let attempts = 0;
      const ready = new Map<number, string>();
      for (
        let offset = 0;
        offset < 3 && ready.size < 8 && attempts < 16;
        offset++
      ) {
        for (const group of groups) {
          if (controller.signal.aborted || ready.size >= 8 || attempts >= 16)
            break;
          const item = group[offset];
          if (!item) continue;
          for (const src of Array.from(
            new Set([item.image, ...(item.gallery || [])]),
          ).slice(0, 2)) {
            if (controller.signal.aborted || attempts >= 16) break;
            attempts++;
            const image = await cutout(src, controller.signal).catch(
              () => null,
            );
            if (controller.signal.aborted) return;
            if (image) {
              ready.set(item.id, image);
              setPhotos(new Map(ready));
              break;
            }
          }
        }
      }
    }
    void prepare();
    return () => controller.abort();
  }, [products]);
  const groups = useMemo(
    () => groupProducts(products.filter((p) => photos.has(p.id))),
    [products, photos],
  );
  const [position, setPosition] = useState(0);
  const [backward, setBackward] = useState(false);
  const [paused, setPaused] = useState(false);
  const [focused, setFocused] = useState(false);
  const start = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const count = campaigns.length + Math.min(4, groups.length);
  const index = position % count;
  const round = Math.floor(position / count);
  const featuredGroups = groups.slice(0, 2);
  const others = groups.slice(2);
  const selected = [
    ...featuredGroups,
    ...Array.from(
      { length: Math.min(2, others.length) },
      (_, i) => others[(round * 2 + i) % others.length],
    ),
  ];
  const slides = campaigns.flatMap(([title, tag, desc, q], i) => {
    const base = {
      title,
      tag,
      desc,
      src: "/december/" + i + ".webp",
      href: "/?q=" + encodeURIComponent(q),
      live: false,
    };
    const group = selected[i];
    if (!group) return [base];
    const p = group[round % group.length];
    return [
      base,
      {
        title: p.name,
        tag: formatKes(p.price),
        desc: p.category,
        src: photos.get(p.id)!,
        href: productPath(p.id),
        live: true,
      },
    ];
  });
  function move(delta: number) {
    setBackward(delta < 0);
    setPosition((n) => (n + delta < 0 ? count - 1 : n + delta));
  }
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPaused(motion.matches);
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (paused || focused) return;
    const timer = setInterval(() => {
      if (!document.hidden && !start.current) {
        setBackward(false);
        setPosition((n) => n + 1);
      }
    }, 5000);
    return () => clearInterval(timer);
  }, [paused, focused, position]);
  return (
    <section
      className={styles.wrap}
      aria-label="December collections"
      aria-roledescription="carousel"
    >
      <div
        className={styles.stage}
        data-backward={backward}
        onTouchStart={(e) => {
          const touch = e.touches[0];
          swiped.current = false;
          start.current =
            e.touches.length === 1
              ? { x: touch.clientX, y: touch.clientY }
              : null;
        }}
        onTouchCancel={() => {
          start.current = null;
        }}
        onTouchEnd={(e) => {
          const point = start.current;
          start.current = null;
          if (!point) return;
          const dx = e.changedTouches[0].clientX - point.x,
            dy = e.changedTouches[0].clientY - point.y;
          if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.4) {
            swiped.current = true;
            move(dx < 0 ? 1 : -1);
          }
        }}
        onClickCapture={(e) => {
          if (swiped.current && e.detail) {
            e.preventDefault();
            e.stopPropagation();
            swiped.current = false;
          }
        }}
        onPointerDown={() => {
          swiped.current = false;
        }}
      >
        {slides.map(({ title, tag, desc, src, href, live }, i) => (
          <Link
            prefetch={false}
            className={styles.slide}
            data-live={live}
            data-active={i === index}
            aria-hidden={i !== index}
            tabIndex={i === index ? 0 : -1}
            key={href}
            href={href}
            onFocus={(e) =>
              setFocused(e.currentTarget.matches(":focus-visible"))
            }
            onBlur={() => setFocused(false)}
          >
            <div className={styles.art}>
              <Image
                src={src}
                alt=""
                width={627}
                height={627}
                sizes="(max-width:720px) 48vw, 420px"
                referrerPolicy="no-referrer"
                unoptimized
                priority={i === 0}
              />
            </div>
            <div className={styles.flags} aria-hidden>
              {Array.from({ length: 10 }, (_, j) => (
                <i key={j} />
              ))}
            </div>
            <div className={styles.tree} aria-hidden>
              <i />
              <i />
              <i />
              <i />
              <b>&#9733;</b>
            </div>
            <span className={styles.stars} aria-hidden>
              &#10022;
            </span>
            <div className={styles.copy}>
              <strong>Hello December</strong>
              <small>BVNS &nbsp; / &nbsp; KENYA</small>
              <h2>{title}</h2>
              <b>{tag}</b>
              <p>{desc}</p>
              <span>Shop now &nbsp; &rarr;</span>
            </div>
          </Link>
        ))}
      </div>
      <div className={styles.controls}>
        {slides.map(({ title: name, href }, i) => (
          <button
            type="button"
            key={href}
            aria-label={"Show " + name}
            aria-pressed={i === index}
            onClick={() => {
              move(i - index);
            }}
          >
            <i />
          </button>
        ))}
        <button
          type="button"
          aria-label={paused ? "Play banners" : "Pause banners"}
          onClick={() => setPaused(!paused)}
        >
          {paused ? <Play size={15} /> : <Pause size={15} />}
        </button>
      </div>
    </section>
  );
}
