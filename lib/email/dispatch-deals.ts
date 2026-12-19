import type { SupabaseClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { hotDeals, HOT_DEALS_LIMIT } from "@/lib/email/hot-deals";
import { resendFrom } from "@/lib/email/deliver";

// An atomic lease prevents the immediate worker and recovery cron from overlapping.
export async function dispatchDeals(db: SupabaseClient, id: string) {
  const key = process.env.RESEND_API_KEY;
  if (!key || process.env.HOT_DEALS_ENABLED !== "true") return 0;
  const lease = new Date(Date.now() + 120000).toISOString();
  const { data: job, error } = await db
    .from("hot_deal_jobs")
    .update({ lease_until: lease })
    .eq("id", id)
    .is("completed_at", null)
    .lt("lease_until", new Date().toISOString())
    .select("*")
    .maybeSingle();
  if (error) throw new Error("Unable to claim Hot Deals job");
  if (!job) return 0;
  const { data: items, error: lookup } = await db
    .from("products")
    .select("id,name,image_url,shop_price,shop_original")
    .in("id", job.product_ids)
    .eq("is_active", true)
    .eq("in_stock", true)
    .gt("shop_price", 0)
    .like("image_url", "https://%")
    .order("id", { ascending: false })
    .limit(HOT_DEALS_LIMIT);
  if (lookup) throw new Error("Hot Deals product lookup failed");
  const resend = new Resend(key);
  let cursor = job.last_token,
    accepted = 0;
  while (items.length) {
    let query = db
      .from("newsletter_subscribers")
      .select("email,unsubscribe_token")
      .is("unsubscribed_at", null)
      .lte("created_at", job.created_at)
      .order("unsubscribe_token")
      .limit(50);
    if ("campaign_subject" in job) query = query.eq("campaign_only", false);
    if (cursor) query = query.gt("unsubscribe_token", cursor);
    const {
      data: rows,
      error,
    }: {
      data: { email: string; unsubscribe_token: string }[] | null;
      error: unknown;
    } = job.campaign_subject
      ? await db.rpc("campaign_batch", { campaign: id, cursor_token: cursor })
      : await query;
    if (error) throw new Error("Hot Deals subscriber lookup failed");
    if (!rows?.length) break;
    const batch = rows.map((r) => ({
      from: resendFrom(),
      to: r.email,
      ...hotDeals(items, r.unsubscribe_token, job.campaign_subject),
    }));
    const result = await resend.batch.send(batch, {
      idempotencyKey: "hot-" + id + "-" + (cursor || "start"),
    });
    if (result.error || result.data?.data.length !== rows.length)
      throw new Error(
        "Hot Deals send failed: " + (result.error?.name || "partial batch"),
      );
    cursor = rows[rows.length - 1].unsubscribe_token;
    const saved = await db
      .from("hot_deal_jobs")
      .update({
        last_token: cursor,
        ...(job.campaign_subject
          ? { accepted_count: job.accepted_count + accepted + rows.length }
          : {}),
      })
      .eq("id", id)
      .eq("lease_until", lease)
      .select("id")
      .single();
    if (saved.error) throw new Error("Hot Deals progress save failed");
    accepted += rows.length;
    if (rows.length < 50) break;
    await new Promise((resolve) => setTimeout(resolve, 650));
  }
  const done = await db
    .from("hot_deal_jobs")
    .update({ completed_at: new Date().toISOString() })
    .eq("id", id)
    .eq("lease_until", lease);
  if (done.error) throw new Error("Hot Deals completion save failed");
  return accepted;
}
