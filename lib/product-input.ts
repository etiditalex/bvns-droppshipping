export const ADMIN_PRODUCT_COLUMNS =
  "id,name,shop_price,price_kes,original_price_kes,short_description,image_url,category,in_stock,is_active,sort_order,available_sizes,available_colors,source,source_product_id,source_url,created_at,updated_at";

export type ProductInput = {
  name: string;
  price_kes: number;
  original_price_kes: number | null;
  short_description: string;
  image_url: string;
  category: string;
  in_stock: boolean;
  is_active: boolean;
  sort_order: number;
  available_sizes: string[];
  available_colors: string[];
};

function list(raw: unknown, max: number): string[] {
  if (!Array.isArray(raw)) return [];
  return Array.from(new Set(raw.map((item) => String(item ?? "").trim().slice(0, 40)).filter(Boolean))).slice(0, max);
}

export function parseProductInput(raw: unknown): { ok: true; value: ProductInput } | { ok: false; error: string } {
  if (!raw || typeof raw !== "object") return { ok: false, error: "Invalid product." };
  const body = raw as Record<string, unknown>;
  const name = String(body.name ?? "").trim().slice(0, 180);
  const price = Math.trunc(Number(body.price_kes));
  const originalRaw = body.original_price_kes;
  const original = originalRaw === null || originalRaw === "" || originalRaw === undefined ? null : Math.trunc(Number(originalRaw));
  const image = String(body.image_url ?? "").trim();
  const sort = Math.trunc(Number(body.sort_order ?? 0));

  if (!name) return { ok: false, error: "Product name is required." };
  if (!Number.isFinite(price) || price < 0) return { ok: false, error: "Price must be a valid number." };
  if (original != null && (!Number.isFinite(original) || original < 0)) {
    return { ok: false, error: "Original price must be a valid number when set." };
  }
  if (!image.startsWith("https://")) return { ok: false, error: "Add a product image (upload one or paste an https:// link)." };

  return {
    ok: true,
    value: {
      name,
      price_kes: price,
      original_price_kes: original,
      short_description: String(body.short_description ?? "").trim().slice(0, 2000),
      image_url: image.slice(0, 1000),
      category: String(body.category ?? "").trim().slice(0, 80) || "General",
      in_stock: body.in_stock !== false,
      is_active: body.is_active !== false,
      sort_order: Number.isFinite(sort) ? sort : 0,
      available_sizes: list(body.available_sizes, 20),
      available_colors: list(body.available_colors, 30),
    },
  };
}
