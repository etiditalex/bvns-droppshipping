import type { MetadataRoute } from "next";
import { getShopDepartments } from "@/lib/dropship/departments-server";
import { productPath, shopDepartmentPath } from "@/lib/dropship/shop-search";
import { publicClient } from "@/lib/supabase/public";
import { SITE_URL } from "@/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const entries: MetadataRoute.Sitemap = [
    { url: SITE_URL, lastModified: now, changeFrequency: "daily", priority: 1 },
    { url: `${SITE_URL}/shipping`, lastModified: now, changeFrequency: "monthly", priority: 0.6 },
    { url: `${SITE_URL}/cookies`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/privacy`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
    { url: `${SITE_URL}/terms`, lastModified: now, changeFrequency: "yearly", priority: 0.2 },
    { url: `${SITE_URL}/contact`, lastModified: now, changeFrequency: "yearly", priority: 0.3 },
  ];

  for (const department of await getShopDepartments()) {
    entries.push({ url: `${SITE_URL}${shopDepartmentPath(department)}`, lastModified: now, changeFrequency: "daily", priority: 0.8 });
  }

  const db = publicClient();
  if (db) {
    let lastId = 0;
    while (entries.length < 45000) {
      const { data } = await db
        .from("products")
        .select("id, image_url")
        .eq("is_active", true)
        .gt("id", lastId)
        .order("id")
        .limit(1000);
      if (!data?.length) break;
      for (const item of data) {
        const image = typeof item.image_url === "string" && item.image_url.startsWith("https://") ? [item.image_url] : undefined;
        entries.push({
          url: `${SITE_URL}${productPath(item.id)}`,
          lastModified: now,
          changeFrequency: "weekly",
          priority: 0.6,
          images: image,
        });
      }
      lastId = data[data.length - 1].id;
      if (data.length < 1000) break;
    }
  }

  return entries;
}
