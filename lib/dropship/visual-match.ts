/** 12×12 sRGB fingerprint compared by layout first, then colour. */
export const VISUAL_SIZE = 12;
export const VISUAL_BYTES = VISUAL_SIZE * VISUAL_SIZE * 3;
/** Distances above this are “not the same kind of product”. */
export const MAX_CLOSE = 0.78;

export type VisualPrint = {
  rgb: Uint8Array;
  luma: Float64Array;
  histogram: number[];
  edge: number;
};

export function visualPrint(rgb: Uint8Array): VisualPrint {
  if (rgb.length !== VISUAL_BYTES) throw new Error("Need a 12×12 photo print");
  const luma = new Float64Array(144);
  const histogram = new Array<number>(64).fill(0);
  let edge = 0;
  for (let p = 0; p < 144; p++) {
    const r = rgb[p * 3];
    const g = rgb[p * 3 + 1];
    const b = rgb[p * 3 + 2];
    luma[p] = 0.299 * r + 0.587 * g + 0.114 * b;
    histogram[(r >> 6) * 16 + (g >> 6) * 4 + (b >> 6)]++;
  }
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 12; x++) {
      const i = y * 12 + x;
      if (x < 11) edge += Math.abs(luma[i] - luma[i + 1]);
      if (y < 11) edge += Math.abs(luma[i] - luma[i + 12]);
    }
  }
  return { rgb, luma, histogram, edge };
}

export function visualDistance(a: VisualPrint, b: VisualPrint): number {
  let layout = 0;
  let colour = 0;
  for (let i = 0; i < 144; i++) {
    layout += Math.abs(a.luma[i] - b.luma[i]);
    colour +=
      Math.abs(a.rgb[i * 3] - b.rgb[i * 3]) +
      Math.abs(a.rgb[i * 3 + 1] - b.rgb[i * 3 + 1]) +
      Math.abs(a.rgb[i * 3 + 2] - b.rgb[i * 3 + 2]);
  }
  let hist = 0;
  for (let i = 0; i < 64; i++) hist += Math.abs(a.histogram[i] - b.histogram[i]);
  return (
    (layout / 36720) * 1.85 +
    (colour / 110160) * 0.4 +
    (hist / 288) * 0.3 +
    (Math.abs(a.edge - b.edge) / 67320) * 0.95
  );
}

export function decodePrint(base64: string): VisualPrint {
  const binary = atob(base64);
  const rgb = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) rgb[i] = binary.charCodeAt(i);
  return visualPrint(rgb);
}

export function closeMatches<T extends { score: number }>(
  ranked: T[],
  limit = 12,
): T[] {
  const sorted = ranked.slice().sort((a, b) => a.score - b.score);
  const best = sorted[0];
  if (!best || best.score > MAX_CLOSE) return [];
  const cap = Math.min(MAX_CLOSE, best.score * 1.35 + 0.07);
  return sorted.filter((item) => item.score <= cap).slice(0, limit);
}

export function missedSearch(label: string): string {
  return `Sorry, your search "${label}" did not match any products. Please try again`;
}
