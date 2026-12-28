import { shatachCatalogue } from "./shatach";
import { refreshShop } from "@/lib/shop-cache";
import { dispatchImportDigest } from "@/lib/email/dispatch-deals";
import { after, NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { checkDropshipImportRateLimit } from "@/lib/rate-limit";
import { pullEbayIntoCatalog } from "@/lib/dropship/ebay";
import {
  aliexpressConfigured,
  pullAliExpressIntoCatalog,
} from "@/lib/dropship/aliexpress";

export const maxDuration = 60;
export const dynamic = "force-dynamic";

/** Admin import from the supplier catalog. */
export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;

  const limit = checkDropshipImportRateLimit(auth.userId);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many imports. Wait a few minutes and try again." },
      {
        status: 429,
        headers: limit.retryAfter
          ? { "Retry-After": String(limit.retryAfter) }
          : undefined,
      },
    );
  }

  let body: {
    supplier?: string;
    action?: string;
    query?: string;
    category?: string;
    pageSize?: number;
  } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  if (body?.supplier === "shatach") return shatachCatalogue(auth.admin, body.action);
  const query = String(body.query ?? "").trim();
  if (query.length < 2) {
    return NextResponse.json(
      { error: "Enter a keyword or a supplier product link." },
      { status: 400 },
    );
  }

  // Keep supplier imports available during rollout if the job table isn't installed yet.
  let campaignId: string | undefined;
  if (process.env.HOT_DEALS_ENABLED === "true" && process.env.RESEND_API_KEY) {
    const { error } = await auth.admin
      .from("hot_deal_jobs")
      .select("id")
      .limit(1);
    if (!error) campaignId = crypto.randomUUID();
    else console.error("Hot Deals queue unavailable", error.code);
  }
  const dispatch = () => {
    if (!campaignId) return;
    after(async () => {
      await dispatchImportDigest(auth.admin);
    });
  };
  if (body.supplier === "ebay") {
    const result = await pullEbayIntoCatalog(auth.admin, {
      campaignId,
      query,
      category:
        typeof body.category === "string"
          ? body.category.trim().slice(0, 80)
          : "",
      pageSize: body.pageSize ?? 30,
    });
    if (!result.preview && result.products.length > 0) {
      refreshShop();
      dispatch();
    }
    return NextResponse.json({
      ...result,
      pulled: result.preview ? 0 : result.products.length,
    });
  }
  if (body.supplier && body.supplier !== "aliexpress")
    return NextResponse.json({ error: "Unknown supplier." }, { status: 400 });
  if (!aliexpressConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        products: [],
        pulled: 0,
        error:
          "Set ALIEXPRESS_APP_KEY, ALIEXPRESS_APP_SECRET, and ALIEXPRESS_TRACKING_ID, then try again.",
      },
      { status: 400 },
    );
  }

  const result = await pullAliExpressIntoCatalog(auth.admin, {
    campaignId,
    query,
    category: body.category,
    pageSize: body.pageSize ?? 30,
  });
  if (result.products.length > 0) {
    refreshShop();
    dispatch();
  }

  return NextResponse.json({
    configured: result.configured,
    products: result.products,
    pulled: result.products.length,
    warning: result.warning ?? null,
    status: result.status ?? null,
  });
}
