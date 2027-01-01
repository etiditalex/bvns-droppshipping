import { storefrontPage, collections } from "./storefront-server";
import "server-only";
import { publicClient } from "@/lib/supabase/public";
import { mapProductRow, PUBLIC_COLUMNS, type Product } from "./catalog";
import { catalogMatcher, searchTerms } from "./search-match";

export type CatalogPage = {
  pins?: number[];
  hasTrends?: boolean;
  products: Product[];
  next: number | null;
};
export async function catalogPage(
  params: URLSearchParams,
  per = 24,
): Promise<CatalogPage> {
  const db = publicClient();
  if (!db) return { products: [], next: null };
  const idsParam = params.get("ids");
  if (idsParam !== null) {
    const ids = Array.from(
      new Set(
        idsParam
          .split(",")
          .map((value) => Number(value.trim()))
          .filter((id) => Number.isSafeInteger(id) && id > 0),
      ),
    ).slice(0, 30);
    if (!ids.length) return { products: [], next: null };
    const { data, error } = await db
      .from("products")
      .select(PUBLIC_COLUMNS)
      .eq("is_active", true)
      .in("id", ids);
    if (error) throw Error(error.message);
    const products = ((data ?? []) as Record<string, unknown>[]).map((row) =>
      mapProductRow(row),
    );
    return { products, next: null };
  }
  const q = params.get("q")?.trim() || "";
  const view = params.get("view"),
    department = params.get("department"),
    band = params.get("band"),
    sort = params.get("sort");
  const home = params.get("home") === "1";
  let offset = Number(params.get("offset") || 0);

  if (
    home &&
    !department &&
    !q &&
    !sort &&
    !band &&
    !params.has("sale") &&
    (!view || collections.includes(view))
  ) {
    return storefrontPage(offset, per, view || "");
  }
  const products: Product[] = [];
  const terms = searchTerms(q);
  if (q && !terms.length) return { products, next: null };
  const match = catalogMatcher(q);
  // Apply indexed filters first. Check device intent before returning a candidate.
  for (let pass = 0; pass < 4; pass++) {
    let rows = db.from("products").select(PUBLIC_COLUMNS).eq("is_active", true);
    if (q) rows = rows.contains("shop_terms", terms);
    if (department) rows = rows.eq("shop_department", department);
    if (home || department || params.has("stock"))
      rows = rows.eq("in_stock", true);
    if (home) rows = rows.neq("image_url", "").gt("shop_price", 0);
    if (view === "deals" || params.has("sale"))
      rows = rows.gt("shop_discount", 0);
    if (view === "budget") rows = rows.lt("shop_price", 1000);
    if (view === "rated") rows = rows.gt("rating", 0);
    if (view === "best") rows = rows.gt("orders_count", 0);
    if (band === "under") rows = rows.lt("shop_price", 2000);
    if (band === "mid")
      rows = rows.gte("shop_price", 2000).lte("shop_price", 5000);
    if (band === "over") rows = rows.gt("shop_price", 5000);
    if (sort === "price-asc" || sort === "price-desc")
      rows = rows.order("shop_price", { ascending: sort === "price-asc" });
    else if (sort === "rating" || view === "rated")
      rows = rows.order("rating", { ascending: false });
    else if (sort === "discount" || view === "deals")
      rows = rows.order("shop_discount", { ascending: false });
    else if (view === "best")
      rows = rows.order("orders_count", { ascending: false });
    else if (home)
      rows = rows
        .order("shop_supplier", { ascending: false })
        .order("sort_order");
    else if (!department) rows = rows.order("sort_order");
    const limit = q ? 64 : per + 1;
    const { data, error } = await rows
      .order("id")
      .range(offset, offset + limit - 1);
    if (error) throw Error(error.message);
    for (const row of data || []) {
      const p = mapProductRow(row);
      if (!q || match(String(row.name), p.price) || match(p.name, p.price)) {
        if (products.length === per) return { products, next: offset };
        products.push(p);
      }
      offset++;
    }
    if (!data || data.length < limit) return { products, next: null };
  }
  return { products, next: offset };
}
