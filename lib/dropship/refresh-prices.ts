import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { refreshShop } from "@/lib/shop-cache";
import { aliQuotes } from "./aliexpress";
import { ebayRefreshPrice } from "./ebay";
import { canCharge } from "./supplier-policy";

export async function checkPrices(
  db: SupabaseClient,
  rows: Record<string, unknown>[],
  scheduled: boolean,
  quantities = new Map<number, number>(),
) {
  const stamp = new Date().toISOString();
  const key = (r: Record<string, unknown>) => String(r.source_product_id ?? "");
  const ids = rows.filter((r) => r.source === "aliexpress").map(key);
  const prices = await aliQuotes(ids).catch(() => new Map<string, number>());
  const held = new Set(
    (process.env.ALIEXPRESS_PRICE_HOLDS ?? "").split(",").map((x) => x.trim()),
  );
  let changed = 0,
    blocked = 0,
    errors = 0;
  await Promise.all(
    rows.map(async (r) => {
      try {
        const id = key(r);
        const ali = r.source === "aliexpress";
        const quote = ali
          ? (prices.get(id) ?? null)
          : await ebayRefreshPrice(id, quantities.get(Number(r.id)) ?? 1).catch(() => null);
        const saved = Number(r.price_kes);
        const patch: Record<string, unknown> = {};
        if (scheduled) patch.supplier_attempt_at = stamp;
        if (ali && held.has(id)) {
          blocked++;
        } else if (quote === null) {
          blocked++;
        } else {
          if (!canCharge(saved, Number(r.shop_price ?? saved), quote))
            blocked++;
          if (scheduled) patch.supplier_checked_at = stamp;
          if (quote !== saved) {
            patch.price_kes = quote;
            if (Number(r.original_price_kes) <= quote)
              patch.original_price_kes = null;
          }
        }
        if (!Object.keys(patch).length) return;
        const { data, error } = await db
          .from("products")
          .update(patch)
          .eq("id", Number(r.id))
          .eq("source", String(r.source))
          .eq("source_product_id", id)
          .eq("price_kes", saved)
          .select("id")
          .maybeSingle();
        if (error || !data) {
          errors++;
          return;
        }
        if (patch.price_kes !== undefined) changed++;
      } catch {
        errors++;
      }
    }),
  );
  if (changed) {
    try {
      refreshShop();
    } catch (error) {
      console.error("Shop cache refresh failed", error instanceof Error ? error.message : "unknown");
    }
  }
  return { changed, blocked: blocked + errors, errors };
}
