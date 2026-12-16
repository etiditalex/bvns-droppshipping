import "server-only";
import { cookies } from "next/headers";
import { createHash, createHmac } from "node:crypto";
import { adminClient } from "@/lib/supabase/admin";

const name = "bvns_customer";
export function sessionDigest(token: string) {
  return createHash("sha256").update(token).digest("hex");
}
export function codeDigest(email: string, code: string) {
  return createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY!)
    .update(JSON.stringify(["bvns-customer-code", email, code]))
    .digest("hex");
}
export async function sessionKey() {
  const token = (await cookies()).get(name)?.value;
  return token && /^[a-f0-9]{64}$/.test(token) ? sessionDigest(token) : null;
}
export async function saveSession(token: string) {
  (await cookies()).set(name, token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
    maxAge: token ? 2592000 : 0,
  });
}
export async function customer() {
  const key = await sessionKey();
  if (!key) return null;
  const db = adminClient();
  if (!db) return null;
  const { data, error } = await db
    .from("shop_sessions")
    .select("customer_id,shop_customers!inner(email)")
    .eq("digest", key)
    .gt("expires_at", new Date().toISOString())
    .maybeSingle<{ customer_id: string; shop_customers: { email: string } }>();
  return !error && data?.shop_customers.email
    ? { id: data.customer_id, email: data.shop_customers.email }
    : null;
}
