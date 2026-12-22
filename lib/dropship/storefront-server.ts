import "server-only";
import { unstable_cache } from "next/cache";
import { adminClient } from "@/lib/supabase/admin";
import { publicClient } from "@/lib/supabase/public";
import { mapProductRow, PUBLIC_COLUMNS } from "./catalog";
import {
  defaults,
  valid,
  rank,
  classify,
  type Candidate,
  type Settings,
  type Metrics,
} from "./storefront";

export async function snapshot() {
  const admin = adminClient(),
    db = admin || publicClient();
  if (!db) throw Error("Catalogue unavailable");
  const [config, stats] = await Promise.all([
    admin?.from("storefront_settings").select("config").eq("id", 1).single(),
    admin?.rpc("bvns_storefront_metrics"),
  ]);
  if (config?.error && !["PGRST205", "42P01"].includes(config.error.code))
    throw Error("Could not read storefront preferences");
  const settings: Settings = valid(config?.data?.config)
    ? config?.data?.config
    : defaults;
  const metrics: Metrics = stats?.data || {};
  const rows: Candidate[] = [];
  const fields =
    "id,name,category,image_url,shop_price,rating,source" +
    (admin ? ",price_kes" : "");
  let after = 0;
  for (;;) {
    const { data, error } = await db
      .from("products")
      .select(fields)
      .eq("is_active", true)
      .eq("in_stock", true)
      .gt("shop_price", 0)
      .neq("image_url", "")
      .gt("id", after)
      .order("id")
      .limit(1000);
    if (error) throw Error(error.message);
    if (!data?.length) break;
    const batch = data as unknown as Candidate[];
    rows.push(...batch);
    after = batch[batch.length - 1].id;
    if (batch.length < 1000) break;
  }
  return {
    rows,
    settings,
    metrics,
    ready: !!config?.data && !stats?.error && !!admin,
  };
}
export const dayNumber = () => Math.floor((Date.now() + 10800000) / 86400000);
const ordered = unstable_cache(
  async (day: number) => {
    const { rows, settings, metrics } = await snapshot();
    const ids = rank(rows, settings, metrics, day);
    const lookup = new Map(rows.map((p) => [p.id, p]));
    const trend = (id: number) => {
      const m = metrics[id];
      return m ? m.views + 2 * m.clicks + 5 * m.carts + 15 * m.sales : 0;
    };
    return {
      ids,
      pins: settings.pins,
      groups: ids.map((id) => {
        const p = lookup.get(id)!;
        return classify(p.name, p.category);
      }),
      budget: ids.filter((id) => lookup.get(id)!.shop_price < 1000),
      trending: ids
        .filter((id) => trend(id) > 0)
        .sort((a, b) => trend(b) - trend(a))
        .slice(0, 100),
    };
  },
  ["bvns-storefront-v1"],
  { tags: ["storefront"], revalidate: 300 },
);
export const collections = [
  "new",
  "trending",
  "gadgets",
  "fashion",
  "home",
  "beauty",
  "budget",
];
export async function storefrontPage(
  offset: number,
  limit: number,
  view: string,
) {
  const db = publicClient();
  if (!db) return { products: [], next: null };
  const data = await ordered(dayNumber());
  const group = ["gadgets", "fashion", "home", "beauty"].indexOf(view);
  const ids =
    group >= 0
      ? data.ids.filter((_, i) => data.groups[i] === group)
      : view === "new"
        ? [...data.ids].sort((a, b) => b - a)
        : view === "trending"
          ? data.trending
          : view === "budget"
            ? data.budget
            : data.ids;
  const products: ReturnType<typeof mapProductRow>[] = [];
  for (
    let attempts = 0;
    attempts < 4 && products.length < limit && offset < ids.length;
    attempts++
  ) {
    const wanted = ids.slice(offset, offset + limit - products.length);
    let q = db
      .from("products")
      .select(PUBLIC_COLUMNS)
      .in("id", wanted)
      .eq("is_active", true)
      .eq("in_stock", true)
      .gt("shop_price", 0)
      .neq("image_url", "");
    if (view === "budget") q = q.lt("shop_price", 1000);
    const { data: rows, error } = await q;
    if (error) throw Error(error.message);
    const map = new Map(
      (rows || []).map((row) => [Number(row.id), mapProductRow(row)]),
    );
    for (const id of wanted) {
      const p = map.get(id);
      if (p) products.push(p);
    }
    offset += wanted.length;
  }
  return {
    products,
    next: offset < ids.length ? offset : null,
    pins: data.pins.filter((id) => products.some((p) => p.id === id)),
    hasTrends: data.trending.length > 0,
  };
}
