import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { SHOP_DEPARTMENTS, categoryForImportQuery } from "./shop-search";

async function storedCategories(admin: SupabaseClient): Promise<string[]> {
  const found = new Set<string>();
  let lastId = 0;
  for (let page = 0; page < 30; page += 1) {
    const { data, error } = await admin.from("products").select("id,category").gt("id", lastId).order("id").limit(500);
    if (error || !data?.length) break;
    for (const row of data) {
      const name = String(row.category ?? "").trim();
      if (name) found.add(name);
    }
    const nextId = Number(data[data.length - 1].id);
    if (!Number.isInteger(nextId) || nextId <= lastId) break;
    lastId = nextId;
    if (data.length < 500) break;
  }
  return [...found];
}

/** The department chosen in admin, or the department the search words match. */
export async function detectImportCategory(admin: SupabaseClient, query: string, chosen?: string): Promise<string> {
  const picked = String(chosen ?? "").trim().replace(/\s+/g, " ");
  if (picked) return picked.slice(0, 80);
  const matched = categoryForImportQuery(query, await storedCategories(admin));
  return matched ? matched.slice(0, 80) : "";
}

/** Move products saved under a supplier label into the department that label or name matches. */
export async function refileStoredProducts(admin: SupabaseClient): Promise<{ updated: number; kept: number }> {
  const preferred = new Set(SHOP_DEPARTMENTS.map((department) => department.id.toLowerCase()));
  let updated = 0;
  let kept = 0;
  let lastId = 0;
  for (let page = 0; page < 40; page += 1) {
    const { data, error } = await admin.from("products").select("id,name,category").gt("id", lastId).order("id").limit(200);
    if (error) throw new Error(error.message);
    if (!data?.length) break;
    const groups = new Map<string, number[]>();
    for (const row of data) {
      const current = String(row.category ?? "").trim();
      const id = Number(row.id);
      if (!Number.isInteger(id) || id <= 0) continue;
      if (preferred.has(current.toLowerCase())) {
        kept += 1;
        continue;
      }
      const next = categoryForImportQuery(current) || categoryForImportQuery(String(row.name ?? ""));
      if (!next || next.toLowerCase() === current.toLowerCase()) {
        kept += 1;
        continue;
      }
      const ids = groups.get(next) ?? [];
      ids.push(id);
      groups.set(next, ids);
    }
    for (const [category, ids] of groups) {
      const { error: updateError } = await admin.from("products").update({ category }).in("id", ids);
      if (updateError) throw new Error(updateError.message);
      updated += ids.length;
    }
    const nextId = Number(data[data.length - 1].id);
    if (!Number.isInteger(nextId) || nextId <= lastId) break;
    lastId = nextId;
    if (data.length < 200) break;
  }
  return { updated, kept };
}
