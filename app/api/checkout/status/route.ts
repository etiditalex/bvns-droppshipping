import { NextRequest, NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { ORDER_REFERENCE_PATTERN } from "@/lib/orders";
import { settleOrder } from "@/lib/intasend";
import { checkOrderStatusRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Lets the cart page confirm a payment after IntaSend redirects back. Returns status only, no customer details. */
export async function GET(req: NextRequest) {
  const reference = (req.nextUrl.searchParams.get("ref") ?? "").trim();
  if (!ORDER_REFERENCE_PATTERN.test(reference)) {
    return NextResponse.json({ error: "Unknown order." }, { status: 404 });
  }

  const limit = checkOrderStatusRateLimit(getClientIp(req));
  if (!limit.allowed) {
    return NextResponse.json({ status: "pending" }, { status: 429 });
  }

  const admin = adminClient();
  if (!admin) return NextResponse.json({ status: "pending" }, { status: 503 });

  const status = await settleOrder(admin, reference, req.cookies.get('is_' + reference)?.value).catch(() => 'pending');
  if (!status) return NextResponse.json({ error: "Unknown order." }, { status: 404 });
  return NextResponse.json({ status }, { headers: { "Cache-Control": "no-store" } });
}
