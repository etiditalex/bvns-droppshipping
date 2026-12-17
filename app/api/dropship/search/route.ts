import { HOME_FILL } from "@/lib/dropship/home-visual";
import { refreshShop } from "@/lib/shop-cache";
import { NextRequest, NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { checkDropshipSearchRateLimit, getClientIp } from "@/lib/rate-limit";
import { pullStorefront, suppliers } from "@/lib/dropship/suppliers";

export const dynamic = "force-dynamic";

/** Public shop search: pulls matching supplier products into the catalog. */
export async function GET(req: NextRequest) {
  const sources = suppliers();
  const configured = sources.aliexpress || sources.ebayPublic;
  const query = (req.nextUrl.searchParams.get("q") ?? "").trim();
  const category = (req.nextUrl.searchParams.get("category") ?? "").trim();
  if (!query) {
    return NextResponse.json({ configured, sources, products: [], pulled: 0 });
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
  const result = await pullStorefront(admin, { query, category: automatic ? category : undefined, automatic, pageSize: 20 });
  if (result.products.length > 0) refreshShop();
  return NextResponse.json({
    configured: result.configured,
    products: result.products,
    pulled: result.products.length,
    warning: result.warning ?? null,
    status: result.status ?? null,
  });
}
