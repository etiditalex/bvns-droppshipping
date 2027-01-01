import "server-only";
import { checkPrices } from "./dropship/refresh-prices";
import type { SupabaseClient } from "@supabase/supabase-js";
import { mapProductRow } from "@/lib/dropship/catalog";
import { MAX_LINE_QUANTITY } from "@/lib/dropship/limits";

export type CheckoutLine = { id: number; size: string | null; color: string | null; quantity: number };

/** Snapshot stored on the order so fulfilment still works if the product is later edited or removed. */
export type OrderItem = {
  product_id: number;
  name: string;
  unit_price_kes: number;
  supplier_unit_cost_kes: number | null;
  quantity: number;
  size: string | null;
  color: string | null;
  image: string;
  category: string;
  source: string;
  source_product_id: string | null;
  source_url: string | null;
};

export const MAX_CART_LINES = 30;

export const ORDER_REFERENCE_PATTERN = /^bvns-[a-f0-9]{32}$/;
export const CHECKOUT_REFERENCE_PATTERN = /^bvns-(?:pp-)?[a-f0-9]{32}$/;

const ORDER_PRODUCT_COLUMNS =
  "id,name,price_kes,original_price_kes,shop_price,shop_original,image_url,category,in_stock,is_active,available_sizes,available_colors,source,source_product_id,source_url";

function cleanOption(raw: unknown): string | null {
  const text = typeof raw === "string" ? raw.trim().slice(0, 60) : "";
  return text || null;
}

export function parseCheckoutLines(raw: unknown): CheckoutLine[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > MAX_CART_LINES) return null;
  const lines: CheckoutLine[] = [];
  for (const entry of raw) {
    if (!entry || typeof entry !== "object") return null;
    const record = entry as Record<string, unknown>;
    const id = Math.trunc(Number(record.id));
    const quantity = Math.trunc(Number(record.quantity));
    if (!Number.isFinite(id) || id <= 0) return null;
    if (!Number.isFinite(quantity) || quantity < 1 || quantity > MAX_LINE_QUANTITY) return null;
    lines.push({ id, quantity, size: cleanOption(record.size), color: cleanOption(record.color) });
  }
  return lines;
}

export type PricedCart =
  | { ok: true; items: OrderItem[]; subtotal: number }
  | { ok: false; error: string };

async function loadOrderRows(admin: SupabaseClient, ids: number[]) {
  const { data, error } = await admin.from("products").select(ORDER_PRODUCT_COLUMNS).in("id", ids);
  if (error) return null;
  return new Map(((data ?? []) as Record<string, unknown>[]).map((row) => [Number(row.id), row]));
}

/** Prices every line from the database. Browser-supplied prices are never trusted. */
export async function priceCart(admin: SupabaseClient, lines: CheckoutLine[]): Promise<PricedCart> {
  const ids = Array.from(new Set(lines.map((line) => line.id)));
  let rows = await loadOrderRows(admin, ids);
  if (!rows) return { ok: false, error: "Products could not be checked. Please try again." };

  const ali = [...rows.values()].filter(row => row.source === "aliexpress");
  if (ali.some(row => lines.some(line => line.id === Number(row.id) && (line.color || line.size)))) {
    return {ok:false,error:"This option needs a supplier variant quote before checkout."};
  }
  const quantities = new Map<number, number>();
  for (const line of lines) quantities.set(line.id, (quantities.get(line.id) ?? 0) + line.quantity);
  const ebay = [...rows.values()].filter(row => row.source === "ebay");
  let repriced = false;
  for (const group of [ali, ebay]) {
    const size = group === ali ? 20 : 5;
    for (let start = 0; start < group.length; start += size) {
      const result = await checkPrices(admin, group.slice(start, start + size), false, quantities);
      // A confirmed cost change updates the listing. Reload selling prices and
      // let checkout ask the customer to review the new total.
      if (result.errors || result.blocked > result.changed) {
        console.error("checkout: supplier confirmation blocked", {
          ids: group.slice(start, start + size).map((row) => Number(row.id)),
          changed: result.changed,
          blocked: result.blocked,
          errors: result.errors,
        });
        return {ok:false,error:"Supplier stock or price could not be confirmed. Please try again shortly."};
      }
      if (result.changed) repriced = true;
    }
  }
  if (repriced || ali.length || ebay.length) {
    const refreshed = await loadOrderRows(admin, ids);
    if (!refreshed) return { ok: false, error: "Products could not be checked. Please try again." };
    rows = refreshed;
  }
  for (const row of rows.values()) {
    if (row.source !== "aliexpress" && row.source !== "ebay") continue;
    const cost = Number(row.price_kes);
    const selling = Number(row.shop_price ?? row.price_kes);
    if (!(cost > 0) || !(selling >= cost)) {
      return {ok:false,error:"Supplier stock or price could not be confirmed. Please try again shortly."};
    }
  }
  const items: OrderItem[] = [];
  let subtotal = 0;

  for (const line of lines) {
    const row = rows.get(line.id);
    if (!row || !row.is_active) return { ok: false, error: "An item in your cart is no longer available. Remove it and try again." };
    const product = mapProductRow(row);
    if (!product.inStock) return { ok: false, error: `“${product.name}” is out of stock. Remove it and try again.` };
    if (product.sizes.length > 0 && (!line.size || !product.sizes.includes(line.size))) {
      return { ok: false, error: `Choose a size for “${product.name}”.` };
    }
    if (product.colors.length > 0 && (!line.color || !product.colors.includes(line.color))) {
      return { ok: false, error: `Choose a color for “${product.name}”.` };
    }
    if (!Number.isFinite(product.price) || product.price <= 0) {
      return { ok: false, error: "An item in your cart has no price yet. Remove it and try again." };
    }
    const unit = Math.round(product.price);
    subtotal += unit * line.quantity;
    items.push({
      product_id: product.id,
      name: product.name,
      unit_price_kes: unit,
      // Preserve the cost at checkout even if the supplier later changes prices.
      supplier_unit_cost_kes:
        (row.source === "aliexpress" || row.source === "ebay") && Number(row.price_kes) > 0
          ? Number(row.price_kes) : null,
      quantity: line.quantity,
      size: product.sizes.length > 0 ? line.size : null,
      color: product.colors.length > 0 ? line.color : null,
      image: product.image,
      category: product.category,
      source: product.source,
      source_product_id: row.source_product_id ? String(row.source_product_id) : null,
      source_url: row.source_url ? String(row.source_url) : null,
    });
  }

  return { ok: true, items, subtotal };
}
