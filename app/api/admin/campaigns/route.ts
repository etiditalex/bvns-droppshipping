import { after, NextRequest } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { parseAudience } from "@/lib/email/campaign-csv";
import { hotDeals, HOT_DEALS_LIMIT, type Deal } from "@/lib/email/hot-deals";
import { dispatchDeals } from "@/lib/email/dispatch-deals";
export const maxDuration = 60;
const fail = (error: string, status = 400) =>
  Response.json({ error }, { status });
const setup = () =>
  fail(
    "Apply database/email-campaigns.sql in Supabase after hot-deals.sql.",
    503,
  );
export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const [list, jobs] = await Promise.all([
    auth.admin.rpc("campaign_categories"),
    auth.admin
      .from("hot_deal_jobs")
      .select(
        "id,campaign_subject,recipient_count,accepted_count,created_at,completed_at,lease_until",
      )
      .not("campaign_subject", "is", null)
      .order("created_at", { ascending: false })
      .limit(15),
  ]);
  if (list.error || jobs.error) return setup();
  return Response.json({
    categories: list.data.map((r: { category: string }) => r.category),
    jobs: jobs.data,
    enabled:
      !!process.env.RESEND_API_KEY && process.env.HOT_DEALS_ENABLED === "true",
  });
}
export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const body = await req.json().catch(() => null);
  if (typeof body?.csv !== "string" || body.csv.length > 1000000)
    return fail("Upload a CSV up to 1 MB.");
  const title = typeof body.subject === "string" ? body.subject.trim() : "";
  if (!title || title.length > 120 || /[\x00-\x1f]/.test(title))
    return fail("Enter a subject up to 120 characters.");
  if (
    !Array.isArray(body.categories) ||
    !body.categories.length ||
    body.categories.length > HOT_DEALS_LIMIT ||
    body.categories.some(
      (v: unknown) => typeof v !== "string" || !v || v.length > 160,
    )
  )
    return fail("Select 1 to 10 categories.");
  const categories = Array.from(new Set<string>(body.categories));
  let audience;
  try {
    audience = parseAudience(body.csv);
  } catch (e) {
    return fail((e as Error).message);
  }
  const groups = await Promise.all(
    categories.map((category) =>
      auth.admin
        .from("products")
        .select("id,name,image_url,shop_price,shop_original")
        .eq("category", category)
        .eq("is_active", true)
        .eq("in_stock", true)
        .gt("shop_price", 0)
        .like("image_url", "https://%")
        .order("id", { ascending: false })
        .limit(HOT_DEALS_LIMIT),
    ),
  );
  if (groups.some((g) => g.error || !g.data?.length))
    return fail(
      "A selected category has no available products. Refresh the list.",
    );
  const items: Deal[] = [];
  for (let i = 0; i < HOT_DEALS_LIMIT; i++)
    for (const group of groups) {
      const product = group.data?.[i];
      if (product && items.length < HOT_DEALS_LIMIT) items.push(product);
    }
  items.sort((a, b) => b.id - a.id);
  const ids = items.map((p) => p.id);
  const send = body.action === "send";
  if (send) {
    if (!process.env.RESEND_API_KEY || process.env.HOT_DEALS_ENABLED !== "true")
      return fail("Enable Hot Deals and configure Resend before sending.", 503);
    if (
      body.consent !== true ||
      typeof body.id !== "string" ||
      !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.id)
    )
      return fail("Confirm permission to email these contacts.");
    if (JSON.stringify(ids) !== JSON.stringify(body.ids))
      return fail("Products changed. Preview the campaign again.", 409);
  }
  const { data: count, error } = await auth.admin.rpc("campaign_queue", {
    addresses: audience.addresses,
    campaign: send ? body.id : null,
    title,
    categories,
    products: ids,
    actor: auth.userId,
  });
  if (error) return setup();
  if (send) {
    if (!count) return fail("No eligible recipients.");
    after(async () => {
      await dispatchDeals(auth.admin, body.id);
    });
    return Response.json({ queued: count });
  }
  return Response.json({
    count,
    invalid: audience.invalid,
    duplicates: audience.duplicates,
    excluded: audience.addresses.length - count,
    ids,
    html: hotDeals(items, "preview", title).html,
  });
}
