import "server-only";
import { NextResponse } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";

const bucket = "bvns-shatach-private";
const object = "catalogue.json";
const demo = "shk_test_shatach_developers";
const maxBytes = 3_500_000;
const availability = ["in_stock", "to_order", "expected", "on_request", "out_of_stock"];
const reply = (data: object, status = 200) =>
  NextResponse.json(data, { status, headers: { "Cache-Control": "private, no-store" } });

class ImportError extends Error {}
function check(ok: unknown, message = "Unexpected Shatach response. No changes saved."): asserts ok {
  if (!ok) throw new ImportError(message);
}

function product(row: Record<string, unknown>) {
  check(row && Number.isSafeInteger(row.id) && Number(row.id) > 0);
  check(typeof row.name === "string" && row.name.trim() && row.name.length <= 1000);
  check(row.currency === "KES" && Number.isSafeInteger(row.price) && Number(row.price) >= 0);
  check(typeof row.availability === "string" && availability.includes(row.availability));
  const text = (value: unknown) => typeof value === "string" ? value.trim().slice(0, 300) : "";
  const image = typeof row.image === "string" && /^https:\/\//i.test(row.image) && row.image.length <= 2048
    ? row.image : "";
  return {
    id: Number(row.id), name: row.name.trim(), price: Number(row.price), image,
    category: text(row.category), subcategory: text(row.subcategory), brand: text(row.brand),
    partNumber: text(row.partNumber), condition: text(row.condition),
    availability: row.availability, stockCheckedAt: text(row.stockCheckedAt),
    updatedAt: text(row.updatedAt), currency: "KES",
    inStock: row.availability === "in_stock" && row.inStock === true,
  };
}

// Only replace a complete snapshot. Stock changes and removals can occur without a price update.
async function pull(key: string) {
  const products = [];
  const ids = new Set<number>();
  const signal = AbortSignal.timeout(42000);
  let total = -1;
  let test = key.startsWith("shk_test_");
  let size = 0;
  for (let page = 1; ; page++) {
    check(page <= 100, "Catalogue exceeds the page limit. Previous snapshot retained.");
    const response = await fetch("https://shatach.co.ke/api/v1/products?pageSize=200&page=" + page, {
      headers: { Authorization: "Bearer " + key, Accept: "application/json" },
      signal, redirect: "error", cache: "no-store",
    });
    if (response.status === 429) {
      const wait = Number(response.headers.get("Retry-After"));
      throw new ImportError("Shatach rate limit reached. Retry " + (wait > 0 ? "in " + wait + " seconds." : "later."));
    }
    check(response.status !== 401 && response.status !== 403, "Check SHATACH_API_KEY and supplier permissions.");
    check(response.ok, "Shatach returned HTTP " + response.status + ". No changes saved.");
    const data = await response.json();
    check(data && data.page === page && Array.isArray(data.products) && data.products.length <= 200);
    check(Number.isSafeInteger(data.total) && data.total >= 0 && (page === 1 || data.total === total));
    total = data.total;
    if (data.test === true) test = true;
    check(data.test === undefined || typeof data.test === "boolean");
    for (const row of data.products) {
      const item = product(row);
      check(!ids.has(item.id), "Duplicate Shatach ID. Retry the full import.");
      ids.add(item.id);
      size += Buffer.byteLength(JSON.stringify(item)) + 1;
      check(size < maxBytes, "Catalogue exceeds the import size limit. Previous snapshot retained.");
      products.push(item);
    }
    check(products.length <= total);
    if (products.length === total) break;
    check(data.products.length > 0, "Incomplete Shatach catalogue. Retry later.");
  }
  return { test, products, fetchedAt: new Date().toISOString() };
}

async function privateStorage(admin: SupabaseClient, create: boolean) {
  let result = await admin.storage.getBucket(bucket);
  if (!result.data && create) {
    await admin.storage.createBucket(bucket, { public: false, allowedMimeTypes: ["application/json"] });
    result = await admin.storage.getBucket(bucket);
  }
  check(result.data && result.data.public === false, create
    ? "Private Shatach storage unavailable. Check Supabase Storage permissions."
    : "No private catalogue available. Pull with a live Shatach key first.");
  return admin.storage.from(bucket);
}

export async function shatachCatalogue(admin: SupabaseClient, action: unknown) {
  if (action !== "pull" && action !== "saved") return reply({ error: "Unknown action." }, 400);
  try {
    if (action === "saved") {
      const store = await privateStorage(admin, false);
      const { data } = await store.download(object);
      check(data && data.size <= maxBytes + 1024, "No saved Shatach catalogue available.");
      const saved = JSON.parse(await data.text());
      check(saved.test === false && Array.isArray(saved.products) && Number.isFinite(Date.parse(saved.fetchedAt)));
      return reply({ ...saved, products: saved.products.map(product), saved: true });
    }
    const result = await pull(process.env.SHATACH_API_KEY?.trim() || demo);
    if (result.test) return reply({ ...result, saved: false });
    const store = await privateStorage(admin, true);
    const { error } = await store.upload(object, Buffer.from(JSON.stringify(result)), {
      contentType: "application/json", upsert: true, cacheControl: "0",
    });
    check(!error, "Could not save the private supplier catalogue. Check Supabase Storage.");
    return reply({ ...result, saved: true });
  } catch (error) {
    return reply({ error: error instanceof ImportError ? error.message :
      "Could not complete the Shatach import. Check the connection and retry." }, 502);
  }
}
