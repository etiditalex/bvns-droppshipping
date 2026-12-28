import { paypalRate, paypalReference, settlePaypal } from "@/lib/paypal";
import { customer } from "@/lib/customer";
import { adminClient } from "@/lib/supabase/admin";
import { checkOrderStatusRateLimit, getClientIp } from "@/lib/rate-limit";
export const dynamic = "force-dynamic";
export async function GET() {
  return Response.json(
    { rate: paypalRate(), sandbox: process.env.PAYPAL_ENV?.trim() === "sandbox" },
    { headers: { "Cache-Control": "no-store" } },
  );
}
export async function POST(req: Request) {
  if (
    req.headers.get("sec-fetch-site") === "cross-site" ||
    !checkOrderStatusRateLimit(getClientIp(req)).allowed
  )
    return new Response(null, { status: 429 });
  const account = await customer(),
    db = adminClient();
  if (!account || !db) return new Response(null, { status: 401 });
  const body = await req.json().catch(() => null);
  if (!paypalReference.test(body?.reference) || typeof body?.token !== "string")
    return new Response(null, { status: 400 });
  try {
    const status = await settlePaypal(
      db,
      body.token,
      body.reference,
      account.id,
    );
    return Response.json({ status }, { status: status ? 200 : 404 });
  } catch {
    return Response.json({ status: "pending" }, { status: 503 });
  }
}
