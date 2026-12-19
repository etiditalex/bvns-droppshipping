import { renderCodeEmail } from "@/lib/email/send-admin-sign-in-code";
import { randomBytes, randomInt, randomUUID } from "node:crypto";
import {
  customer,
  codeDigest,
  sessionDigest,
  sessionKey,
  saveSession,
} from "@/lib/customer";
import { adminClient } from "@/lib/supabase/admin";
import { deliverEmail } from "@/lib/email/deliver";
import { getClientIp, checkCustomerRateLimit } from "@/lib/rate-limit";

const reply = (body: object, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const unavailable = () =>
  reply(
    {
      error:
        "Account services are temporarily unavailable. Please try again later.",
    },
    503,
  );
export async function GET(req: Request) {
  const user = await customer();
  if (!user) return reply({ email: null });
  if (!new URL(req.url).searchParams.has("orders"))
    return reply({ email: user.email });
  const db = adminClient();
  if (!db) return unavailable();
  const columns="reference,created_at,total_kes,status,fulfilment_status,currency,items";
  const load=(fields:string)=>db.from("orders").select(fields).eq("customer_id",user.id).order("created_at",{ascending:false}).limit(30);
  let result=await load(columns+",charge_subunit");
  if(result.error?.code==="42703")result=await load(columns);
  const {data,error}=result;
  if (error) return unavailable();
  // Order snapshots also contain private supplier and pricing information.
  const orders = (data ?? []).map(row => {
    const { items, ...order } = row as unknown as {
      items: {product_id: number; name: string}[];
      status: string;
      fulfilment_status: string;
    };
    const delivered = order.status === "paid" && order.fulfilment_status === "delivered";
    const products = delivered && Array.isArray(items)
      ? items.filter(item => Number.isSafeInteger(item?.product_id))
        .map(item => ({ id: item.product_id, name: String(item.name || "Product") }))
      : [];
    return { ...order, products: [...new Map(products.map(p => [p.id, p])).values()] };
  });
  return reply({ email: user.email, orders });
}
export async function POST(req: Request) {
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    req.headers.get("sec-fetch-site") === "cross-site"
  )
    return reply({ error: "Invalid request." }, 403);
  const body = await req.json().catch(() => null);
  const action = body?.action;
  const db = adminClient();
  if (!db) return unavailable();
  if (action === "logout") {
    const key = await sessionKey();
    if (
      key &&
      (await db.from("shop_sessions").delete().eq("digest", key)).error
    )
      return unavailable();
    await saveSession("");
    return reply({ email: null });
  }
  const email =
    typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (
    !["send", "verify"].includes(action) ||
    email.length > 120 ||
    !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)
  )
    return reply({ error: "Enter a valid email address." }, 400);
  if (!checkCustomerRateLimit(getClientIp(req), action === "verify").allowed)
    return reply(
      { error: "Too many requests. Please try again in a few minutes." },
      429,
    );
  if (action === "send") {
    if (!process.env.RESEND_API_KEY) return unavailable();
    const code = String(randomInt(100000, 1000000));
    const digest = codeDigest(email, code);
    const { data, error } = await db.rpc("shop_request_code", {
      p_email: email,
      p_digest: digest,
    });
    if (error) return unavailable();
    if (!data)
      return reply(
        { error: "Please wait a minute before requesting another code." },
        429,
      );
    const sent = await deliverEmail({
      to: email,
      subject: "Your BVNS verification code",
      html: await renderCodeEmail(code, true),
      text: `Your BVNS verification code is ${code}. It expires in 10 minutes. Never share it. Ignore this email if you did not request it.`,
      logLabel: "Customer verification",
      idempotencyKey: randomUUID(),
    });
    if (sent.error) {
      await db
        .from("shop_codes")
        .delete()
        .eq("email", email)
        .eq("digest", digest);
      return unavailable();
    }
    return reply({ sent: true });
  }
  if (typeof body.code !== "string" || !/^\d{6}$/.test(body.code))
    return reply({ error: "Enter all six digits." }, 400);
  const token = randomBytes(32).toString("hex");
  const { data, error } = await db.rpc("shop_verify_code", {
    p_email: email,
    p_digest: codeDigest(email, body.code),
    p_session: sessionDigest(token),
  });
  if (error) return unavailable();
  if (!data)
    return reply(
      { error: "Incorrect or expired code. Try again or request a new code." },
      400,
    );
  await saveSession(token);
  return reply({ email });
}
