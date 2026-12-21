"use client";

import { useRef, useState, useEffect, useLayoutEffect } from "react";
import { createPortal, flushSync } from "react-dom";
import ShopImage from "@/components/ShopImage";
import { ScanSearch, X } from "lucide-react";
import styles from "./ImageSearch.module.css";
import {
  closeMatches,
  decodePrint,
  missedSearch,
  visualDistance,
  visualPrint,
  type VisualPrint,
} from "@/lib/dropship/visual-match";

type Item = {
  id: number;
  name: string;
  image: string;
  price: number;
  rgb: string;
};
type Match = Item & { score: number };

function searchLabel(file: File) {
  return file.name
    .replace(/\.[^.]+$/, "")
    .replace(/[_-]+/g, " ")
    .trim();
}

/** Crop studio white so we compare the product, not the backdrop. */
function sampleProduct(canvas: HTMLCanvasElement): Uint8Array {
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  const { width, height } = canvas;
  const pixels = ctx.getImageData(0, 0, width, height).data;
  let x0 = width,
    y0 = height,
    x1 = 0,
    y1 = 0;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (pixels[i] > 246 && pixels[i + 1] > 246 && pixels[i + 2] > 246)
        continue;
      if (x < x0) x0 = x;
      if (y < y0) y0 = y;
      if (x > x1) x1 = x;
      if (y > y1) y1 = y;
    }
  }
  if (x1 <= x0 || y1 <= y0) {
    x0 = 0;
    y0 = 0;
    x1 = width - 1;
    y1 = height - 1;
  }
  const small = document.createElement("canvas");
  small.width = small.height = 12;
  const sample = small.getContext("2d");
  if (!sample) throw new Error("Canvas unavailable");
  sample.fillStyle = "white";
  sample.fillRect(0, 0, 12, 12);
  sample.imageSmoothingQuality = "high";
  sample.drawImage(canvas, x0, y0, x1 - x0 + 1, y1 - y0 + 1, 0, 0, 12, 12);
  return new Uint8Array(
    sample.getImageData(0, 0, 12, 12).data.filter((_, i) => i % 4 !== 3),
  );
}

export default function ImageSearch({ onOpen }: { onOpen: () => void }) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const request = useRef<AbortController | null>(null);
  const target = useRef<VisualPrint | null>(null);
  const label = useRef("");
  const [opened, setOpened] = useState(false);
  const [matches, setMatches] = useState<Match[]>([]);
  const [message, setMessage] = useState("");
  const [next, setNext] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

  const trigger = useRef<HTMLButtonElement>(null);
  const [dragging, setDragging] = useState(false);

  useLayoutEffect(() => {
    const panel = dialog.current,
      button = trigger.current;
    if (!opened || !panel || !button) return;
    function place() {
      if (!panel || !button) return;
      const r = button.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= innerHeight) {
        panel.close();
        return;
      }
      const center = r.left + r.width / 2;
      const left = Math.max(
        10,
        Math.min(
          center - panel.offsetWidth / 2,
          document.documentElement.clientWidth - panel.offsetWidth - 10,
        ),
      );
      panel.style.left = left + "px";
      panel.style.top = r.bottom + 10 + "px";
      panel.style.setProperty("--panel-top", panel.style.top);
      panel.style.setProperty("--pointer", center - left + "px");
    }
    place();
    panel.focus({ preventScroll: true });
    function outside(e: Event) {
      if (
        !panel?.contains(e.target as Node) &&
        !button?.contains(e.target as Node)
      )
        panel?.close();
    }
    function escape(e: KeyboardEvent) {
      if (e.key === "Escape") {
        panel?.close();
        button?.focus();
      }
    }
    document.addEventListener("pointerdown", outside);
    document.addEventListener("focusin", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("resize", place);
    window.addEventListener("scroll", place, true);
    return () => {
      request.current?.abort();
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("focusin", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("resize", place);
      window.removeEventListener("scroll", place, true);
    };
  }, [opened]);

  useEffect(() => {
    function paste(e: ClipboardEvent) {
      if (!opened && !trigger.current?.form?.contains(e.target as Node)) return;
      const file = Array.from(e.clipboardData?.files || []).find((f) =>
        f.type.startsWith("image/"),
      );
      if (!file) return;
      e.preventDefault();
      flushSync(() => {
        onOpen();
        setOpened(true);
      });
      void search(0, file);
    }
    document.addEventListener("paste", paste);
    return () => document.removeEventListener("paste", paste);
  });

  async function search(page: number, file?: File) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    const { signal } = controller;
    setBusy(true);
    setNext(null);
    setMessage("Finding similar products…");
    let ranked = file ? [] : matches;
    if (file) {
      setMatches([]);
      target.current = null;
      const canvas = preview.current!;
      canvas.hidden = true;
      try {
        if (
          !/^image\/(jpeg|png|webp|avif)$/i.test(file.type) ||
          file.size > 12 * 1024 * 1024
        )
          throw Error();
        const bitmap = await createImageBitmap(file);
        if (signal.aborted) {
          bitmap.close();
          return;
        }
        const scale = 240 / Math.max(bitmap.width, bitmap.height);
        canvas.width = Math.max(1, Math.round(bitmap.width * scale));
        canvas.height = Math.max(1, Math.round(bitmap.height * scale));
        const ctx = canvas.getContext("2d")!;
        ctx.fillStyle = "white";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.imageSmoothingQuality = "high";
        ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
        bitmap.close();
        canvas.hidden = false;
        label.current = searchLabel(file);
        target.current = visualPrint(sampleProduct(canvas));
      } catch {
        setMessage("Choose a readable JPG, PNG, WebP or AVIF up to 12 MB.");
        setBusy(false);
        return;
      }
    }
    try {
      const probe = target.current!;
      for (let i = 0; i < 6; i++, page++) {
        const response = await fetch("/api/catalog/visual?page=" + page, {
          signal,
        });
        if (!response.ok) throw Error();
        const { items, more }: { items: Item[]; more: boolean } =
          await response.json();
        if (signal.aborted) return;
        const scored = items.flatMap((item) => {
          try {
            return [
              {
                ...item,
                score: visualDistance(probe, decodePrint(item.rgb)),
              },
            ];
          } catch {
            return [];
          }
        });
        ranked = closeMatches(
          [...ranked, ...scored].filter(
            (m, index, all) => all.findIndex((x) => x.id === m.id) === index,
          ),
        );
        setMatches(ranked);
        setNext(more ? page + 1 : null);
        if (!more || ranked.length >= 12) break;
      }
      setMessage(
        ranked.length
          ? "Similar products in the shop"
          : missedSearch(label.current),
      );
    } catch {
      if (!signal.aborted) {
        setMessage("Couldn’t load product photos. Please try again.");
        setNext(page);
      }
    } finally {
      if (!signal.aborted) setBusy(false);
    }
  }
  return (
    <>
      <button
        type="button"
        ref={trigger}
        aria-expanded={opened}
        className={styles.trigger}
        title="Search by image"
        aria-label="Search by image"
        aria-haspopup="dialog"
        onClick={() => {
          if (opened) {
            dialog.current?.close();
            return;
          }
          onOpen();
          setOpened(true);
        }}
      >
        <ScanSearch size={26} strokeWidth={1.9} />
      </button>
      {opened &&
        createPortal(
          <dialog
            className={styles.panel}
            aria-label="Search by image"
            ref={dialog}
            open
            tabIndex={-1}
            onDrop={(e) => {
              e.preventDefault();
              setDragging(false);
              const file = e.dataTransfer.files[0];
              if (file) void search(0, file);
            }}
            onDragOver={(e) => {
              e.preventDefault();
              setDragging(true);
            }}
            onDragLeave={(e) => {
              if (!e.currentTarget.contains(e.relatedTarget as Node))
                setDragging(false);
            }}
            onClose={() => {
              request.current?.abort();
              setOpened(false);
              setDragging(false);

              setMatches([]);
              setMessage("");
              setNext(null);
              setBusy(false);
              label.current = "";
            }}
          >
            <div className={styles.body}>
              <header>
                <h2>Search by image</h2>
                <button
                  type="button"
                  aria-label="Close image search"
                  onClick={() => dialog.current?.close()}
                >
                  <X />
                </button>
              </header>

              <p>Find what you love on BVNS Kenya by using an image search.</p>
              <div className={styles.drop} data-dragging={dragging}>
                <svg
                  width="66"
                  height="49"
                  viewBox="0 0 66 49"
                  fill="none"
                  stroke="#dedede"
                  strokeWidth="4"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <rect x="3" y="3" width="60" height="42" rx="2" />
                  <circle cx="44" cy="16" r="5" />
                  <path d="M4 38L20 21L34 35L42 28L61 44" />
                </svg>
                Drag an image here<span>or</span>
                <label>
                  Upload a photo
                  <input
                    type="file"
                    accept="image/*"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) void search(0, file);
                    }}
                  />
                </label>
              </div>
              <p className={styles.tip}>
                *For a quick search hit{" "}
                {navigator.platform.includes("Mac") ? "⌘+V" : "CTRL+V"} to paste
                an image into the search box
              </p>
              <canvas hidden ref={preview} aria-label="Selected image" />
              <p role="status">{message}</p>
              <div className={styles.grid}>
                {matches.map((item) => (
                  <a key={item.id} href={"/product/" + item.id}>
                    <ShopImage
                      src={item.image}
                      alt=""
                      width={160}
                      height={160}
                      sizes="160px"
                      edge={320}
                    />
                    <span>{item.name}</span>
                    <strong>KSh {item.price.toLocaleString("en-KE")}</strong>
                  </a>
                ))}
              </div>
              {!busy && next !== null && matches.length > 0 && (
                <button
                  type="button"
                  className={styles.more}
                  onClick={() => search(next)}
                >
                  Search more products
                </button>
              )}
            </div>
          </dialog>,
          document.body,
        )}
    </>
  );
}
