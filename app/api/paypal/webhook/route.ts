import { settlePaypal, verifyPaypalEvent } from "@/lib/paypal";
import { adminClient } from "@/lib/supabase/admin";
export const maxDuration = 60;
export async function POST(req: Request) {
  const event = await req.json().catch(() => null);
  if (!event?.event_type) return new Response(null, { status: 400 });
  try {
    if (!(await verifyPaypalEvent(req.headers, event)))
      return new Response(null, { status: 401 });
    const approved = event.event_type === "CHECKOUT.ORDER.APPROVED";
    if (
      approved ||
      [
        "PAYMENT.CAPTURE.COMPLETED",
        "PAYMENT.CAPTURE.DENIED",
        "PAYMENT.CAPTURE.PENDING",
      ].includes(event.event_type)
    ) {
      const id = approved
        ? event.resource?.id
        : event.resource?.supplementary_data?.related_ids?.order_id;
      const db = adminClient();
      if (!id || !db) return new Response(null, { status: 503 });
      const status = await settlePaypal(db, id);
      if (
        status === "pending" &&
        event.event_type !== "PAYMENT.CAPTURE.PENDING"
      )
        return new Response(null, { status: 503 });
    }
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 503 });
  }
}
