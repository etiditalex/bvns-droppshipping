import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { adminClient } from "@/lib/supabase/admin";
import { saveSession, sessionDigest } from "@/lib/customer";
import { getClientIp, checkCustomerRateLimit } from "@/lib/rate-limit";
import { googleIdentity } from "@/lib/google-identity";

const secure = process.env.NODE_ENV === "production";
const name = secure ? "__Host-bvns_google" : "bvns_google";
const options = {
  httpOnly: true,
  secure,
  sameSite: "strict",
  path: "/",
} as const;
const reply = (body: object, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const unavailable = () =>
  reply(
    { error: "Google sign-in is unavailable. Please use an email code." },
    503,
  );

export async function GET() {
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!clientId || !adminClient()) return reply({ enabled: false });
  const jar = await cookies();
  const challenge = randomBytes(32).toString("hex");
  jar.set(name, challenge, { ...options, maxAge: 600 });
  return reply({ enabled: true, clientId, nonce: sessionDigest(challenge) });
}
export async function POST(req: Request) {
  if (
    req.headers.get("content-type")?.split(";")[0] !== "application/json" ||
    (req.headers.has("sec-fetch-site") &&
      req.headers.get("sec-fetch-site") !== "same-origin") ||
    req.headers.get("origin") !== new URL(req.url).origin
  )
    return reply({ error: "Invalid request." }, 403);
  const clientId = process.env.GOOGLE_CLIENT_ID?.trim();
  const db = adminClient();
  if (!clientId || !db) return unavailable();
  if (!checkCustomerRateLimit(getClientIp(req), true).allowed)
    return reply({ error: "Please wait before trying again." }, 429);
  const jar = await cookies();
  const challenge = jar.get(name)?.value;
  if (!challenge) return reply({ error: "Sign-in expired. Try again." }, 401);
  jar.set(name, "", { ...options, maxAge: 0 });
  const body = await req.json().catch(() => null);
  try {
    const identity = await googleIdentity(
      body?.credential,
      clientId,
      sessionDigest(challenge),
    );
    if (!identity)
      return reply(
        {
          error:
            "We couldn't verify this Google account. Please use an email code.",
        },
        401,
      );
    const token = randomBytes(32).toString("hex");
    const { data, error } = await db.rpc("shop_google_sign_in", {
      p_email: identity.email,
      p_sub: identity.sub,
      p_session: sessionDigest(token),
    });
    if (error) return unavailable();
    if (data !== true)
      return reply(
        { error: "Please sign in with an email code for this account." },
        409,
      );
    await saveSession(token);
    return reply({ email: identity.email });
  } catch {
    return unavailable();
  }
}
