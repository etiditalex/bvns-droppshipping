import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { ORDER_REFERENCE_PATTERN } from "@/lib/orders";
import { settleOrder, validWebhookSignature } from "@/lib/paystack";

export const dynamic = "force-dynamic";

/** Paystack webhook. Set this URL in Paystack: Settings → API Keys & Webhooks. */
export async function POST(req: Request) {
  const rawBody = await req.text();
  if (
    !validWebhookSignature(rawBody, req.headers.get("x-paystack-signature"))
  ) {
    return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
  }

  let event: { event?: string; data?: { reference?: string } };
  try {
    event = JSON.parse(rawBody) as typeof event;
  } catch {
    return NextResponse.json({ received: true });
  }

  const reference = String(event.data?.reference ?? "");
  if (
    event.event === "charge.success" &&
    ORDER_REFERENCE_PATTERN.test(reference)
  ) {
    const admin = adminClient();
    if (!admin)
      return NextResponse.json(
        { error: "Storage not configured" },
        { status: 500 },
      );
    const status = await settleOrder(admin, reference);
    if (!status || status === "pending")
      return NextResponse.json({ received: false }, { status: 503 });
  }

  return NextResponse.json({ received: true });
}
