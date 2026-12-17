"use client";
import { useEffect, useState } from "react";
import { Pause, Play } from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import styles from "./DecemberBanners.module.css";

const slides = [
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
export default function DecemberBanners() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setPaused(motion.matches);
    update();
    motion.addEventListener("change", update);
    return () => motion.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (paused || hover || focused) return;
    const timer = setInterval(() => {
      if (!document.hidden) setIndex((i) => (i + 1) % slides.length);
    }, 6000);
    return () => clearInterval(timer);
  }, [paused, hover, focused]);
  return (
    <section
      className={styles.wrap}
      aria-label="December collections"
      aria-roledescription="carousel"
      onMouseEnter={() => setHover(true)}
      onMouseLeave={() => setHover(false)}
    >
      <div className={styles.stage}>
        {slides.map(([title, tag, desc, q], i) => (
          <Link
            prefetch={false}
            className={styles.slide}
            data-active={i === index}
            aria-hidden={i !== index}
            tabIndex={i === index ? 0 : -1}
            key={title}
            href={"/?q=" + encodeURIComponent(q)}
            onFocus={() => setFocused(true)}
            onBlur={() => setFocused(false)}
          >
            <div className={styles.art}>
              <Image
                src={"/december/" + i + ".webp"}
                alt=""
                width={627}
                height={627}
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
              <b>★</b>
            </div>
            <span className={styles.stars} aria-hidden>
              ✦
            </span>
            <div className={styles.copy}>
              <strong>Hello December</strong>
              <small>BVNS &nbsp; / &nbsp; KENYA</small>
              <h2>{title}</h2>
              <b>{tag}</b>
              <p>{desc}</p>
              <span>Shop now &nbsp; →</span>
            </div>
          </Link>
        ))}
      </div>
      <div className={styles.controls}>
        {slides.map(([name], i) => (
          <button
            type="button"
            key={name}
            aria-label={"Show " + name}
            aria-pressed={i === index}
            onClick={() => {
              setIndex(i);
              setPaused(true);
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
