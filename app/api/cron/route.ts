import { adminClient } from "@/lib/supabase/admin";
import { checkPrices } from "@/lib/dropship/refresh-prices";

export const dynamic = "force-dynamic";
export const maxDuration = 60;
export async function POST(req: Request) {
  const ticket = req.headers
    .get("authorization")
    ?.match(/^Bearer ([0-9a-f-]{36})$/i)?.[1];
  if (!ticket) return new Response(null, { status: 401 });
  const db = adminClient();
  if (!db) return new Response(null, { status: 503 });
  const { data, error } = await db.rpc("consume_price_run", { ticket });
  if (error || data !== true) return new Response(null, { status: 403 });
  const start = Date.now();
  const results = [];
  for (let pass = 0; pass < 10 && Date.now() - start < 30000; pass++) {
    let count = 0;
    for (const source of ["aliexpress", "ebay"]) {
      if (Date.now() - start >= 30000) break;
      const cutoff = new Date(
        start - (source === "ebay" ? 24 : 6) * 3600000,
      ).toISOString();
      const { data, error } = await db
        .from("products")
        .select(
          "id,source,source_product_id,price_kes,original_price_kes,shop_price",
        )
        .eq("source", source)
        .eq("is_active", true)
        .or("supplier_attempt_at.is.null,supplier_attempt_at.lt." + cutoff)
        .order("supplier_attempt_at", { ascending: true, nullsFirst: true })
        .order("id")
        .limit(source === "aliexpress" ? 20 : 6);
      if (error)
        return Response.json(
          { error: "Price queue unavailable" },
          { status: 503 },
        );
      if (!data?.length) continue;
      count += data.length;
      const batch = await checkPrices(db, data, true);
      results.push({ source, count: data.length, ...batch });
      if (batch.errors) return Response.json({ results }, { status: 503 });
    }
    if (!count) break;
  }
  return Response.json({ results });
}
