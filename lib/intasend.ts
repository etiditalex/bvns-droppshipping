import "server-only";
import type { SupabaseClient } from "@supabase/supabase-js";

const key = process.env.INTASEND_PUBLISHABLE_KEY?.trim() ?? "";
const sandbox = key.startsWith("ISPubKey_test_");
const apiHosts = sandbox
  ? ["https://sandbox.intasend.com"]
  : ["https://payment.intasend.com", "https://api.intasend.com"];
const marker = sandbox ? "intasend-test:" : "intasend:";

export function intasendConfigured() {
  return /^ISPubKey_(live|test)_[a-zA-Z0-9-]+$/.test(key) &&
    !(sandbox && process.env.VERCEL_ENV === "production");
}

async function post(path: string, body: Record<string, unknown>) {
  let lastError = "IntaSend request failed";
  for (const host of apiHosts) {
    try {
      const response = await fetch(host + "/api/v1/" + path + "/", {
        method: "POST", redirect: "follow", cache: "no-store",
        headers: {"Content-Type":"application/json","X-IntaSend-Public-API-Key":key},
        body: JSON.stringify({ ...body, public_key: key }), signal: AbortSignal.timeout(12000),
      });
      const text = await response.text();
      let payload: unknown = null;
      try {
        payload = text ? JSON.parse(text) : null;
      } catch {
        lastError = "IntaSend HTTP " + response.status + " from " + host;
        continue;
      }
      if (!response.ok) {
        const detail = payload && typeof payload === "object" && "errors" in payload
          ? JSON.stringify((payload as { errors: unknown }).errors).slice(0, 240)
          : text.slice(0, 240);
        lastError = "IntaSend HTTP " + response.status + " from " + host + (detail ? ": " + detail : "");
        continue;
      }
      return payload as Record<string, unknown>;
    } catch (error) {
      lastError = error instanceof Error ? error.message : lastError;
    }
  }
  throw new Error(lastError);
}

function checkoutHosts() {
  return sandbox ? ["sandbox.intasend.com"] : ["payment.intasend.com","checkout.intasend.com"];
}

export async function initializeIntaSend(admin: SupabaseClient, input: {
  email: string; amountSubunit: number; reference: string; callbackUrl: string;
}) {
  if (!intasendConfigured()) {
    console.error("IntaSend checkout skipped", {
      keyPresent: Boolean(key),
      keyFormatOk: /^ISPubKey_(live|test)_[a-zA-Z0-9-]+$/.test(key),
      sandboxBlocked: sandbox && process.env.VERCEL_ENV === "production",
    });
    return null;
  }
  const checkout = await post("checkout", {
    email: input.email, amount: (input.amountSubunit / 100).toFixed(2),
    currency: "KES", api_ref: input.reference, unique_api_ref: true,
    redirect_url: input.callbackUrl, host: new URL(input.callbackUrl).origin,
  });
  if (typeof checkout?.url !== "string" || !checkout.url) {
    console.error("IntaSend checkout missing url");
    return null;
  }
  const url = new URL(checkout.url, sandbox ? "https://sandbox.intasend.com" : "https://payment.intasend.com");
  if (url.protocol !== "https:" ||
      !checkoutHosts().includes(url.host) ||
      !/^[\da-f-]{36}$/i.test(String(checkout.id ?? "")) || !checkout.signature) {
    console.error("IntaSend checkout rejected", {
      host: url.host,
      idOk: /^[\da-f-]{36}$/i.test(String(checkout.id ?? "")),
      hasSignature: Boolean(checkout.signature),
    });
    return null;
  }
  // Reuse the existing text column so historical transactions remain readable.
  const {data} = await admin.from("orders").update({
    paystack_transaction_id: marker + String(checkout.id)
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
    invoiceId = typeof details.tracking_id === "string" ? details.tracking_id : undefined;
  }
  if (!invoiceId || !/^[a-zA-Z0-9-]{1,64}$/.test(invoiceId)) return "pending";
  const payment = await post("payment/status", {checkout_id, invoice_id: invoiceId});
  const invoice = payment.invoice && typeof payment.invoice === "object"
    ? payment.invoice as Record<string, unknown>
    : null;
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
