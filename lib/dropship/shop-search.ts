import { SITE_NAME, SITE_URL } from "@/lib/site";

export type ShopDepartment = {
  id: string;
  slug: string;
  /** Phrase people type into Google when looking for this department in Kenya. */
  query: string;
  title: string;
  description: string;
};

const PREFERRED_CATEGORY_NAMES = [
  "Consumer Electronics",
  "TV, Video & Home Audio",
  "TV & Video",
  "TVs",
  "DVD & Blu-ray Players",
  "Home Theater Projectors",
  "Satellite TV Receivers",
  "Computers/Tablets & Networking",
  "Home & Garden",
  "Movies & TV",
  "Collectibles",
  "Cell Phones & Accessories",
  "Business & Industrial",
  "Everything Else",
  "Crafts",
  "Dolls & Bears",
  "Health & Beauty",
  "Toys & Hobbies",
  "Baby",
  "Cameras & Photo",
  "Specialty Services",
  "Musical Instruments & Gear",
  "Clothing, Shoes & Accessories",
] as const;

function categorySlug(value: string): string {
  return value
    .trim()
    .toLowerCase()
    .normalize("NFKC")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/^-+|-+$/g, "");
}

/** Categories the shop imports into. A search for one of these names files products there. */
export const SHOP_DEPARTMENTS: readonly ShopDepartment[] = PREFERRED_CATEGORY_NAMES.map((id) => ({
  id,
  slug: categorySlug(id),
  query: id,
  title: id,
  description: `Shop ${id} in Kenya at ${SITE_NAME}. Prices in Kenya shillings.`,
}));

export function shopDepartmentBySlug(slug: string): ShopDepartment | null {
  const key = slug.trim().toLowerCase();
  return SHOP_DEPARTMENTS.find((department) => department.slug === key) ?? null;
}

export function shopDepartmentByCategory(category: string): ShopDepartment | null {
  const key = category.trim().toLowerCase();
  const known = SHOP_DEPARTMENTS.find((department) => department.id.toLowerCase() === key || department.slug === key);
  if (known) return known;
  const id = category.trim();
  const slug = categorySlug(id);
  if (!slug) return null;
  return {
    id,
    slug,
    title: id,
    query: id,
    description: `Shop ${id} in Kenya at ${SITE_NAME}. View products and prices in Kenyan shillings.`,
  };
}

const CATEGORY_ALIASES: readonly { id: string; test: RegExp }[] = [
  { id: "Home Theater Projectors", test: /\b(?:projectors?|home\s+theat(?:er|re))\b/i },
  { id: "Satellite TV Receivers", test: /\bsatellite\b/i },
  { id: "DVD & Blu-ray Players", test: /\b(?:dvd|blu-?ray)\b/i },
  { id: "TV, Video & Home Audio", test: /\b(?:home\s+audio|sound\s*bars?)\b/i },
  { id: "TVs", test: /\b(?:tvs?|televisions?)\b/i },
  { id: "TV & Video", test: /\btv\s+(?:and|&)\s+video\b/i },
  { id: "Computers/Tablets & Networking", test: /\b(?:computers?|laptops?|notebooks?|tablets?|macbooks?|networking)\b/i },
  { id: "Cell Phones & Accessories", test: /\b(?:smart\s*phones?|cell\s*phones?|mobile\s*phones?|iphones?|phones?)\b/i },
  { id: "Cameras & Photo", test: /\b(?:cameras?|photography)\b/i },
  { id: "Home & Garden", test: /\b(?:furnitures?|gardens?|kitchens?|homes?|office\s+furniture|home\s+decor)\b/i },
  { id: "Movies & TV", test: /\b(?:movies?|films?)\b/i },
  { id: "Clothing, Shoes & Accessories", test: /\b(?:clothing|clothes|apparels?|fashions?|shoes?|sneakers?|dresses?|accessories)\b/i },
  { id: "Health & Beauty", test: /\b(?:skincare|make-?up|cosmetics?|beauty)\b/i },
  { id: "Toys & Hobbies", test: /\b(?:toys?|hobbies|hobby)\b/i },
  { id: "Baby", test: /\b(?:babies|baby|infants?|newborns?)\b/i },
  { id: "Musical Instruments & Gear", test: /\b(?:guitars?|pianos?|musical|instruments?)\b/i },
  { id: "Dolls & Bears", test: /\b(?:dolls?|teddy\s+bears?)\b/i },
  { id: "Crafts", test: /\bcrafts?\b/i },
  { id: "Collectibles", test: /\bcollectibles?\b/i },
  { id: "Consumer Electronics", test: /\b(?:electronics?|gadgets?)\b/i },
  { id: "Business & Industrial", test: /\b(?:industrial|machinery)\b/i },
];

function phraseIn(haystack: string, needle: string): boolean {
  const name = needle.trim().toLowerCase();
  if (name.length < 3) return false;
  const escaped = name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  return new RegExp(`(?:^|\\b)${escaped}(?:$|\\b)`, "i").test(haystack);
}

function canonicalCategory(name: string): string {
  return SHOP_DEPARTMENTS.find((department) => department.id.toLowerCase() === name.trim().toLowerCase())?.id ?? name.trim();
}

/** Match an import search to a preferred department, or to a category already stored on products. */
export function categoryForImportQuery(query: string, stored: readonly string[] = []): string | null {
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (q.length < 2 || /^https?:/i.test(query.trim()) || /^\d{6,}$/.test(q)) return null;

  const storedNames = stored.map((name) => name.trim()).filter(Boolean);
  const preferredExact = SHOP_DEPARTMENTS.find(
    (department) => department.id.toLowerCase() === q || department.slug === categorySlug(q)
  );
  if (preferredExact) return preferredExact.id;

  const preferredHit = SHOP_DEPARTMENTS
    .filter((department) => phraseIn(q, department.id))
    .sort((a, b) => b.id.length - a.id.length)[0];
  if (preferredHit) return preferredHit.id;

  const alias = CATEGORY_ALIASES.find((entry) => entry.test.test(q));
  if (alias) return alias.id;

  const storedExact = storedNames.find((name) => name.toLowerCase() === q || categorySlug(name) === categorySlug(q));
  if (storedExact) return canonicalCategory(storedExact);

  const storedHit = storedNames
    .filter((name) => phraseIn(q, name))
    .sort((a, b) => b.length - a.length)[0];
  return storedHit ? canonicalCategory(storedHit) : null;
}

/** The department a saved product belongs on. The product name wins over a broad supplier label. */
export function departmentForProduct(category: string, name = ""): ShopDepartment | null {
  const fromName = name.trim().length >= 2 ? categoryForImportQuery(name) : null;
  const fromCategory = category.trim() ? categoryForImportQuery(category) : null;
  const id = fromName || fromCategory;
  if (id) return shopDepartmentByCategory(id);
  return shopDepartmentByCategory(category);
}

/** Use a preferred category when the supplier name is exactly one of them. Otherwise keep the supplier name. */
export function mapSupplierCategory(raw: string): string | null {
  const known = shopDepartmentBySlug(categorySlug(raw)) ?? SHOP_DEPARTMENTS.find((department) => department.id.toLowerCase() === raw.trim().toLowerCase());
  return known?.id ?? null;
}

/** The category chosen in admin, or the supplier's own category, kept as its own department. */
export function normalizeShopDepartment(supplierCategory: string, preferred?: string): string {
  const chosen = String(preferred ?? "").trim().replace(/\s+/g, " ");
  if (chosen) return mapSupplierCategory(chosen) ?? chosen.slice(0, 80);
  const supplier = supplierCategory.trim().replace(/\s+/g, " ");
  return mapSupplierCategory(supplier) ?? (supplier.slice(0, 80) || "General");
}

export function shopDepartmentPath(department: ShopDepartment): string {
  return `/department/${department.slug}`;
}

export function shopDepartmentUrl(department: ShopDepartment): string {
  return `${SITE_URL}${shopDepartmentPath(department)}`;
}

export function productPath(id: number): string {
  return `/product/${id}`;
}
