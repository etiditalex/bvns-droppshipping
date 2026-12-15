import { HOME_FILL } from "@/lib/dropship/home-visual";
import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { adminClient } from "@/lib/supabase/admin";
import { checkDropshipImportRateLimit, checkDropshipSearchRateLimit, getClientIp } from "@/lib/rate-limit";
import { aliexpressConfigured, pullAliExpressIntoCatalog } from "@/lib/dropship/aliexpress";

export const dynamic = "force-dynamic";

/** Public shop search: pulls matching supplier products into the catalog. */
export async function GET(req: NextRequest) {
  const configured = aliexpressConfigured();
  const query = (req.nextUrl.searchParams.get("q") ?? "").trim();
  const category = (req.nextUrl.searchParams.get("category") ?? "").trim();
  if (!query) {
    return NextResponse.json({ configured, products: [], pulled: 0 });
  }

  const limit = checkDropshipSearchRateLimit(getClientIp(req));
  if (!limit.allowed) {
    return NextResponse.json(
      { configured, products: [], pulled: 0, warning: "Too many supplier searches. Try again in a few minutes." },
      { status: 429, headers: limit.retryAfter ? { "Retry-After": String(limit.retryAfter) } : undefined }
    );
  }

  if (!configured) {
    return NextResponse.json({ configured: false, products: [], pulled: 0 });
  }

  const admin = adminClient();
  if (!admin) {
    return NextResponse.json(
      { configured: true, products: [], pulled: 0, warning: "Shop storage is not configured on the server." },
      { status: 500 }
    );
  }

  const automatic = req.nextUrl.searchParams.get("fill") === "1" && HOME_FILL.some(c => c.department === category && c.query === query);
  const result = await pullAliExpressIntoCatalog(admin, { query, category, automatic, pageSize: 20 });
  return NextResponse.json({
    configured: result.configured,
    products: result.products,
    pulled: result.products.length,
    warning: result.warning ?? null,
    status: result.status ?? null,
  });
}

/** Admin import from the supplier catalog. */
export async function POST(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;

  const limit = checkDropshipImportRateLimit(auth.userId);
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many imports. Wait a few minutes and try again." },
      { status: 429, headers: limit.retryAfter ? { "Retry-After": String(limit.retryAfter) } : undefined }
    );
  }

  let body: { query?: string; category?: string; pageSize?: number } = {};
  try {
    body = (await req.json()) as typeof body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const query = String(body.query ?? "").trim();
  if (query.length < 2) {
    return NextResponse.json({ error: "Enter a keyword or an AliExpress product link." }, { status: 400 });
  }

  if (!aliexpressConfigured()) {
    return NextResponse.json(
      {
        configured: false,
        products: [],
        pulled: 0,
        error: "Set ALIEXPRESS_APP_KEY, ALIEXPRESS_APP_SECRET, and ALIEXPRESS_TRACKING_ID, then try again.",
      },
      { status: 400 }
    );
  }

  const result = await pullAliExpressIntoCatalog(auth.admin, {
    query,
    category: body.category,
    pageSize: body.pageSize ?? 30,
  });

  return NextResponse.json({
    configured: result.configured,
    products: result.products,
    pulled: result.products.length,
    warning: result.warning ?? null,
    status: result.status ?? null,
  });
}
