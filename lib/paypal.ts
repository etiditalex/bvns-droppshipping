import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

export const paypalReference = /^bvns-pp-[a-f0-9]{32}$/;
const live = () => process.env.PAYPAL_ENV?.trim() === "live";
function configured() {
  return (
    ["sandbox", "live"].includes(process.env.PAYPAL_ENV?.trim() || "") &&
    process.env.PAYPAL_CLIENT_ID?.trim() &&
    process.env.PAYPAL_CLIENT_SECRET?.trim() &&
    process.env.PAYPAL_WEBHOOK_ID?.trim()
  );
}
export function paypalRate() {
  // Pause new checkouts without interrupting existing returns or webhooks.
  if (process.env.BVNS_PAYPAL_ENABLED !== "true") return null;
  const value = process.env.PAYPAL_USD_TO_KES?.trim() || "";
  return configured() &&
    /^\d{1,6}(\.\d{1,4})?$/.test(value) &&
    Number(value) > 0
    ? Number(value)
    : null;
}
async function api() {
  if (!configured()) throw Error("PayPal unavailable");
  const base = live()
    ? "https://api-m.paypal.com"
    : "https://api-m.sandbox.paypal.com";
  const credentials = Buffer.from(
    process.env.PAYPAL_CLIENT_ID?.trim() + ":" + process.env.PAYPAL_CLIENT_SECRET?.trim(),
  ).toString("base64");
  const auth = await fetch(base + "/v1/oauth2/token", {
    method: "POST",
    headers: {
      Authorization: "Basic " + credentials,
      "Content-Type": "application/x-www-form-urlencoded",
    },
    body: "grant_type=client_credentials",
    cache: "no-store",
    signal: AbortSignal.timeout(9000),
  });
  if (!auth.ok) throw Error("PayPal authentication failed");
  const token = (await auth.json()).access_token;
  if (!token) throw Error("Missing PayPal token");
  return async (path: string, body?: object, key?: string) => {
    const response = await fetch(base + path, {
      method: body ? "POST" : "GET",
      headers: {
        Authorization: "Bearer " + token,
        "Content-Type": "application/json",
        ...(key ? { "PayPal-Request-Id": key } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
      cache: "no-store",
      signal: AbortSignal.timeout(12000),
    });
    if (!response.ok) {
      const failure = await response.json().catch(() => null);
      const issue = failure?.details?.[0]?.issue ?? failure?.name;
      const code = typeof issue === "string" && /^[A-Z0-9_]{1,100}$/.test(issue)
        ? issue : "UNKNOWN";
      throw Error("PayPal API status " + response.status + " " + code);
    }
    return response.json();
  };
}
export async function startPaypal(
  admin: SupabaseClient,
  reference: string,
  cents: number,
  customer: { name: string; address: string; town: string },
) {
  const origin = new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://bvns.co.ke",
  ).origin;
  const call = await api();
  const order = await call(
    "/v2/checkout/orders",
    {
      intent: "CAPTURE",
      purchase_units: [
        {
          reference_id: reference,
          invoice_id: reference,
          amount: { currency_code: "USD", value: (cents / 100).toFixed(2) },
          shipping: {
            name: { full_name: customer.name },
            address: {
              address_line_1: customer.address.slice(0, 300),
              admin_area_2: customer.town,
              country_code: "KE",
            },
          },
        },
      ],
      payment_source: {
        paypal: {
          experience_context: {
            brand_name: "BVNS",
            shipping_preference: "SET_PROVIDED_ADDRESS",
            user_action: "PAY_NOW",
            return_url: origin + "/order/confirmation?ref=" + reference,
            cancel_url: origin + "/cart?paypal=cancelled",
          },
        },
      },
    },
    reference + "-create",
  );
  const href = order.links?.find(
    (l: { rel: string }) => l.rel === "payer-action" || l.rel === "approve",
  )?.href;
  if (
    !href ||
    !order.id ||
    new URL(href).origin !==
      (live() ? "https://www.paypal.com" : "https://www.sandbox.paypal.com")
  )
    throw Error("Missing approval link");
  const saved = await admin
    .from("orders")
    .update({ paypal_order_id: order.id })
    .eq("reference", reference)
    .eq("status", "pending")
    .select("id")
    .single();
  if (saved.error || !saved.data) throw Error("Could not save PayPal order");
  return { authorizationUrl: href };
}
export async function settlePaypal(
  db: SupabaseClient,
  id: string,
  reference?: string,
  customerId?: string | number,
) {
  if (!/^[A-Z0-9]{8,32}$/.test(id)) return null;
  const { data: row, error } = await db
    .from("orders")
    .select(
      "id,customer_id,reference,status,currency,charge_subunit,paypal_environment",
    )
    .eq("paypal_order_id", id)
    .maybeSingle();
  if (error) throw Error("Order lookup failed");
  if (
    !row ||
    !paypalReference.test(row.reference) ||
    row.paypal_environment !== process.env.PAYPAL_ENV?.trim() ||
    row.currency !== "USD" ||
    (reference !== undefined &&
      (reference !== row.reference || row.customer_id !== customerId))
  )
    return null;
  if (row.status !== "pending") return row.status;
  const call = await api();
  const path = "/v2/checkout/orders/" + id;
  let order = await call(path);
  const expected = (Number(row.charge_subunit) / 100).toFixed(2);
  const matches = (amount?: { currency_code: string; value: string }) =>
    amount?.currency_code === "USD" &&
    amount.value === expected &&
    Number(expected) > 0;
  const unit = order.purchase_units?.[0];
  if (
    order.id !== id ||
    order.intent !== "CAPTURE" ||
    order.purchase_units?.length !== 1 ||
    unit.reference_id !== row.reference ||
    unit.invoice_id !== row.reference ||
    !matches(unit.amount)
  )
    throw Error("PayPal order mismatch");
  if (order.status === "APPROVED") {
    // PayPal may return a minimal capture resource. Read the canonical order again.
    await call(path + "/capture", {}, row.reference + "-capture");
    order = await call(path);
  }
  const result = order.purchase_units?.[0];
  const captures = result?.payments?.captures || [];
  const capture = captures[0];
  if (order.status !== "VOIDED" && (!capture || capture.status === "PENDING"))
    return "pending";
  const valid =
    order.status === "COMPLETED" &&
    order.id === id &&
    order.purchase_units.length === 1 &&
    result.reference_id === row.reference &&
    result.invoice_id === row.reference &&
    captures.length === 1 &&
    capture?.id &&
    capture.status === "COMPLETED" &&
    matches(capture.amount);
  const status = valid
    ? live()
      ? "paid"
      : "review"
    : order.status === "VOIDED" ||
        ["DECLINED", "FAILED", "DENIED"].includes(capture?.status)
      ? "failed"
      : "review";
  const saved = await db
    .from("orders")
    .update({
      status,
      paid_at: valid ? new Date().toISOString() : null,
      paypal_capture_id: capture?.id || null,
    })
    .eq("id", row.id)
    .eq("status", "pending")
    .select("status")
    .maybeSingle();
  if (saved.error) throw Error("Payment update failed");
  return saved.data?.status || "pending";
}
export async function verifyPaypalEvent(headers: Headers, event: unknown) {
  const params: Record<string, string> = {};
  for (const key of [
    "auth_algo",
    "cert_url",
    "transmission_id",
    "transmission_sig",
    "transmission_time",
  ]) {
    const value = headers.get("paypal-" + key.replaceAll("_", "-"));
    if (!value) return false;
    params[key] = value;
  }
  const call = await api();
  const check = await call("/v1/notifications/verify-webhook-signature", {
    ...params,
    webhook_id: process.env.PAYPAL_WEBHOOK_ID?.trim(),
    webhook_event: event,
  });
  return check.verification_status === "SUCCESS";
}
