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
