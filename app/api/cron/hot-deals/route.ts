import { Resend } from "resend";
import { adminClient } from "@/lib/supabase/admin";
import { hotDeals } from "@/lib/email/hot-deals";
import { resendFrom } from "@/lib/email/deliver";
export const maxDuration = 60;
export const dynamic = "force-dynamic";
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== "Bearer " + secret)
    return new Response(null, { status: 401 });
  if (process.env.HOT_DEALS_ENABLED !== "true")
    return Response.json({ disabled: true });
  const db = adminClient(),
    key = process.env.RESEND_API_KEY;
  const fail = () =>
    Response.json({ error: "Digest incomplete" }, { status: 503 });
  if (!db || !key) return fail();
  const now = new Date(),
    end = new Date(now);
  end.setUTCHours(6, 0, 0, 0);
  if (end > now) end.setUTCDate(end.getUTCDate() - 1);
  const day = end.toISOString().slice(0, 10);
  const start = new Date(end.getTime() - 86400000);
  const { data: items, error } = await db
    .from("products")
    .select("id,name,image_url,shop_price,shop_original")
    .in("source", ["aliexpress", "ebay"])
    .eq("is_active", true)
    .eq("in_stock", true)
    .gt("shop_price", 0)
    .like("image_url", "https://%")
    .gte("created_at", start.toISOString())
    .lt("created_at", end.toISOString())
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .limit(4);
  if (error) return fail();
  if (!items.length) return Response.json({ accepted: 0 });
  const resend = new Resend(key);
  let accepted = 0;
  // Read unsent recipients in a stable order so a retry resumes after completed batches.
  while (true) {
    const { data: rows, error } = await db
      .from("newsletter_subscribers")
      .select("email,unsubscribe_token")
      .is("unsubscribed_at", null)
      .lt("created_at", end.toISOString())
      .or("last_digest.is.null,last_digest.lt." + day)
      .order("unsubscribe_token")
      .limit(50);
    if (error) return fail();
    if (!rows.length) break;
    const batch = rows.map((r) => ({
      from: resendFrom(),
      to: r.email,
      ...hotDeals(items, r.unsubscribe_token),
    }));
    const result = await resend.batch.send(batch, {
      idempotencyKey: "hot-" + day + "-" + rows[0].unsubscribe_token,
    });
    if (result.error || result.data?.data.length !== rows.length) return fail();
    const update = await db
      .from("newsletter_subscribers")
      .update({ last_digest: day })
      .in(
        "unsubscribe_token",
        rows.map((r) => r.unsubscribe_token),
      );
    if (update.error) return fail();
    accepted += rows.length;
    if (rows.length < 50) break;
    await new Promise((resolve) => setTimeout(resolve, 650));
  }
  return Response.json({ accepted });
}
