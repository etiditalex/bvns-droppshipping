import { cache } from "react";
import { publicClient } from "@/lib/supabase/public";
import {
  mapSupplierCategory,
  shopDepartmentByCategory,
  type ShopDepartment,
} from "./shop-search";

export const getShopDepartments = cache(async () => {
  const departments = new Map<string, ShopDepartment>();
  const db = publicClient();
  if (db) {
    for (let from = 0; ; from += 500) {
      const { data, error } = await db
        .from("shop_departments")
        .select("shop_department")
        .order("shop_department")
        .range(from, from + 499);
      if (error) throw Error(error.message);
      if (!data?.length) break;
      for (const row of data) {
        const id = mapSupplierCategory(String(row.shop_department || ""));
        if (!id) continue;
        const department = shopDepartmentByCategory(id);
        if (department && !departments.has(department.slug))
          departments.set(department.slug, department);
      }

      if (data.length < 500) break;
    }
  }
  return Array.from(departments.values());
});
