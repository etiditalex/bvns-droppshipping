import "server-only";
import crypto from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";
import { PUBLIC_COLUMNS, mapProductRow, type Product } from "@/lib/dropship/catalog";
import {
  affiliateSearchExtras,
  departmentFromIntent,
  isFurnitureAddonListing,
  matchesDevice,
  searchIntent,
  searchKeywords,
  type DeviceIntent,
} from "@/lib/dropship/device-match";
import { SHOP_DEPARTMENTS, normalizeShopDepartment } from "@/lib/dropship/shop-search";

type RawProduct = Record<string, unknown>;

export type SupplierPullResult = {
  configured: boolean;
  products: Product[];
  warning?: string;
  status?: "ok" | "empty" | "signature" | "permission" | "unavailable" | "unconfigured";
};

function envNumber(name: string, fallback: number, min: number, max: number): number {
  const n = Number(process.env[name] ?? "");
  if (!Number.isFinite(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

export function aliexpressConfigured(): boolean {
  return Boolean(envValue("ALIEXPRESS_APP_KEY") && envValue("ALIEXPRESS_APP_SECRET") && envValue("ALIEXPRESS_TRACKING_ID"));
}

type SignStyle = "top-md5" | "top-sha256" | "gop-sha256";

function envValue(name: string): string {
  let value = process.env[name]?.trim() ?? "";
  if ((value.startsWith('"') && value.endsWith('"')) || (value.startsWith("'") && value.endsWith("'"))) {
    value = value.slice(1, -1).trim();
  }
  return value;
}

function chinaTimestamp(now = new Date()): string {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hourCycle: "h23",
  }).formatToParts(now);
  const pick = (type: Intl.DateTimeFormatPartTypes) => parts.find((part) => part.type === type)?.value ?? "00";
  return `${pick("year")}-${pick("month")}-${pick("day")} ${pick("hour")}:${pick("minute")}:${pick("second")}`;
}

function signRequest(params: Record<string, string>, secret: string, style: SignStyle): string {
  const payload = Object.keys(params)
    .filter((key) => key !== "sign" && params[key] !== "")
    .sort()
    .reduce((text, key) => text + key + params[key], "");
  if (style === "top-md5") {
    return crypto.createHash("md5").update(`${secret}${payload}${secret}`, "utf8").digest("hex").toUpperCase();
  }
  return crypto.createHmac("sha256", secret).update(payload, "utf8").digest("hex").toUpperCase();
}

function isSignatureError(message: string): boolean {
  return /signature does not conform|invalid signature|incompletesignature|isv\.invalid-signature/i.test(message);
}

function httpsUrl(raw: unknown): string | null {
  const text = String(raw ?? "").trim();
  if (!text) return null;
  const withProtocol = text.startsWith("//") ? `https:${text}` : text.replace(/^http:\/\//i, "https://");
  if (!withProtocol.startsWith("https://")) return null;
  try {
    const url = new URL(withProtocol);
    return url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function isProductRecord(item: RawProduct): boolean {
  return "product_id" in item || "productId" in item || "product_title" in item || "productTitle" in item;
}

const PRODUCT_LIST_KEYS = [
  "products",
  "product",
  "product_list",
  "productList",
  "aliexpress_affiliate_product_query_response",
  "aliexpress_affiliate_productdetail_get_response",
  "resp_result",
  "result",
];

function asProductList(node: unknown, depth = 0): RawProduct[] {
  if (typeof node === "string") {
    const text = node.trim();
    if (depth > 10 || (text[0] !== "{" && text[0] !== "[")) return [];
    try {
      return asProductList(JSON.parse(text), depth + 1);
    } catch {
      return [];
    }
  }
  if (node == null || depth > 10) return [];
  if (Array.isArray(node)) {
    const objects = node.filter((item) => item && typeof item === "object") as RawProduct[];
    if (objects.some(isProductRecord)) return objects;
    for (const item of objects) {
      const found = asProductList(item, depth + 1);
      if (found.length) return found;
    }
    return [];
  }
  if (typeof node !== "object") return [];
  const record = node as RawProduct;
  if (isProductRecord(record) && record.products == null && record.product == null) return [record];
  for (const key of PRODUCT_LIST_KEYS) {
    if (record[key] == null) continue;
    const found = asProductList(record[key], depth + 1);
    if (found.length) return found;
  }
  for (const value of Object.values(record)) {
    const found = asProductList(value, depth + 1);
    if (found.length) return found;
  }
  return [];
}

function apiErrorMessage(payload: unknown, depth = 0): string | null {
  if (!payload || typeof payload !== "object" || depth > 6) return null;
  if (Array.isArray(payload)) {
    for (const item of payload) {
      const message = apiErrorMessage(item, depth + 1);
      if (message) return message;
    }
    return null;
  }
  const record = payload as Record<string, unknown>;
  const error = record.error_response;
  if (error && typeof error === "object") {
    const err = error as Record<string, unknown>;
    const msg = String(err.msg || err.sub_msg || err.message || "").trim();
    const code = String(err.sub_code || err.code || "").trim();
    if (msg) return code ? `${code}: ${msg}` : msg;
  }
  if ("code" in record && "message" in record && !("product_id" in record) && !("product_title" in record)) {
    const code = String(record.code ?? "").trim();
    const msg = String(record.message ?? "").trim();
    if (msg && code && code !== "0" && code !== "200") return msg;
  }
  if ("resp_code" in record || "resp_msg" in record) {
    const code = Number(record.resp_code);
    const msg = String(record.resp_msg ?? record.message ?? "").trim();
    if (Number.isFinite(code) && code !== 200 && code !== 0) return msg || "AliExpress rejected the request.";
  }
  for (const value of Object.values(record)) {
    const message = apiErrorMessage(value, depth + 1);
    if (message) return message;
  }
  return null;
}

function feedbackToStars(raw: unknown): number {
  const n = parseFloat(String(raw ?? "").replace("%", "").replace(/,/g, ""));
  if (!Number.isFinite(n) || n <= 0) return 0;
  const percent = n <= 5 ? n * 20 : n;
  const stars = (Math.min(100, percent) / 100) * 5;
  return Math.round(stars * 10) / 10;
}

function moneyToKes(amountRaw: unknown, currencyRaw: unknown): number | null {
  const match = String(amountRaw ?? "").replace(/,/g, "").match(/-?\d+(?:\.\d+)?/);
  const amount = match ? Number(match[0]) : Number.NaN;
  if (!Number.isFinite(amount) || amount < 0) return null;
  const currency = String(currencyRaw ?? "USD").trim().toUpperCase();
  const usdToKes = envNumber("DROPSHIP_USD_TO_KES", 130, 50, 400);
  const markup = envNumber("DROPSHIP_MARKUP_PERCENT", 0, 0, 300);
  const usdPerUnit: Record<string, number> = {
    USD: 1,
    US: 1,
    KES: 1 / usdToKes,
    CNY: 1 / 7.2,
    RMB: 1 / 7.2,
    EUR: 1.08,
    GBP: 1.27,
  };
  const usd = amount * (usdPerUnit[currency] ?? 1);
  const kes = usd * usdToKes;
  const withMarkup = kes * (1 + markup / 100);
  return Math.max(50, Math.round(withMarkup / 10) * 10);
}

const SALE_PRICE_FIELDS: [string, string][] = [
  ["target_sale_price", "target_sale_price_currency"],
  ["targetSalePrice", "targetSalePriceCurrency"],
  ["target_app_sale_price", "target_app_sale_price_currency"],
  ["targetAppSalePrice", "targetAppSalePriceCurrency"],
  ["sale_price", "sale_price_currency"],
  ["salePrice", "salePriceCurrency"],
  ["app_sale_price", "app_sale_price_currency"],
  ["appSalePrice", "appSalePriceCurrency"],
];

const ORIGINAL_PRICE_FIELDS: [string, string][] = [
  ["target_original_price", "target_original_price_currency"],
  ["targetOriginalPrice", "targetOriginalPriceCurrency"],
  ["original_price", "original_price_currency"],
  ["originalPrice", "originalPriceCurrency"],
  ["app_original_price", "app_original_price_currency"],
];

function firstMoney(product: RawProduct, pairs: [string, string][]): number | null {
  for (const [amountKey, currencyKey] of pairs) {
    if (product[amountKey] == null || product[amountKey] === "") continue;
    const kes = moneyToKes(product[amountKey], product[currencyKey]);
    if (kes != null) return kes;
  }
  return null;
}

function ordersCount(raw: unknown): number {
  const n = Math.trunc(Number(String(raw ?? "").replace(/[,+]/g, "")));
  return Number.isFinite(n) && n > 0 ? n : 0;
}

function productIdsFromQuery(query: string): string[] {
  const ids = new Set<string>();
  const item = query.match(/item\/(\d{6,})/i);
  if (item?.[1]) ids.add(item[1]);
  const param = query.match(/(?:productIds|product_ids)=(\d{6,})/i);
  if (param?.[1]) ids.add(param[1]);
  if (/^\d{8,}$/.test(query)) ids.add(query);
  return Array.from(ids).slice(0, 10);
}

const SIGN_STYLES: SignStyle[] = ["top-md5", "top-sha256", "gop-sha256"];

function isPermissionError(message: string): boolean {
  return /permission|not authorized|insufficient/i.test(message);
}

async function postAliExpress(method: string, business: Record<string, string>, style: SignStyle): Promise<unknown> {
  const appKey = envValue("ALIEXPRESS_APP_KEY");
  const secret = envValue("ALIEXPRESS_APP_SECRET");
  const endpoint = envValue("ALIEXPRESS_API_URL") || "https://api-sg.aliexpress.com/sync";
  const params: Record<string, string> = {
    app_key: appKey,
    method,
    sign_method: style === "top-md5" ? "md5" : "sha256",
    timestamp: style === "gop-sha256" ? String(Date.now()) : chinaTimestamp(),
    ...business,
  };
  if (style !== "gop-sha256") {
    params.format = "json";
    params.simplify = "true";
    params.v = "2.0";
  }
  params.sign = signRequest(params, secret, style);
  const response = await fetch(endpoint, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded;charset=utf-8" },
    body: new URLSearchParams(params),
    signal: AbortSignal.timeout(8000),
    cache: "no-store",
  });
  const text = await response.text();
  let payload: unknown = null;
  try {
    payload = text ? JSON.parse(text) : null;
  } catch {
    throw new Error("AliExpress returned a response that was not JSON.");
  }
  if (!response.ok) {
    throw new Error(apiErrorMessage(payload) || `AliExpress request failed (${response.status}).`);
  }
  return payload;
}

async function callAliExpress(method: string, business: Record<string, string>): Promise<unknown> {
  let sawSignature = false;
  let lastMessage = "AliExpress rejected the request.";
  for (const style of SIGN_STYLES) {
    try {
      const payload = await postAliExpress(method, business, style);
      const message = apiErrorMessage(payload);
      if (!message) return payload;
      lastMessage = message;
      if (isSignatureError(message)) {
        sawSignature = true;
        continue;
      }
      throw new Error(message);
    } catch (error) {
      const message = error instanceof Error ? error.message : lastMessage;
      lastMessage = message || lastMessage;
      if (isSignatureError(message) || /not JSON|request failed \(\d+\)|aborted|timeout|api path is invalid/i.test(message)) {
        if (isSignatureError(message)) sawSignature = true;
        continue;
      }
      throw error;
    }
  }
  console.error(`AliExpress ${method}: ${lastMessage}`);
  throw new Error(lastMessage || "AliExpress rejected the request.");
}

function meaningfulTokens(query: string): string[] {
  const weak = new Set(["and", "the", "for", "with", "from", "your", "shop", "new", "best", "buy", "set", "kit", "in"]);
  const raw = query
    .toLowerCase()
    .replace(/&/g, " ")
    .split(/[^a-z0-9]+/)
    .filter((token) => token && !weak.has(token) && (token.length >= 3 || token === "tv" || token === "4k"));
  const specific = raw.filter((token) => token !== "home");
  return specific.length > 0 ? specific : raw;
}

function tokenInTitle(title: string, token: string): boolean {
  if (token === "tv") return /\btv\b|\btelevision\b/.test(title);
  if (token === "theatre" || token === "theater") return /\btheat(re|er)\b/.test(title);
  if (token === "phone" || token === "phones" || token === "smartphone" || token === "smartphones") {
    return /\b(iphones?|smart\s*phones?|mobile\s+phones?|cell\s*phones?|phones?)\b/.test(title);
  }
  const escaped = token.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`\\b${escaped}\\b`).test(title);
}

function titleMatchScore(title: string, tokens: string[]): number {
  if (tokens.length === 0) return 1;
  const name = title.toLowerCase();
  return tokens.filter((token) => tokenInTitle(name, token)).length;
}

function titleMatchesQuery(title: string, tokens: string[]): boolean {
  if (tokens.length === 0) return true;
  const name = title.toLowerCase();
  const longest = tokens.reduce((a, b) => (a.length >= b.length ? a : b));
  if (!tokenInTitle(name, longest)) return false;
  const hits = titleMatchScore(title, tokens);
  const need = tokens.length <= 2 ? tokens.length : Math.ceil(tokens.length * 0.6);
  return hits >= need;
}

function rejectedAccessory(title: string, tokens: string[]): boolean {
  const name = title.toLowerCase();
  const wantsSet = tokens.some((token) => token === "tv" || token === "theatre" || token === "theater" || token === "television");
  if (!wantsSet) return false;
  const accessory = name.match(/\b(case|cover|skin|sticker|protector|cable|charger|mount|bracket|stand|remote|holder)\b/);
  return Boolean(accessory && !tokens.includes(accessory[1]));
}

function matchesDepartment(title: string, category: string, priceKes: number, intent: DeviceIntent = null): boolean {
  const kind = intent ?? searchIntent("", category);
  if (kind) return matchesDevice(title, kind, priceKes);
  return true;
}

function productTitle(product: RawProduct): string {
  return String(productField(product, ["product_title", "productTitle", "title", "product_name"]) ?? "");
}

function isShopDepartment(category: string): boolean {
  const key = category.trim().toLowerCase();
  return SHOP_DEPARTMENTS.some((department) => department.id.toLowerCase() === key || department.slug === key);
}

function productQualifies(product: RawProduct, category: string, tokens: string[], intent: DeviceIntent): boolean {
  const title = productTitle(product);
  const sale = firstMoney(product, SALE_PRICE_FIELDS);
  if (!title || sale == null) return false;
  if (intent) return matchesDevice(title, intent, sale);
  if (!matchesDepartment(title, category, sale)) return false;
  // A department pull already asked AliExpress for that group. Keep those results,
  // the same way the CMF shop did. Free-text search still has to match the words.
  if (isShopDepartment(category)) return true;
  if (!titleMatchesQuery(title, tokens)) return false;
  return !rejectedAccessory(title, tokens);
}

function productField(product: RawProduct, names: string[]): unknown {
  for (const name of names) {
    if (product[name] != null && product[name] !== "") return product[name];
  }
  return undefined;
}

function toDrafts(products: RawProduct[], categoryLabel: string, intent: DeviceIntent) {
  const drafts = [];
  for (const product of products) {
    const sourceId = String(productField(product, ["product_id", "productId", "item_id", "itemId"]) ?? "").replace(/\D/g, "");
    const small = product.product_small_image_urls ?? product.productSmallImageUrls;
    const smallList = Array.isArray(small)
      ? small
      : small && typeof small === "object" && Array.isArray((small as { string?: unknown }).string)
        ? (small as { string: unknown[] }).string
        : [];
    const image = httpsUrl(
      productField(product, ["product_main_image_url", "productMainImageUrl", "image_url", "product_image"]) ?? smallList[0]
    );
    const title = productTitle(product).replace(/\s+/g, " ").trim().slice(0, 180);
    if (!sourceId || !image || !title) continue;
    const sale = firstMoney(product, SALE_PRICE_FIELDS);
    if (sale == null) continue;
    if (!matchesDepartment(title, categoryLabel, sale, intent)) continue;
    const original = firstMoney(product, ORIGINAL_PRICE_FIELDS);
    const gallery = smallList.map(httpsUrl).filter((url): url is string => Boolean(url && url !== image)).slice(0, 6);
    const supplierCategory = String(
      productField(product, ["first_level_category_name", "firstLevelCategoryName", "second_level_category_name", "secondLevelCategoryName"]) ?? ""
    );
    const category = normalizeShopDepartment(supplierCategory, categoryLabel);
    drafts.push({
      name: title,
      price_kes: sale,
      original_price_kes: original != null && original > sale ? original : null,
      short_description: `${category}. Ships to Kenya from our supplier after you pay. Delivery is usually 7–20 days.`,
      image_url: image,
      category,
      source: "aliexpress",
      source_product_id: sourceId,
      source_url: httpsUrl(productField(product, ["product_detail_url", "productDetailUrl", "promotion_link", "promotionLink"])),
      rating: feedbackToStars(product.evaluate_rate),
      review_count: 0,
      orders_count: ordersCount(product.lastest_volume ?? product.latest_volume ?? product.volume),
      gallery_urls: gallery,
    });
  }
  return drafts;
}

function rankByQuery(products: RawProduct[], tokens: string[]): RawProduct[] {
  if (tokens.length === 0) return products;
  return [...products].sort((a, b) => titleMatchScore(productTitle(b), tokens) - titleMatchScore(productTitle(a), tokens));
}

async function fetchRawProducts(
  query: string,
  page: number,
  pageSize: number,
  category: string,
  intent: DeviceIntent
): Promise<{ products: RawProduct[]; status: NonNullable<SupplierPullResult["status"]>; detail?: string }> {
  const trackingId = envValue("ALIEXPRESS_TRACKING_ID");
  const ids = productIdsFromQuery(query);
  const tokens = ids.length ? [] : meaningfulTokens(query);
  const params: Record<string, string> = {
    tracking_id: trackingId,
    target_currency: "USD",
    target_language: "EN",
    page_no: String(page),
    page_size: String(pageSize),
  };
  const method = ids.length ? "aliexpress.affiliate.productdetail.get" : "aliexpress.affiliate.product.query";
  if (ids.length) params.product_ids = ids.join(",");
  else {
    params.keywords = searchKeywords(query, intent);
    params.sort = "LAST_VOLUME_DESC";
    Object.assign(params, affiliateSearchExtras(intent));
  }

  const qualify = (payload: unknown) =>
    rankByQuery(
      asProductList(payload).filter((item) => productQualifies(item, category, tokens, intent)),
      tokens
    );

  try {
    const payload = await callAliExpress(method, params);
    let products = qualify(payload);
    if (products.length > 0) return { products, status: "ok" };
    if (!ids.length && (params.category_ids || params.min_sale_price)) {
      delete params.category_ids;
      delete params.min_sale_price;
      products = qualify(await callAliExpress(method, params));
      if (products.length > 0) return { products, status: "ok" };
    }
    const original = query.replace(/&/g, " ").replace(/\s+/g, " ").trim();
    if (!ids.length && params.keywords !== original) {
      params.keywords = original;
      products = qualify(await callAliExpress(method, params));
      if (products.length > 0) return { products, status: "ok" };
    }
    return { products: [], status: "empty" };
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (/tracking/i.test(message)) throw error;
    if (message === "signature" || isSignatureError(message)) {
      return { products: [], status: "signature", detail: message };
    }
    if (isPermissionError(message)) return { products: [], status: "permission", detail: message };
    if (!ids.length && (params.category_ids || params.min_sale_price)) {
      try {
        delete params.category_ids;
        delete params.min_sale_price;
        const products = qualify(await callAliExpress(method, params));
        if (products.length > 0) return { products, status: "ok" };
      } catch {
        /* fall through */
      }
    }
    return { products: [], status: "unavailable", detail: message };
  }
}

export async function pullAliExpressIntoCatalog(
  admin: SupabaseClient,
  input: { query: string; category?: string; page?: number; pageSize?: number }
): Promise<SupplierPullResult> {
  if (!aliexpressConfigured()) {
    return { configured: false, products: [], status: "unconfigured" };
  }

  const query = input.query.replace(/[\u0000-\u001F]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
  if (query.length < 2) {
    return { configured: true, products: [], warning: "Enter at least 2 characters to search the supplier catalog." };
  }

  const page = Math.max(1, Math.min(20, Math.trunc(input.page ?? 1)));
  const pageSize = Math.max(1, Math.min(40, Math.trunc(input.pageSize ?? 20)));
  const requestedCategory = String(input.category ?? "").trim().slice(0, 80);
  const intent = searchIntent(query, requestedCategory);
  const category = requestedCategory || departmentFromIntent(intent);

  let fetched: { products: RawProduct[]; status: NonNullable<SupplierPullResult["status"]>; detail?: string };
  try {
    fetched = await fetchRawProducts(query, page, pageSize, category, intent);
  } catch {
    return { configured: true, products: [], status: "unavailable", warning: "Supplier products are not available right now." };
  }
  if (fetched.status === "signature") {
    return {
      configured: true,
      products: [],
      status: fetched.status,
      warning: `AliExpress rejected the app signature${fetched.detail ? ` (${fetched.detail.slice(0, 180)})` : ""}. Re-copy ALIEXPRESS_APP_SECRET from the app console into Vercel with no spaces or quotes, then redeploy.`,
    };
  }
  if (fetched.status === "permission") {
    return {
      configured: true,
      products: [],
      status: fetched.status,
      warning: "This AliExpress app cannot search products yet. In the app console, request access to the Affiliate Product API, then try again.",
    };
  }
  if (fetched.status === "unavailable") {
    return { configured: true, products: [], status: fetched.status, warning: "Supplier products are not available right now." };
  }

  const drafts = toDrafts(fetched.products, category, intent).slice(0, pageSize);
  if (intent === "furniture") {
    const addonRows = await admin.from("products").select("id,name").eq("source", "aliexpress").limit(1000);
    const staleAddons = ((addonRows.data ?? []) as { id: number; name?: string }[])
      .filter((row) => isFurnitureAddonListing(String(row.name ?? "")))
      .map((row) => row.id);
    if (staleAddons.length > 0) {
      await admin.from("products").delete().in("id", staleAddons);
    }
  }
  if (drafts.length === 0) {
    const hint =
      intent === "phone"
        ? "No real phones matched. Cases, chargers, and headphones are skipped — try “android smartphone 128GB” or a brand like Infinix."
        : intent === "computer"
          ? "No real laptops or computers matched. Bags, stands, and mice are skipped — try “15.6 inch laptop 8GB”."
          : intent === "furniture"
            ? "No desks, chairs, or cabinets matched. Covers, cushions, and chair socks are skipped — try “office desk” or “office chair”."
            : "No products matched that search.";
    return { configured: true, products: [], status: "empty", warning: hint };
  }

  const sourceIds = drafts.map((draft) => draft.source_product_id);
  const existing = await admin
    .from("products")
    .select("source_product_id,category")
    .eq("source", "aliexpress")
    .in("source_product_id", sourceIds);
  const knownDepartments = new Set(SHOP_DEPARTMENTS.map((department) => department.id));
  const existingCategory = new Map(
    ((existing.data ?? []) as { source_product_id: string; category: string }[]).map((row) => [row.source_product_id, row.category])
  );
  if (!category) {
    for (const draft of drafts) {
      const previous = existingCategory.get(draft.source_product_id);
      if (previous && knownDepartments.has(previous)) draft.category = previous;
    }
  }

  const { data, error } = await admin
    .from("products")
    .upsert(drafts, { onConflict: "source,source_product_id" })
    .select(PUBLIC_COLUMNS);

  if (error) {
    const missing = /relation .* does not exist|column .* does not exist|schema cache|no unique|on conflict/i.test(
      error.message
    );
    return {
      configured: true,
      products: [],
      status: "unavailable",
      warning: missing
        ? "Run database/schema.sql in the Supabase SQL editor, then search again."
        : "Supplier products are not available right now.",
    };
  }

  if (category === "Computers" || category === "Phone") {
    const departmentRows = await admin
      .from("products")
      .select("id,name,price_kes")
      .eq("source", "aliexpress")
      .eq("category", category)
      .limit(1000);
    const stale = ((departmentRows.data ?? []) as { id: number; name?: string; price_kes?: number }[])
      .filter((row) => !matchesDepartment(String(row.name ?? ""), category, Number(row.price_kes ?? 0), intent))
      .map((row) => row.id);
    if (stale.length > 0) {
      await admin.from("products").delete().in("id", stale);
    }
  }

  return {
    configured: true,
    products: ((data ?? []) as Record<string, unknown>[]).map(mapProductRow),
    status: "ok",
  };
}
