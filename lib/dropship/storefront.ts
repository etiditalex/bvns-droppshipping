export const groups = [
  "Gadgets",
  "Fashion",
  "Home",
  "Beauty",
  "Discoveries",
  "Accessories",
  "Automotive",
  "Kids",
  "TVs",
] as const;
export const prices = [
  "Under 1,000",
  "1,000–3,000",
  "3,001–5,000",
  "5,001–15,000",
  "Over 15,000",
];
export type Settings = {
  weights: number[];
  bands: number[];
  pins: number[];
  exclude: number[];
  rotate: boolean;
  behavior: boolean;
};
export const defaults: Settings = {
  weights: [20, 20, 15, 15, 10, 8, 5, 4, 3],
  bands: [30, 35, 15, 12, 8],
  pins: [],
  exclude: [],
  rotate: true,
  behavior: true,
};
export function valid(s: Settings) {
  const weights = (v: number[], n: number) =>
    Array.isArray(v) &&
    v.length === n &&
    v.every((x) => Number.isInteger(x) && x >= 0 && x <= 100) &&
    v.reduce((a, b) => a + b, 0) === 100;
  const ids = (v: number[], n: number) =>
    Array.isArray(v) &&
    v.length <= n &&
    v.every((x) => Number.isSafeInteger(x) && x > 0) &&
    new Set(v).size === v.length;
  return (
    !!s &&
    weights(s.weights, groups.length) &&
    weights(s.bands, prices.length) &&
    ids(s.pins, 6) &&
    ids(s.exclude, 500) &&
    !s.pins.some((id) => s.exclude.includes(id)) &&
    typeof s.rotate === "boolean" &&
    typeof s.behavior === "boolean"
  );
}
export type Candidate = {
  id: number;
  name: string;
  category: string;
  image_url: string;
  shop_price: number;
  rating: number;
  price_kes?: number;
  source: string;
};
export type Stats = {
  views: number;
  clicks: number;
  carts: number;
  sales: number;
  broken: number;
};
export type Metrics = Record<string, Stats>;
export function classify(name: string, category: string) {
  const s = name + " " + category;
  if (
    /\b(televisions?|smarttv|tvs?)\b/i.test(name) &&
    !/\b(remote|mount|bracket|stick|box|antenna|stand|cable)\b/i.test(name)
  )
    return 8;
  if (/\b(baby|kids?|infant|children|toddler|toys?)\b/i.test(s)) return 7;
  if (/\b(automotive|automobile|car|vehicle|motorcycle|dashboard)\b/i.test(s))
    return 6;
  if (
    /\b(makeup|beauty|cosmetic\w*|hair|nail\w*|skincare|lipstick|lashes)\b/i.test(
      s,
    )
  )
    return 3;
  if (
    /\b(bags?|handbags?|backpacks?|jewell?ry|purse|wallets?|watch\w*|sunglasses|luggage|necklace|earrings?)\b/i.test(
      s,
    )
  )
    return 5;
  if (
    /\b(fashion|shoes?|apparel|clothing|clothes|dress\w*|boots?|shirts?|sneakers?|sandals?|trousers|jeans|slippers|hoodies?)\b/i.test(
      s,
    )
  )
    return 1;
  if (
    /\b(home|kitchen|bedding|garden|blender|kettle|organizer|cooking|utensils|towels?|furniture|lamps?|juicer|cleaning|decor)\b/i.test(
      s,
    )
  )
    return 2;
  if (
    /\b(electronic\w*|phones?|smartphone\w*|laptops?|computers?|cameras?|earbuds?|earphones?|headphones?|chargers?|speakers?|usb|bluetooth|tablet\w*|gadgets?)\b/i.test(
      s,
    )
  )
    return 0;
  return 4;
}
export function band(p: number) {
  return p < 1000 ? 0 : p <= 3000 ? 1 : p <= 5000 ? 2 : p <= 15000 ? 3 : 4;
}
export function rank(
  rows: Candidate[],
  settings: Settings,
  metrics: Metrics,
  day: number,
) {
  const excluded = new Set(settings.exclude),
    byId = new Map<number, Candidate>();
  const bins = Array.from(
    { length: groups.length * prices.length },
    () => [] as { p: Candidate; score: number }[],
  );
  const newest = Math.max(0, ...rows.slice(-100).map((p) => p.id));
  for (const p of rows) {
    if (
      !p.name.trim() ||
      !(p.shop_price > 0) ||
      !/^https?:\/\/[^\s/]+\/\S+|^\/[^/]\S*/i.test(p.image_url) ||
      excluded.has(p.id) ||
      metrics[p.id]?.broken >= 3
    )
      continue;
    const m = metrics[p.id];
    const popularity =
      settings.behavior && m
        ? Math.min(
            4,
            Math.log1p(m.views + m.clicks * 2 + m.carts * 5 + m.sales * 15),
          )
        : 0;
    const margin =
      p.source !== "catalog" && p.price_kes
        ? Math.max(0, Math.min(1, (p.shop_price - p.price_kes) / p.shop_price))
        : 0;
    let seed =
      Math.imul(p.id, 2654435761) ^
      (settings.rotate ? Math.imul(day, 2246822519) : 0);
    seed = Math.imul(seed ^ (seed >>> 16), 0x45d9f3b);
    const score =
      ((seed >>> 0) / 4294967296) * 3 +
      margin * 2 +
      popularity +
      (p.rating || 0) / 5 +
      (p.id > newest - 100 ? 0.5 : 0);
    byId.set(p.id, p);
    bins[classify(p.name, p.category) * 5 + band(p.shop_price)].push({
      p,
      score,
    });
  }
  const result: number[] = [],
    used = new Set<number>(),
    pictures = new Set<string>(),
    names = new Set<string>(),
    gc = groups.map(() => 0),
    bc = prices.map(() => 0),
    recent: number[] = [];
  function take(p: Candidate) {
    const g = classify(p.name, p.category);
    gc[g]++;
    bc[band(p.shop_price)]++;
    recent.push(g);
    used.add(p.id);
    pictures.add(p.image_url);
    names.add(p.name.trim().toLowerCase());
    result.push(p.id);
  }
  for (const id of settings.pins) {
    const p = byId.get(id);
    if (p) take(p);
  }
  for (const b of bins) b.sort((a, b) => a.score - b.score || b.p.id - a.p.id);
  const repeats: number[] = [];
  while (result.length < byId.size) {
    let best = -Infinity,
      idx = -1;
    for (let i = 0; i < bins.length; i++) {
      const b = bins[i];
      while (b.length) {
        const { p } = b[b.length - 1];
        if (used.has(p.id)) {
          b.pop();
          continue;
        }
        if (
          pictures.has(p.image_url) ||
          names.has(p.name.trim().toLowerCase())
        ) {
          repeats.push(p.id);
          b.pop();
          continue;
        }
        break;
      }
      if (!b.length) continue;
      const g = Math.floor(i / 5),
        k = i % 5,
        n = result.length + 1;
      const score =
        Math.min(2, (settings.weights[g] * n) / 100 - gc[g]) +
        Math.min(2, (settings.bands[k] * n) / 100 - bc[k]) -
        (recent.at(-1) === g ? 3 : recent.slice(-3).includes(g) ? 0.55 : 0) +
        b[b.length - 1].score * 0.085;
      if (score > best) {
        best = score;
        idx = i;
      }
    }
    if (idx < 0) break;
    take(bins[idx].pop()!.p);
  }
  return result.concat(repeats);
}
