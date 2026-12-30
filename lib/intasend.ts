import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const key = process.env.INTASEND_PUBLISHABLE_KEY?.trim() ?? "";
const sandbox = key.startsWith("ISPubKey_test_");
const api = sandbox ? "https://sandbox.intasend.com" : "https://api.intasend.com";
const marker = sandbox ? "intasend-test:" : "intasend:";

export function intasendConfigured() {
  return /^ISPubKey_(live|test)_[a-zA-Z0-9-]+$/.test(key) &&
    !(sandbox && process.env.VERCEL_ENV === "production");
}

async function post(path: string, body: Record<string, unknown>) {
  const response = await fetch(api + "/api/v1/" + path + "/", {
    method: "POST", redirect: "error", cache: "no-store",
    headers: {"Content-Type":"application/json","X-IntaSend-Public-API-Key":key},
    body: JSON.stringify(body), signal: AbortSignal.timeout(12000),
  });
  if (!response.ok) throw new Error("IntaSend HTTP " + response.status);
  return response.json();
}

export async function initializeIntaSend(admin: SupabaseClient, input: {
  email: string; amountSubunit: number; reference: string; callbackUrl: string;
}) {
  if (!intasendConfigured()) return null;
  const checkout = await post("checkout", {
    email: input.email, amount: (input.amountSubunit / 100).toFixed(2),
    currency: "KES", api_ref: input.reference, unique_api_ref: true,
    redirect_url: input.callbackUrl,
  });
  const url = new URL(checkout.url);
  if (url.protocol !== "https:" ||
      !(sandbox ? ["sandbox.intasend.com"] : ["payment.intasend.com","checkout.intasend.com"]).includes(url.host) ||
      !/^[\da-f-]{36}$/i.test(checkout.id) || !checkout.signature) return null;
  // Reuse the existing text column so historical transactions remain readable.
  const {data} = await admin.from("orders").update({
    paystack_transaction_id: marker + checkout.id
  }).eq("reference", input.reference).eq("status","pending").select("id").maybeSingle();
  return data ? {authorizationUrl: url.href, signature: String(checkout.signature)} : null;
}

export async function settleOrder(admin: SupabaseClient, reference: string,
  signature?: string, invoiceId?: string) {
  const {data: order} = await admin.from("orders")
    .select("id,status,total_kes,currency,paystack_transaction_id")
    .eq("reference",reference).maybeSingle();
  if (!order) return null;
  if (order.status !== "pending") return order.status;
  if (!intasendConfigured() || !order.paystack_transaction_id?.startsWith(marker)) return "pending";
  const checkout_id = order.paystack_transaction_id.slice(marker.length);
  if (!invoiceId && signature) {
    const details = await post("checkout/details", {checkout_id, signature});
    invoiceId = details.tracking_id;
  }
  if (!invoiceId || !/^[a-zA-Z0-9-]{1,64}$/.test(invoiceId)) return "pending";
  const {invoice} = await post("payment/status", {checkout_id, invoice_id: invoiceId});
  if (!invoice || invoice.invoice_id !== invoiceId || invoice.api_ref !== reference ||
      invoice.state !== "COMPLETE") return "pending";
  const amount = Number(invoice.value);
  const status = !sandbox && invoice.currency === "KES" && order.currency === "KES" &&
    amount === Number(order.total_kes) && amount > 0 ? "paid" : "review";
  const {data} = await admin.from("orders").update({
    status, paid_at: status === "paid" ? new Date().toISOString() : null,
    paid_amount_kes: !sandbox && invoice.currency === "KES" && Number.isFinite(amount) ? amount : null,
    paystack_transaction_id: marker + invoiceId,
  }).eq("id",order.id).eq("status","pending").select("status").maybeSingle();
  return data?.status ?? "pending";
}
