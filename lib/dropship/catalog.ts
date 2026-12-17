import { DELIVERY_WINDOW } from "@/lib/dropship/shipping";
import type { SupabaseClient } from "@supabase/supabase-js";

export type ProductSource = "catalog" | "aliexpress" | "ebay";

export type Product = {
  id: number;
  name: string;
  price: number;
  originalPrice: number | null;
  image: string;
  gallery: string[];
  category: string;
  rating: number;
  reviews: number;
  orders: number;
  description: string;
  inStock: boolean;
  sizes: string[];
  colors: string[];
  source: ProductSource;
};

export const SUPPLIER_DEPARTMENTS = [
  { id: "Fashion", query: "women fashion clothes" },
  { id: "Beauty", query: "beauty skincare" },
  { id: "Home", query: "home decor" },
  { id: "Electronics", query: "electronics gadgets" },
  { id: "Computers", query: "15.6 inch laptop 16GB" },
  { id: "Accessories", query: "fashion accessories" },
  { id: "Sports", query: "sports fitness" },
  { id: "Kids", query: "kids clothes" },
  { id: "Shoes", query: "women shoes" },
  { id: "Bags", query: "travel bag" },
  { id: "Jewelry", query: "fashion jewelry" },
  { id: "Phone", query: "android smartphone 128GB" },
  { id: "Watches", query: "wrist watch" },
] as const;

/** AliExpress search phrase for a shop department. These are the queries the CMF shop used. */
export function supplierSearchForDepartment(id: string): { id: string; query: string } | null {
  const key = id.trim().toLowerCase();
  const match = SUPPLIER_DEPARTMENTS.find((item) => item.id.toLowerCase() === key);
  return match ? { id: match.id, query: match.query } : null;
}

/** Extra shillings added to dropshipping prices, on top of the supplier conversion. */
export const DROPSHIP_DEPARTMENT_MARKUP_KES: Record<string, number> = {
  fashion: 300,
  beauty: 100,
  electronics: 500,
  computers: 2500,
  accessories: 250,
  sports: 800,
  shoes: 500,
  bags: 500,
  phone: 3000,
  watches: 1000,
};

export function dropshipDepartmentMarkup(category: string): number {
  const amount = DROPSHIP_DEPARTMENT_MARKUP_KES[category.trim().toLowerCase()];
  return amount != null && amount > 0 ? amount : 0;
}

/** Storefront columns. Supplier links and IDs stay out of anything customers can load. */
export const PUBLIC_COLUMNS =
  "id,name,price_kes,original_price_kes,short_description,image_url,category,in_stock,available_sizes,available_colors,source,rating,review_count,orders_count,gallery_urls";

export function formatKes(amount: number): string {
  return `KSh ${Math.round(amount).toLocaleString("en-KE")}`;
}

export function discountPercent(price: number, originalPrice: number | null): number | null {
  if (originalPrice == null || originalPrice <= price) return null;
  const pct = Math.round(((originalPrice - price) / originalPrice) * 100);
  return pct >= 1 ? pct : null;
}

function asStringList(value: unknown): string[] {
  if (!Array.isArray(value)) return [];
  return value.map((item) => String(item ?? "").trim()).filter(Boolean);
}

export function shopSellingPrice(row: { price_kes?: unknown; source?: unknown; category?: unknown }): number {
  const base = Number(row.price_kes ?? 0);
  const extra = (row.source === "aliexpress" || row.source === "ebay") ? dropshipDepartmentMarkup(String(row.category ?? "")) : 0;
  return base + extra;
}

export function mapProductRow(row: Record<string, unknown>): Product {
  const source: ProductSource = row.source === "ebay" || row.source === "aliexpress" ? row.source : "catalog";
  const category = String(row.category ?? "");
  const markup = source !== "catalog" ? dropshipDepartmentMarkup(category) : 0;
  const ratingRaw = Number(row.rating ?? 0);
  const gallery = asStringList(row.gallery_urls).filter((url) => url.startsWith("https://"));
  const image = String(row.image_url ?? "");
  const price = shopSellingPrice(row);
  const originalBase = row.original_price_kes == null ? null : Number(row.original_price_kes);
  return {
    id: Number(row.id),
    name: String(row.name ?? ""),
    price,
    originalPrice: originalBase == null ? null : originalBase + markup,
    image,
    gallery: gallery.filter((url) => url !== image).slice(0, 6),
    category,
    rating: Number.isFinite(ratingRaw) ? ratingRaw : 0,
    reviews: Math.max(0, Math.trunc(Number(row.review_count ?? 0)) || 0),
    orders: Math.max(0, Math.trunc(Number(row.orders_count ?? 0)) || 0),
    description: source === "aliexpress"
      ? String(row.short_description ?? "").replace(/Delivery is usually 7[-\u2013]20 days\.$/, `Estimated delivery is ${DELIVERY_WINDOW}.`)
      : String(row.short_description ?? ""),
    inStock: Boolean(row.in_stock),
    sizes: asStringList(row.available_sizes),
    colors: asStringList(row.available_colors),
    source,
  };
}

export async function loadActiveProducts(supabase: SupabaseClient, limit = 1000, category?: string): Promise<Product[]> {
  let query = supabase.from("products").select(PUBLIC_COLUMNS).eq("is_active", true);
  if (category) query = query.ilike("category", category);
  const { data, error } = await query
    .order("sort_order", { ascending: true })
    .order("id", { ascending: true })
    .limit(limit);
  if (error) throw new Error(error.message || "Could not load products");
  return ((data ?? []) as Record<string, unknown>[]).map(mapProductRow);
}

export async function loadProductById(supabase: SupabaseClient, id: number): Promise<Product | null> {
  const { data, error } = await supabase
    .from("products")
    .select(PUBLIC_COLUMNS)
    .eq("is_active", true)
    .eq("id", id)
    .maybeSingle();
  if (error) throw new Error(error.message || "Could not load product");
  return data ? mapProductRow(data as Record<string, unknown>) : null;
}
