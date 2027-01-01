import { NextRequest, NextResponse } from "next/server";
import { customer } from "@/lib/customer";
import { adminClient } from "@/lib/supabase/admin";
import { CHECKOUT_REFERENCE_PATTERN } from "@/lib/orders";
import { settleOrder } from "@/lib/intasend";
import { estimatedDeliveryDate } from "@/lib/google-customer-reviews";
import { checkOrderStatusRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

/** Returns Google Customer Reviews fields for the signed-in owner of a paid order. */
export async function GET(req: NextRequest) {
  const reference = (req.nextUrl.searchParams.get("ref") ?? "").trim();
  if (!CHECKOUT_REFERENCE_PATTERN.test(reference)) {
    return NextResponse.json({ error: "Unknown order." }, { status: 404 });
  }

  const limit = checkOrderStatusRateLimit(getClientIp(req));
  if (!limit.allowed) {
    return NextResponse.json({ status: "pending" }, { status: 429 });
  }

  const account = await customer();
  const admin = adminClient();
  if (!account || !admin) {
    return NextResponse.json({ error: "Sign in to view this order." }, { status: 401 });
  }

  if (!reference.startsWith("bvns-pp-")) {
    await settleOrder(admin, reference, req.cookies.get("is_" + reference)?.value).catch(() => null);
  }

  const { data: order } = await admin
    .from("orders")
    .select("reference,status,email,paid_at,created_at,customer_id")
    .eq("reference", reference)
    .eq("customer_id", account.id)
    .maybeSingle();

  if (!order) return NextResponse.json({ error: "Unknown order." }, { status: 404 });

  const paid = order.status === "paid" || order.status === "review";
  return NextResponse.json(
    {
      status: order.status,
      ...(paid
        ? {
            order_id: order.reference,
            email: order.email,
            delivery_country: "KE",
            estimated_delivery_date: estimatedDeliveryDate(order.paid_at || order.created_at),
          }
        : {}),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}
