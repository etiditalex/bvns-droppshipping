import { adminClient } from "@/lib/supabase/admin";
import { dispatchDeals, dispatchImportDigest } from "@/lib/email/dispatch-deals";
export const maxDuration = 60;
export const dynamic = "force-dynamic";

// Dashboard campaigns recover immediately. Import newsletters send at most once a day.
export async function GET(req: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret || req.headers.get("authorization") !== "Bearer " + secret)
    return new Response(null, { status: 401 });
  if (process.env.HOT_DEALS_ENABLED !== "true")
    return Response.json({ disabled: true });
  const db = adminClient();
  if (!db || !process.env.RESEND_API_KEY)
    return new Response(null, { status: 503 });
  const { data, error } = await db
    .from("hot_deal_jobs")
    .select("id")
    .not("campaign_subject", "is", null)
    .is("completed_at", null)
    .lt("lease_until", new Date().toISOString())
    .order("created_at")
    .limit(30);
  if (error) return new Response(null, { status: 503 });
  let accepted = 0,
    failed = 0;
  for (const job of data) {
    try {
      accepted += await dispatchDeals(db, job.id);
    } catch {
      failed++;
    }
    await new Promise((resolve) => setTimeout(resolve, 650));
  }
  try {
    accepted += await dispatchImportDigest(db);
  } catch {
    failed++;
  }
  return Response.json({ accepted, failed }, { status: failed ? 503 : 200 });
}
