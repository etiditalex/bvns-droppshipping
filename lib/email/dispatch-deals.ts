import type { SupabaseClient } from "@supabase/supabase-js";
import { Resend } from "resend";
import { hotDeals, HOT_DEALS_LIMIT } from "@/lib/email/hot-deals";
import { resendFrom } from "@/lib/email/deliver";
import {
  mergeDigestProducts,
  nairobiDate,
  nairobiDayStart,
} from "@/lib/email/import-digest";

type DealJob = {
  id: string;
  product_ids: number[];
  created_at: string;
  last_token: string | null;
  campaign_subject: string | null;
  accepted_count: number;
};

function enabled() {
  return !!process.env.RESEND_API_KEY && process.env.HOT_DEALS_ENABLED === "true";
}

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
  const campaign = job as DealJob;
  const automatic = !campaign.campaign_subject;
  const today = nairobiDate();
  const { data: items, error: lookup } = await db
    .from("products")
    .select("id,name,image_url,shop_price,shop_original")
    .in("id", campaign.product_ids)
    .eq("is_active", true)
    .eq("in_stock", true)
    .gt("shop_price", 0)
    .like("image_url", "https://%")
    .order("id", { ascending: false })
    .limit(HOT_DEALS_LIMIT);
  if (lookup) throw new Error("Hot Deals product lookup failed");
  const resend = new Resend(key);
  let cursor = campaign.last_token,
    accepted = 0;
  while (items.length) {
    let query = db
      .from("newsletter_subscribers")
      .select("email,unsubscribe_token")
      .is("unsubscribed_at", null)
      .eq("campaign_only", false)
      .order("unsubscribe_token")
      .limit(50);
    if (automatic) query = query.or(`last_digest.is.null,last_digest.lt.${today}`);
    else query = query.lte("created_at", campaign.created_at);
    if (cursor) query = query.gt("unsubscribe_token", cursor);
    const {
      data: rows,
      error,
    }: {
      data: { email: string; unsubscribe_token: string }[] | null;
      error: unknown;
    } = campaign.campaign_subject
      ? await db.rpc("campaign_batch", { campaign: id, cursor_token: cursor })
      : await query;
    if (error) throw new Error("Hot Deals subscriber lookup failed");
    if (!rows?.length) break;
    const batch = rows.map((r) => ({
      from: resendFrom(),
      to: r.email,
      ...hotDeals(items, r.unsubscribe_token, campaign.campaign_subject ?? undefined),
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
        ...(campaign.campaign_subject
          ? { accepted_count: campaign.accepted_count + accepted + rows.length }
          : {}),
      })
      .eq("id", id)
      .eq("lease_until", lease)
      .select("id")
      .single();
    if (saved.error) throw new Error("Hot Deals progress save failed");
    if (automatic) {
      const stamped = await db
        .from("newsletter_subscribers")
        .update({ last_digest: today })
        .in(
          "email",
          rows.map((r) => r.email),
        );
      if (stamped.error) throw new Error("Hot Deals digest stamp failed");
    }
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

/** Import newsletters: at most one send per Nairobi day. Dashboard campaigns stay immediate. */
export async function dispatchImportDigest(db: SupabaseClient) {
  if (!enabled()) return 0;
  const { data: sent, error: sentError } = await db
    .from("hot_deal_jobs")
    .select("id")
    .is("campaign_subject", null)
    .not("completed_at", "is", null)
    .gte("completed_at", nairobiDayStart())
    .limit(1)
    .maybeSingle();
  if (sentError) throw new Error("Unable to check today's import newsletter");
  if (sent) return 0;

  const { data: pending, error } = await db
    .from("hot_deal_jobs")
    .select("id,product_ids")
    .is("campaign_subject", null)
    .is("completed_at", null)
    .order("created_at");
  if (error) throw new Error("Unable to load import newsletter jobs");
  if (!pending?.length) return 0;

  const productIds = mergeDigestProducts(pending, HOT_DEALS_LIMIT);
  if (!productIds.length) return 0;
  const primary = pending[0].id;
  const extras = pending.slice(1).map((job) => job.id);
  const merged = await db
    .from("hot_deal_jobs")
    .update({ product_ids: productIds })
    .eq("id", primary)
    .is("completed_at", null)
    .select("id")
    .maybeSingle();
  if (merged.error || !merged.data) throw new Error("Unable to merge import newsletter");
  if (extras.length) {
    const cleared = await db.from("hot_deal_jobs").delete().in("id", extras);
    if (cleared.error) throw new Error("Unable to fold import newsletter jobs");
  }
  return dispatchDeals(db, primary);
}
