import "server-only";
import crypto from "crypto";
import type { SupabaseClient } from "@supabase/supabase-js";

const PAYSTACK_API = "https://api.paystack.co";

export type OrderStatus = "pending" | "paid" | "failed" | "review";

function secretKey(): string {
  return (process.env.PAYSTACK_SECRET_KEY ?? "").trim();
}

export function paystackConfigured(): boolean {
  return secretKey().length > 0;
}

export async function initializePaystack(input: {
  email: string;
  amountSubunit: number;
  channel?: "mobile_money" | "card";
  reference: string;
  callbackUrl: string;
  metadata: Record<string, unknown>;
}): Promise<{ authorizationUrl: string } | null> {
  const response = await fetch(`${PAYSTACK_API}/transaction/initialize`, {
    method: "POST",
    headers: {
      Authorization: `Bearer ${secretKey()}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      email: input.email,
      amount: input.amountSubunit,
      currency: "KES",
      reference: input.reference,
      callback_url: input.callbackUrl,
      // Hosted checkout uses dashboard channels, including eligible Google Pay wallets.
      ...(input.channel ? { channels: [input.channel] } : {}),
      metadata: input.metadata,
    }),
    signal: AbortSignal.timeout(15000),
    cache: "no-store",
  });
  const json = (await response.json().catch(() => null)) as {
    status?: boolean;
    data?: { authorization_url?: string };
  } | null;
  const authorizationUrl = json?.data?.authorization_url;
  if (
    !response.ok ||
    !json?.status ||
    !authorizationUrl?.startsWith("https://checkout.paystack.com/")
  )
    return null;
  return { authorizationUrl };
}

type VerifiedTransaction = {
  status: string;
  amount: number;
  currency: string;
  id: string;
};

async function verifyPaystack(
  reference: string,
): Promise<VerifiedTransaction | null> {
  const response = await fetch(
    `${PAYSTACK_API}/transaction/verify/${encodeURIComponent(reference)}`,
    {
      headers: { Authorization: `Bearer ${secretKey()}` },
      signal: AbortSignal.timeout(15000),
      cache: "no-store",
    },
  );
  const json = (await response.json().catch(() => null)) as {
    status?: boolean;
    data?: {
      reference?: string;
      status?: string;
      amount?: number;
      currency?: string;
      id?: number | string;
    };
  } | null;
  if (
    !response.ok ||
    !json?.status ||
    !json.data ||
    json.data.reference !== reference
  )
    return null;
  return {
    status: String(json.data.status ?? ""),
    amount: Number(json.data.amount ?? 0),
    currency: String(json.data.currency ?? ""),
    id: String(json.data.id ?? ""),
  };
}

export function validWebhookSignature(
  rawBody: string,
  signature: string | null,
): boolean {
  const secret = secretKey();
  if (!secret || !signature) return false;
  const expected = crypto
    .createHmac("sha512", secret)
    .update(rawBody, "utf8")
    .digest("hex");
  const a = Buffer.from(expected, "utf8");
  const b = Buffer.from(signature.trim(), "utf8");
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

/**
 * Confirms a pending order against Paystack and records the result. Safe to call repeatedly:
 * only a pending order changes, so the webhook and the cart page cannot double-apply.
 */
export async function settleOrder(
  admin: SupabaseClient,
  reference: string,
): Promise<OrderStatus | null> {
  const { data: order } = await admin
    .from("orders")
    .select("id,status,total_kes,currency")
    .eq("reference", reference)
    .maybeSingle();
  if (!order) return null;
  if (order.status !== "pending") return order.status as OrderStatus;
  if (!paystackConfigured()) return "pending";

  const tx = await verifyPaystack(reference).catch(() => null);
  if (!tx) return "pending";

  let next: OrderStatus | null = null;
  if (tx.status === "success") {
    let expected = Math.round(Number(order.total_kes) * 100);
    if (order.currency === "USD") {
      const { data, error } = await admin
        .from("orders")
        .select("charge_subunit")
        .eq("id", order.id)
        .maybeSingle();
      if (error || !data) return "pending";
      expected = Number(data.charge_subunit);
    }
    next =
      Number.isSafeInteger(expected) &&
      expected > 0 &&
      tx.amount === expected &&
      tx.currency.toUpperCase() === String(order.currency).toUpperCase()
        ? "paid"
        : "review";
  } else if (tx.status === "failed" || tx.status === "reversed") {
    next = "failed";
  }
  if (!next) return "pending";

  const { data: updated } = await admin
    .from("orders")
    .update({
      status: next,
      paid_at: next === "failed" ? null : new Date().toISOString(),
      paystack_transaction_id: tx.id || null,
      paid_amount_kes:
        tx.status === "success" && tx.currency === "KES"
          ? tx.amount / 100
          : null,
    })
    .eq("id", order.id)
    .eq("status", "pending")
    .select("status")
    .maybeSingle();
  if (updated) return updated.status as OrderStatus;
  const { data: current } = await admin
    .from("orders")
    .select("status")
    .eq("id", order.id)
    .maybeSingle();
  return current?.status ?? "pending";
}
