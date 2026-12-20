"use client";

import { useRef, useState } from "react";
import { createPortal } from "react-dom";
import Image from "next/image";
import { Camera, ImagePlus, ScanSearch, X } from "lucide-react";
import styles from "./ImageSearch.module.css";

type Item = {
  id: number;
  name: string;
  image: string;
  price: number;
  rgb: string;
};
type Match = Item & { score: number };

// Combine spatial colour differences with a position-independent colour histogram.
function features(rgb: Uint8Array) {
  const histogram = new Array<number>(64).fill(0);
  for (let i = 0; i < rgb.length; i += 3) {
    histogram[(rgb[i] >> 6) * 16 + (rgb[i + 1] >> 6) * 4 + (rgb[i + 2] >> 6)]++;
  }
  return { rgb, histogram };
}
function distance(
  a: ReturnType<typeof features>,
  b: ReturnType<typeof features>,
) {
  const spatial = a.rgb.reduce((sum, v, i) => sum + Math.abs(v - b.rgb[i]), 0);
  const colors = a.histogram.reduce(
    (sum, v, i) => sum + Math.abs(v - b.histogram[i]),
    0,
  );
  return spatial / (432 * 255) + colors / 720;
}

export default function ImageSearch({ onOpen }: { onOpen: () => void }) {
  const dialog = useRef<HTMLDialogElement | null>(null);
  const preview = useRef<HTMLCanvasElement>(null);
  const request = useRef<AbortController | null>(null);
  const target = useRef<ReturnType<typeof features> | null>(null);
  const [opened, setOpened] = useState(false);
  const [matches, setMatches] = useState<Match[]>([]);
  const [message, setMessage] = useState("");
  const [next, setNext] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);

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
        const small = document.createElement("canvas");
        small.width = small.height = 12;
        const sample = small.getContext("2d")!;
        sample.imageSmoothingQuality = "high";
        sample.drawImage(canvas, 0, 0, 12, 12);
        target.current = features(
          new Uint8Array(
            sample
              .getImageData(0, 0, 12, 12)
              .data.filter((_, i) => i % 4 !== 3),
          ),
        );
      } catch {
        setMessage("Choose a readable JPG, PNG, WebP or AVIF up to 12 MB.");
        setBusy(false);
        return;
      }
    }
    try {
      for (let i = 0; i < 3; i++, page++) {
        const response = await fetch("/api/catalog/visual?page=" + page, {
          signal,
        });
        if (!response.ok) throw Error();
        const { items, more }: { items: Item[]; more: boolean } =
          await response.json();
        if (signal.aborted) return;
        const scored = items.map((item) => ({
          ...item,
          score: distance(
            target.current!,
            features(Uint8Array.from(atob(item.rgb), (c) => c.charCodeAt(0))),
          ),
        }));
        ranked = [...ranked, ...scored]
          .sort((a, b) => a.score - b.score)
          .filter(
            (m, index, all) => all.findIndex((x) => x.id === m.id) === index,
          )
          .slice(0, 12);
        setMatches(ranked);
        setNext(more ? page + 1 : null);
        if (!more) break;
      }
      setMessage(
        ranked.length
          ? "Closest visual matches"
          : "No comparable photos found. Try searching by name.",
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
        className={styles.trigger}
        title="Search by image"
        aria-label="Search by image"
        aria-haspopup="dialog"
        onClick={() => {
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
            ref={(node) => {
              dialog.current = node;
              if (node && !node.open) node.showModal();
            }}
            onClose={() => {
              request.current?.abort();
              setOpened(false);
              setMatches([]);
              setMessage("");
              setNext(null);
              setBusy(false);
            }}
          >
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
            <p>
              Use a clear photo of one product. Your photo stays on this device.
            </p>
            <div className={styles.actions}>
              {[false, true].map((camera) => (
                <label key={String(camera)}>
                  {camera ? <Camera size={19} /> : <ImagePlus size={19} />}
                  {camera ? "Take photo" : "Choose image"}
                  <input
                    type="file"
                    accept={
                      camera
                        ? "image/*"
                        : "image/jpeg,image/png,image/webp,image/avif"
                    }
                    capture={camera ? "environment" : undefined}
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (file) void search(0, file);
                    }}
                  />
                </label>
              ))}
            </div>
            <canvas hidden ref={preview} aria-label="Selected image" />
            <p role="status">{message}</p>
            <div className={styles.grid}>
              {matches.map((item) => (
                <a key={item.id} href={"/product/" + item.id}>
                  <Image
                    src={item.image}
                    alt=""
                    width={160}
                    height={160}
                    unoptimized
                  />
                  <span>{item.name}</span>
                  <strong>KSh {item.price.toLocaleString("en-KE")}</strong>
                </a>
              ))}
            </div>
            {!busy && next !== null && (
              <button
                type="button"
                className={styles.more}
                onClick={() => search(next)}
              >
                Search more products
              </button>
            )}
          </dialog>,
          document.body,
        )}
    </>
  );
}

