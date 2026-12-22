import { SITE_URL } from "@/lib/site";
import { productPath, shopDepartmentPath } from "@/lib/dropship/shop-search";
import { getShopDepartments } from "@/lib/dropship/departments-server";
import { publicClient } from "@/lib/supabase/public";

const size = 5000;
const batch = 500;
const escapeXml = (value: string) =>
  value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
function xml(data: string) {
  return new Response('<?xml version="1.0" encoding="UTF-8"?>\n' + data, {
    headers: {
      "Content-Type": "application/xml; charset=utf-8",
      "Cache-Control":
        "public, max-age=0, s-maxage=900, stale-while-revalidate=60",
    },
  });
}
export function temporarilyUnavailable() {
  return new Response("Sitemap temporarily unavailable", {
    status: 503,
    headers: { "Cache-Control": "no-store", "Retry-After": "300" },
  });
}
const ns = "http://www.sitemaps.org/schemas/sitemap/0.9";
export async function sitemapIndex() {
  const db = publicClient();
  if (!db) return temporarilyUnavailable();
  const { count, error } = await db
    .from("products")
    .select("id", { head: true, count: "exact" })
    .eq("is_active", true);
  if (error || count === null) return temporarilyUnavailable();
  const parts = [
    "pages",
    ...Array.from(
      { length: Math.ceil(count / size) },
      (_, i) => "products-" + (i + 1),
    ),
  ];
  return xml(
    '<sitemapindex xmlns="' +
      ns +
      '">' +
      parts
        .map(
          (part) =>
            "<sitemap><loc>" +
            escapeXml(SITE_URL + "/sitemaps/" + part + ".xml") +
            "</loc></sitemap>",
        )
        .join("\n") +
      "</sitemapindex>",
  );
}
function entry(path: string, image?: string) {
  let img = "";
  if (image && image.length < 2048) {
    try {
      const url = new URL(image, SITE_URL);
      if (url.protocol === "https:")
        img =
          "<image:image><image:loc>" +
          escapeXml(url.href) +
          "</image:loc></image:image>";
    } catch {
      /* Skip malformed supplier images. */
    }
  }
  return "<url><loc>" + escapeXml(SITE_URL + path) + "</loc>" + img + "</url>";
}
export async function sitemapPart(part: string) {
  const entries: string[] = [];
  const invalid = () => new Response("Unknown sitemap", { status: 404 });
  if (part === "pages.xml") {
    for (const path of [
      "/",
      "/shipping",
      "/cookies",
      "/privacy",
      "/terms",
      "/returns",
      "/contact",
    ])
      entries.push(entry(path));
    for (const d of await getShopDepartments())
      entries.push(entry(shopDepartmentPath(d)));
  } else {
    const match = /^products-([1-9]\d{0,4})\.xml$/.exec(part);
    if (!match) return invalid();
    const db = publicClient();
    if (!db) return temporarilyUnavailable();
    const start = (Number(match[1]) - 1) * size;
    while (entries.length < size) {
      const from = start + entries.length;
      const { data, error } = await db
        .from("products")
        .select("id,image_url")
        .eq("is_active", true)
        .order("id")
        .range(from, Math.min(from + batch, start + size) - 1);
      if (error || !data) return temporarilyUnavailable();
      if (!data.length) break;
      for (const row of data)
        entries.push(entry(productPath(row.id), row.image_url));
    }
    if (!entries.length) return invalid();
  }
  return xml(
    '<urlset xmlns="' +
      ns +
      '" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">' +
      entries.join("\n") +
      "</urlset>",
  );
}
