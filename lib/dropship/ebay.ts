import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PUBLIC_COLUMNS, mapProductRow, type Product } from "./catalog";
import { detectImportCategory } from "./import-category";
import { departmentForProduct, mapSupplierCategory, normalizeShopDepartment } from "./shop-search";
import { catalogMatcher, matchesTerms, searchTerms } from "./search-match";
import { matchesDevice, searchIntent } from "./device-match";

type Money = { currency?: string; value?: string };
type Item = {
  itemId?: string;
  title?: string;
  price?: Money;
  itemWebUrl?: string;
  buyingOptions?: string[];
  image?: { imageUrl?: string };
  additionalImages?: { imageUrl?: string }[];
  categories?: { categoryName?: string }[];
  categoryPath?: string;
  condition?: string;
  shippingOptions?: { shippingCost?: Money; shippingCostType?: string }[];
  estimatedAvailabilities?: { estimatedAvailabilityStatus?: string; estimatedAvailableQuantity?: number }[];
  itemEndDate?: string;
  adultOnly?: boolean;
  itemGroupHref?: string;
};
type Result = {
  configured: boolean;
  products: Product[];
  warning?: string;
  status: string;
  preview?: boolean;
};
type Input = { query: string; category?: string; pageSize?: number; automatic?: boolean; campaignId?: string };
const sandbox = process.env.EBAY_ENVIRONMENT !== "production";
const origin = sandbox ? "https://api.sandbox.ebay.com" : "https://api.ebay.com";
// Account-deletion notices are signed by the production Notification API, even while Browse stays in sandbox.
const notificationOrigin = "https://api.ebay.com";
const id = process.env.EBAY_CLIENT_ID?.trim();
const secret = process.env.EBAY_CLIENT_SECRET?.trim();
export const ebayMode = sandbox ? "sandbox" : "production";
export const ebayConfigured = () => Boolean(id && secret);
export const ebayPublic = () =>
  ebayConfigured() && !sandbox && process.env.EBAY_STOREFRONT_ENABLED === "true";

let cached: { value: string; expiry: number } | undefined;
let pending: Promise<string> | undefined;
let notificationCached: { value: string; expiry: number } | undefined;
let notificationPending: Promise<string> | undefined;

async function issueToken(host: string) {
  const res = await fetch(host + "/identity/v1/oauth2/token", {
    method: "POST",
    cache: "no-store",
    signal: AbortSignal.timeout(8000),
    headers: {
      Authorization: "Basic " + Buffer.from(id + ":" + secret).toString("base64"),
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: new URLSearchParams({
      grant_type: "client_credentials",
      scope: "https://api.ebay.com/oauth/api_scope",
    }),
  });
  if (!res.ok) throw Object.assign(new Error("auth"), { httpStatus: res.status });
  const json = await res.json();
  if (!json.access_token) throw new Error("auth");
  return { value: json.access_token as string, expiry: Date.now() + (Number(json.expires_in) - 90) * 1000 };
}

async function applicationToken() {
  return cached && cached.expiry > Date.now()
    ? cached.value
    : await (pending ??= issueToken(origin).then((token) => {
        cached = token;
        return token.value;
      }).finally(() => {
        pending = undefined;
      }));
}

async function notificationToken() {
  return notificationCached && notificationCached.expiry > Date.now()
    ? notificationCached.value
    : await (notificationPending ??= issueToken(notificationOrigin).then((token) => {
        notificationCached = token;
        return token.value;
      }).finally(() => {
        notificationPending = undefined;
      }));
}

async function browse(path: string, retry = true): Promise<Item & { itemSummaries?: Item[] }> {
  if (!ebayConfigured()) throw new Error("auth");
  const token = await applicationToken();
  const res = await fetch(origin + "/buy/browse/v1/" + path, {
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
    headers: {
      Authorization: "Bearer " + token,
      "X-EBAY-C-MARKETPLACE-ID": "EBAY_US",
      "X-EBAY-C-ENDUSERCTX": "contextualLocation=" + encodeURIComponent("country=KE"),
    },
  });
  if (res.status === 401 && retry) {
    if (cached?.value === token) cached = undefined;
    return browse(path, false);
  }
  if (res.status === 404 || res.status === 204) return {};
  if (!res.ok) throw new Error(String(res.status));
  return res.json();
}

function usd(m?: Money) {
  return m?.currency === "USD" && /^\d+(\.\d+)?$/.test(m.value ?? "") ? Number(m.value) : NaN;
}

function quote(item: Item) {
  if (
    !item.buyingOptions?.includes("FIXED_PRICE") ||
    item.adultOnly ||
    item.itemGroupHref ||
    (item.itemEndDate && Date.parse(item.itemEndDate) <= Date.now())
  )
    return null;
  if (item.estimatedAvailabilities?.[0]?.estimatedAvailabilityStatus === "OUT_OF_STOCK") return null;
  const price = usd(item.price);
  const freight = Math.min(
    ...(item.shippingOptions ?? []).map((o) => usd(o.shippingCost)).filter(Number.isFinite),
  );
  const rate = Number(process.env.DROPSHIP_USD_TO_KES || 130);
  if (!(price > 0 && rate >= 50 && rate <= 400)) return null;
  const kes = Math.ceil((price + freight) * rate);
  return Number.isSafeInteger(kes) && kes <= 2147483647 ? kes : null;
}

function imageUrl(url?: string) {
  return url && /^https:\/\/i\.ebayimg\.com\//i.test(url) ? url : "";
}

export function ebayListingId(query: string) {
  return (
    query.match(/^\d{9,15}$/)?.[0] ??
    query.match(/^https?:\/\/(?:www\.|m\.)?ebay\.com\/itm\/(?:[^/?#]+\/)?(\d{9,15})(?:[/?#]|$)/i)?.[1]
  );
}

export async function pullEbayIntoCatalog(admin: SupabaseClient, input: Input): Promise<Result> {
  const fail = (warning: string, status = "unavailable"): Result => ({
    configured: ebayConfigured(),
    products: [],
    status,
    warning,
  });
  if (!ebayConfigured()) return fail("eBay credentials are not configured.", "unconfigured");
  const q = input.query.trim();
  const legacy = ebayListingId(q);
  if (!legacy && (/^https?:/i.test(q) || q.length < 2 || q.length > 100))
    return fail("Use a keyword, item number or ebay.com/itm link.", "empty");
  const limit = Math.min(40, Math.max(1, Math.trunc(Number(input.pageSize) || 20)));
  const filed = await detectImportCategory(admin, q, input.category);
  try {
    const params = new URLSearchParams({
      q,
      limit: String(limit),
      filter: "buyingOptions:{FIXED_PRICE},deliveryCountry:KE",
    });
    const response = await browse(
      legacy ? "item/get_item_by_legacy_id?legacy_item_id=" + legacy : "item_summary/search?" + params,
    );
    const items = legacy ? [response] : (response.itemSummaries ?? []);
    const matches = catalogMatcher(q);
    const seen = new Set<string>();
    const drafts = items.flatMap((item) => {
      const cost = quote(item);
      const name = item.title?.trim();
      const image = imageUrl(item.image?.imageUrl);
      const key = item.itemId;
      if (!cost || !name || !image || !key || seen.has(key) || !/^v1\|\d+\|\d+$/.test(key)) return [];
      if (legacy && key.split("|")[1] !== legacy) return [];
      const path = item.categories?.map((c) => c.categoryName).join(" ") || item.categoryPath || "";
      const mapped = mapSupplierCategory(path);
      if (!legacy && !input.automatic && !matches(name, cost)) return [];
      if (
        input.automatic &&
        (mapped ? mapped !== input.category : !searchTerms(q).some((t) => matchesTerms(name, [t])))
      )
        return [];
      if (!matchesDevice(name, searchIntent(legacy ? "" : q, filed), cost)) return [];
      seen.add(key);
      const leaf = path.split(/[>/|:]+/).map((part) => part.trim()).filter(Boolean).at(-1) || path;
      const category = filed ? normalizeShopDepartment(leaf, filed) : (departmentForProduct(leaf, name)?.id ?? normalizeShopDepartment(leaf));
      return [
        {
          name,
          category,
          source: "ebay",
          source_product_id: key,
          source_url:
            "https://www.ebay.com/itm/" +
            key.split("|")[1] +
            (key.endsWith("|0") ? "" : "?var=" + key.split("|")[2]),
          price_kes: cost,
          original_price_kes: null,
          image_url: image,
          gallery_urls: (item.additionalImages ?? [])
            .map((i) => imageUrl(i.imageUrl))
            .filter(Boolean)
            .slice(0, 6),
          short_description: [item.condition, "Supplier shipping to Kenya included in the item price."]
            .filter(Boolean)
            .join(". "),
          in_stock: true,
        },
      ];
    });
    if (!drafts.length)
      return fail("No matching fixed-price eBay items with a USD shipping quote for Kenya.", "empty");
    if (sandbox)
      return {
        configured: true,
        preview: true,
        status: "preview",
        products: drafts.map((r, i) => mapProductRow({ ...r, id: -(i + 1) })),
      };
    // Preserve admin changes to department, price and publication on repeat searches.
    const insert = await admin
      .from("products")
      .upsert(input.campaignId ? drafts.map(row => ({ ...row, admin_import_id: input.campaignId })) : drafts, { onConflict: "source,source_product_id", ignoreDuplicates: true });
    if (insert.error) return fail("eBay import failed. Check the products source migration.");
    const ids = drafts.map((d) => d.source_product_id);
    const read = await admin
      .from("products")
      .select(PUBLIC_COLUMNS + ",source_product_id")
      .eq("source", "ebay")
      .eq("is_active", true)
      .in("source_product_id", ids);
    if (read.error) return fail("Could not read imported eBay listings.");
    const rows = (read.data ?? []) as unknown as Record<string, unknown>[];
    const products = rows
      .sort((a, b) => ids.indexOf(String(a.source_product_id)) - ids.indexOf(String(b.source_product_id)))
      .map(mapProductRow);
    if (!products.length) return fail("Matching eBay listings are hidden in the catalog.", "empty");
    return { configured: true, status: "ok", products };
  } catch (error) {
    const code = error instanceof Error ? error.message : "";
    if (["401", "403", "auth"].includes(code))
      return fail("Check the eBay key pair, environment and Browse API access.", "permission");
    return fail(
      code === "429" ? "eBay request limit reached. Try again later." : "eBay is temporarily unavailable.",
    );
  }
}

export async function ebayRefreshPrice(key: string, quantity = 1) {
  if (sandbox || !/^v1\|\d+\|\d+$/.test(key)) return null;
  const item = await browse("item/" + encodeURIComponent(key));
  return item.itemId === key && item.estimatedAvailabilities?.[0]?.estimatedAvailabilityStatus === "IN_STOCK" &&
    (item.estimatedAvailabilities[0].estimatedAvailableQuantity ?? 1) >= quantity
    ? quote(item) : null;
}

export async function ebayOrderAvailable(key: string, quantity: number, basePrice: number) {
  if (sandbox || !/^v1\|\d+\|\d+$/.test(key)) return false;
  try {
    const item = await browse("item/" + encodeURIComponent(key));
    const cost = quote(item);
    const stock = item.estimatedAvailabilities?.[0];
    return (
      item.itemId === key &&
      cost !== null &&
      cost <= basePrice &&
      stock?.estimatedAvailabilityStatus === "IN_STOCK" &&
      (stock.estimatedAvailableQuantity ?? 1) >= quantity
    );
  } catch {
    return false;
  }
}

/** Retrieve only eBay-issued keys. The caller caches verified EC keys. */
export async function notificationKey(kid: string): Promise<{ key: string; digest: string }> {
  if (!ebayConfigured()) throw new Error("Missing eBay credentials");
  for (let attempt = 0; attempt < 2; attempt++) {
    const token = await notificationToken();
    const response = await fetch(notificationOrigin + "/commerce/notification/v1/public_key/" + encodeURIComponent(kid), {
      headers: { Authorization: "Bearer " + token },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    if (response.status === 401 && !attempt) {
      if (notificationCached?.value === token) notificationCached = undefined;
      continue;
    }
    if (!response.ok) throw Object.assign(new Error("eBay public key unavailable"), { httpStatus: response.status });
    return response.json();
  }
  throw new Error("eBay authentication failed");
}
