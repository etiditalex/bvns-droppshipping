import { getImageProps } from "next/image";
import { canOptimizeRemoteImage, displayImage } from "@/lib/image-hosts";

// Only clear pixels connected to the outside. White details inside an
// outlined product (laces, screens and lettering) retain their colour.
export function isolate(data: Uint8ClampedArray, w: number, h: number) {
  const n = w * h;
  const queue = new Int32Array(n);
  const seen = new Uint8Array(n);
  const edges: number[] = [];
  for (let x = 0; x < w; x++) edges.push(x, n - w + x);
  for (let y = 1; y < h - 1; y++) edges.push(y * w, y * w + w - 1);
  const transparent =
    edges.filter((i) => data[i * 4 + 3] < 16).length > edges.length * 0.8;
  const sample = edges.filter((i) => data[i * 4 + 3] > 245);
  const median = (ch: number) =>
    sample.map((i) => data[i * 4 + ch]).sort((a, b) => a - b)[
      Math.floor(sample.length / 2)
    ];
  const r = median(0),
    g = median(1),
    b = median(2);
  if (
    !transparent &&
    (!sample.length ||
      Math.min(r, g, b) < 175 ||
      Math.max(r, g, b) - Math.min(r, g, b) > 40)
  )
    return null;
  let tail = 0;
  function add(i: number) {
    if (seen[i]) return;
    seen[i] = 1;
    const j = i * 4;
    if (data[j + 3] > 15) {
      if (transparent) return;
      const diff = Math.max(
        Math.abs(data[j] - r),
        Math.abs(data[j + 1] - g),
        Math.abs(data[j + 2] - b),
      );
      if (diff > 22) return;
      data[j + 3] = Math.round((255 * Math.max(0, diff - 12)) / 10);
    } else data[j + 3] = 0;
    queue[tail++] = i;
  }
  edges.forEach(add);
  if (tail < edges.length * 0.82) return null;
  for (let k = 0; k < tail; k++) {
    const i = queue[k];
    if (i % w) add(i - 1);
    if (i % w !== w - 1) add(i + 1);
    if (i >= w) add(i - w);
    if (i < n - w) add(i + w);
  }
  let left = w,
    top = h,
    right = 0,
    bottom = 0,
    solid = 0;
  for (let i = 0; i < n; i++) {
    if (data[i * 4 + 3] < 128) continue;
    solid++;
    const x = i % w,
      y = Math.floor(i / w);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  if (solid < n * 0.045 || solid > n * 0.89) return null;
  return { left, top, width: right - left + 1, height: bottom - top + 1 };
}

export async function cutout(src: string, signal: AbortSignal) {
  const photo = new Image();
  photo.crossOrigin = "anonymous";
  photo.referrerPolicy = "no-referrer";
  const sized = displayImage(src, 800);
  photo.src = canOptimizeRemoteImage(sized)
    ? getImageProps({ src: sized, width: 384, height: 384, alt: "" }).props.src
    : sized;
  const cancel = () => photo.removeAttribute("src");
  signal.addEventListener("abort", cancel, { once: true });
  try {
    await photo.decode();
    signal.throwIfAborted();
    const scale = Math.min(
      1,
      800 / Math.max(photo.naturalWidth, photo.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    const w = (canvas.width = Math.round(photo.naturalWidth * scale));
    const h = (canvas.height = Math.round(photo.naturalHeight * scale));
    if (Math.min(w, h) < 80) return null;
    const ctx = canvas.getContext("2d")!;
    ctx.drawImage(photo, 0, 0, w, h);
    const pixels = ctx.getImageData(0, 0, w, h);
    const bounds = isolate(pixels.data, w, h);
    if (!bounds) return null;
    canvas.width = bounds.width;
    canvas.height = bounds.height;
    ctx.putImageData(pixels, -bounds.left, -bounds.top);
    return canvas.toDataURL("image/webp", 0.94);
  } finally {
    signal.removeEventListener("abort", cancel);
  }
}
