import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import type { NextResponse } from "next/server";
import type { AdminChallenge } from "./admin-challenge";
import { adminClient } from "./supabase/admin";
import { getClientIp } from "./rate-limit";

const proofName =
  process.env.NODE_ENV === "production"
    ? "__Secure-bvns_admin_verified"
    : "bvns_admin_verified";
const ttl = 8 * 3600;
function digest(value: string) {
  return createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY!)
    .update("bvns-admin-v1:" + value)
    .digest("hex");
}
// Only use with a Supabase-verified token or the server's encrypted challenge.
function session(token: string) {
  const payload = JSON.parse(
    Buffer.from(token.split(".")[1] ?? "", "base64url").toString(),
  ) as { session_id?: string; sid?: string; jti?: string; sub?: string };
  const sid = payload.session_id || payload.sid || payload.jti || payload.sub;
  if (!payload.sub || !sid) throw Error("Missing session");
  return digest(JSON.stringify([payload.sub, sid]));
}
export function markVerified(res: NextResponse, token: string) {
  const until = Date.now() + ttl * 1000;
  res.cookies.set(
    proofName,
    until + "." + digest(session(token) + ":" + until),
    {
      path: "/api/admin",
      maxAge: ttl,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
    },
  );
  res.headers.set("Cache-Control", "private, no-store");
}
export function verified(req: Request, token: string) {
  try {
    const raw = req.headers
      .get("cookie")
      ?.split(";")
      .map((c) => c.trim())
      .find((c) => c.startsWith(proofName + "="))
      ?.slice(proofName.length + 1);
    const value = raw ? decodeURIComponent(raw) : "";
    if (!value || !/^\d{13}\.[a-f0-9]{64}$/.test(value)) return false;
    const [until, mac] = value.split(".");
    return (
      Number(until) > Date.now() &&
      timingSafeEqual(
        Buffer.from(mac),
        Buffer.from(digest(session(token) + ":" + until)),
      )
    );
  } catch {
    return false;
  }
}
export async function adminGate(req: Request, kind: "login" | "code") {
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    req.headers.get("sec-fetch-site") === "cross-site" ||
    Number(req.headers.get("content-length")) > 4096
  )
    return Response.json({ error: "Invalid request." }, { status: 403 });
  const db = adminClient();
  const gate = await db?.rpc("bvns_allow", {
    p_bucket: kind + ":" + digest(getClientIp(req)),
    p_cap: kind === "login" ? 8 : 12,
    p_seconds: 600,
  });
  if (!gate || gate.error)
    return Response.json(
      {
        error:
          "Admin verification unavailable. Check the site activity migration.",
      },
      { status: 503 },
    );
  if (!gate.data)
    return Response.json(
      { error: "Too many attempts. Try again later." },
      { status: 429 },
    );
}
function fingerprint(c: AdminChallenge) {
  return digest(c.codeHash + ":" + c.expiresAt);
}
export async function registerChallenge(
  c: AdminChallenge,
  old?: AdminChallenge,
) {
  const db = adminClient();
  if (!db) return false;
  const row = {
    sid: session(c.accessToken),
    challenge: fingerprint(c),
    expires_at: new Date(c.expiresAt).toISOString(),
    attempts: 0,
  };
  const result = old
    ? await db
        .from("admin_code_checks")
        .update(row)
        .eq("sid", row.sid)
        .eq("challenge", fingerprint(old))
        .gt("expires_at", new Date().toISOString())
        .lt("attempts", 5)
        .select("sid")
        .single()
    : await db.from("admin_code_checks").upsert(row, { onConflict: "sid" });
  return !result.error;
}
export async function consumeChallenge(c: AdminChallenge, correct: boolean) {
  const result = await adminClient()?.rpc("bvns_check_admin", {
    p_sid: session(c.accessToken),
    p_challenge: fingerprint(c),
    p_correct: correct,
  });
  return result?.data === true && !result.error;
}
