import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";
import { departmentForProduct, categoryForImportQuery } from "./shop-search";

async function storedCategories(admin: SupabaseClient): Promise<string[]> {
  const found = new Set<string>();
  for(let from=0;;from+=500){
    const {data,error}=await admin.from("shop_stored_categories").select("category").order("category").range(from,from+499);
    if(error)throw Error(error.message);
    for(const row of data||[])if(row.category)found.add(row.category);
    if(!data||data.length<500)break;
  }
  return [...found];
}

/** The department chosen in admin, or the department the search words match. */
export async function detectImportCategory(admin: SupabaseClient, query: string, chosen?: string): Promise<string> {
  const picked = String(chosen ?? "").trim().replace(/\s+/g, " ");
  if (picked) return picked.slice(0, 80);
  const matched = categoryForImportQuery(query) || categoryForImportQuery(query, await storedCategories(admin));
  return matched ? matched.slice(0, 80) : "";
}

/** Move products saved under a supplier label into the department that label or name matches. */
export async function refileStoredProducts(admin: SupabaseClient): Promise<{ updated: number; kept: number }> {
  let updated = 0;
  let kept = 0;
  let lastId = 0;
  for (;;) {
    const { data, error } = await admin.from("products").select("id,name,category").gt("id", lastId).order("id").limit(200);
    if (error) throw new Error(error.message);
    if (!data?.length) break;
    const groups = new Map<string, number[]>();
    for (const row of data) {
      const current = String(row.category ?? "").trim();
      const id = Number(row.id);
      if (!Number.isInteger(id) || id <= 0) continue;
      const next = departmentForProduct(current, String(row.name ?? ""))?.id ?? "";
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
