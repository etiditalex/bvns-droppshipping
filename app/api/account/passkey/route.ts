import {
  generateRegistrationOptions,
  generateAuthenticationOptions,
  verifyRegistrationResponse,
  verifyAuthenticationResponse,
} from "@simplewebauthn/server";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { adminClient } from "@/lib/supabase/admin";
import {
  customer,
  sessionKey,
  saveSession,
  sessionDigest,
} from "@/lib/customer";
import { checkCustomerRateLimit, getClientIp } from "@/lib/rate-limit";

const reply = (body: object, status = 200) =>
  Response.json(body, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });
const fail = (
  error = "Passkey verification failed. Try again or use email.",
  status = 400,
) => reply({ error }, status);
const unavailable = () =>
  fail("Passkeys are unavailable. Please try email or Google.", 503);
const secure = process.env.NODE_ENV === "production";
const cookie = secure ? "__Host-bvns_passkey" : "bvns_passkey";
const attrs = {
  path: "/",
  httpOnly: true,
  secure,
  sameSite: "strict",
} as const;

export async function POST(req: Request) {
  const { origin, hostname } = new URL(req.url);
  const local = !secure && hostname === "localhost";
  if (
    (!local &&
      !["https://bvns.co.ke", "https://www.bvns.co.ke"].includes(origin)) ||
    req.headers.get("origin") !== origin ||
    req.headers.get("content-type")?.split(";")[0] !== "application/json"
  )
    return fail("Invalid request.", 403);
  const rpID = local ? "localhost" : "bvns.co.ke";
  const db = adminClient();
  if (!db) return unavailable();
  const body = await req.json().catch(() => null);
  const purpose = body?.purpose;
  if (!["register", "login", "list", "remove"].includes(purpose)) return fail();
  if (
    purpose !== "list" &&
    !checkCustomerRateLimit(getClientIp(req), true).allowed
  )
    return fail("Wait a minute and try again.", 429);
  try {
    const user = purpose === "login" ? null : await customer();
    const binding = purpose === "login" ? "guest" : await sessionKey();
    if (!binding || (!user && purpose !== "login"))
      return fail("Sign in first.", 401);
    if (user) {
      if (purpose !== "list") {
        const fresh = await db
          .from("shop_sessions")
          .select("customer_id")
          .eq("digest", binding)
          .eq("customer_id", user.id)
          .gt("issued_at", new Date(Date.now() - 600000).toISOString())
          .maybeSingle();
        if (fresh.error) return unavailable();
        if (!fresh.data)
          return fail(
            "For security, sign out and sign back in before managing passkeys.",
            403,
          );
      }
      if (purpose === "remove") {
        if (typeof body.id !== "string") return fail();
        const removed = await db
          .from("shop_passkeys")
          .delete()
          .eq("customer_id", user.id)
          .eq("id", body.id)
          .select("id")
          .single();
        return removed.error
          ? fail("Could not remove passkey.")
          : reply({ ok: true });
      }
    }
    const jar = await cookies();
    const response = body.response;
    if (!response) {
      const keys = user
        ? await db
            .from("shop_passkeys")
            .select("id,created_at,last_used")
            .eq("customer_id", user.id)
            .order("created_at")
        : null;
      if (keys?.error) return unavailable();
      if (purpose === "list") return reply({ keys: keys?.data });
      const options = user
        ? await generateRegistrationOptions({
            rpID,
            rpName: "BVNS Kenya",
            userID: new TextEncoder().encode(user.id),
            userName: user.email,
            attestationType: "none",
            excludeCredentials: keys?.data?.map(({ id }) => ({ id })),
            authenticatorSelection: {
              residentKey: "required",
              userVerification: "required",
            },
          })
        : await generateAuthenticationOptions({
            rpID,
            userVerification: "required",
          });
      const secret = randomBytes(32).toString("hex");
      await db
        .from("shop_passkey_challenges")
        .delete()
        .lt("expires_at", new Date().toISOString());
      const saved = await db
        .from("shop_passkey_challenges")
        .insert({
          digest: sessionDigest(secret),
          challenge: options.challenge,
          purpose,
          binding,
        });
      if (saved.error) return unavailable();
      jar.set(cookie, secret, { ...attrs, maxAge: 300 });
      return reply({ options });
    }
    const secret = jar.get(cookie)?.value;
    if (
      !secret ||
      typeof response.id !== "string" ||
      !["register", "login"].includes(purpose)
    )
      return fail();
    jar.set(cookie, "", { ...attrs, maxAge: 0 });
    const { data: challenge } = await db
      .from("shop_passkey_challenges")
      .delete()
      .eq("digest", sessionDigest(secret))
      .eq("purpose", purpose)
      .eq("binding", binding)
      .gt("expires_at", new Date().toISOString())
      .select("challenge")
      .single();
    if (!challenge) return fail("Passkey request expired. Try again.");
    const expected = {
      expectedOrigin: origin,
      expectedRPID: rpID,
      expectedChallenge: challenge.challenge,
      requireUserVerification: true,
    };
    if (user) {
      const result = await verifyRegistrationResponse({
        ...expected,
        response,
      });
      if (!result.verified || !result.registrationInfo) return fail();
      const { credential } = result.registrationInfo;
      const saved = await db
        .from("shop_passkeys")
        .insert({
          id: credential.id,
          customer_id: user.id,
          public_key: Buffer.from(credential.publicKey).toString("base64url"),
          counter: credential.counter,
        });
      return saved.error
        ? fail(
            "Could not save this passkey. Check whether it is already registered.",
          )
        : reply({ ok: true });
    }
    const { data: key } = await db
      .from("shop_passkeys")
      .select("id,customer_id,public_key,counter,shop_customers!inner(email)")
      .eq("id", response.id)
      .single<{
        id: string;
        customer_id: string;
        public_key: string;
        counter: number;
        shop_customers: { email: string };
      }>();
    if (
      !key ||
      response.response?.userHandle !==
        Buffer.from(key.customer_id).toString("base64url")
    )
      return fail();
    const result = await verifyAuthenticationResponse({
      ...expected,
      response,
      credential: {
        id: key.id,
        counter: key.counter,
        publicKey: new Uint8Array(Buffer.from(key.public_key, "base64url")),
      },
    });
    if (!result.verified) return fail();
    const updated = await db
      .from("shop_passkeys")
      .update({
        counter: result.authenticationInfo.newCounter,
        last_used: new Date().toISOString(),
      })
      .eq("id", key.id)
      .eq("customer_id", key.customer_id)
      .eq("counter", key.counter)
      .select("id")
      .single();
    if (updated.error) return fail();
    const token = randomBytes(32).toString("hex");
    const session = await db
      .from("shop_sessions")
      .insert({ digest: sessionDigest(token), customer_id: key.customer_id });
    if (session.error) return unavailable();
    await saveSession(token);
    return reply({ email: key.shop_customers.email });
  } catch {
    return fail();
  }
}
