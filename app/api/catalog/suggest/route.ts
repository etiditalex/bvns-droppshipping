import { storeTitle } from "@/lib/dropship/store-title";
import { publicClient } from "@/lib/supabase/public";

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams.get("q")?.trim() || "";
  const words =
    q
      .normalize("NFKC")
      .toLowerCase()
      .match(/[\p{L}\p{N}]+/gu) || [];
  if (q.length > 100 || words.join("").length < 2 || words.length > 10)
    return Response.json([]);
  const db = publicClient();
  if (!db) return Response.json([]);
  let query = db
    .from("products")
    .select("id,name,image_url,shop_price,source")
    .eq("is_active", true)
    .eq("in_stock", true)
    .gt("shop_price", 0);
  for (const word of new Set(words))
    query = query.ilike("name", "%" + word + "%");
  const { data, error } = await query
    .order("orders_count", { ascending: false })
    .order("id", { ascending: false })
    .limit(60);
  if (error) return Response.json([], { status: 503 });
  const phrase = words.join(" ");
  function rank(name: string) {
    const title = name
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}]+/gu, " ")
      .trim();
    if (title === phrase) return 0;
    if (title.startsWith(phrase)) return 1;
    if (title.includes(" " + phrase)) return 2;
    if (words.every((word) => (" " + title).includes(" " + word))) return 3;
    return 4;
  }
  const seen = new Set<string>();
  const results = data
    .sort((a, b) => rank(a.name) - rank(b.name))
    .filter((row) => {
      const key = row.name.trim().toLowerCase();
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    })
    .slice(0, 6)
    .map((row) => ({
      id: row.id,
      name: row.source === "catalog" ? row.name : storeTitle(row.name),
      price: row.shop_price,
      image: row.image_url?.startsWith("https://") ? row.image_url : "",
    }));
  return Response.json(results, {
    headers: { "Cache-Control": "private, max-age=30" },
  });
}
