import {adminGate,registerChallenge} from "@/lib/admin-verification";
import { randomInt, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { isAllowedAdminEmail } from "@/lib/admin-auth";
import { clearChallenge, issueChallenge, writeChallenge } from "@/lib/admin-challenge";
import { sendAdminSignInCode } from "@/lib/email/send-admin-sign-in-code";
import { checkAdminSignInRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function limited(retryAfter?: number) {
  return NextResponse.json(
    { error: "Too many sign-in attempts. Try again in a few minutes." },
    { status: 429, headers: retryAfter ? { "Retry-After": String(retryAfter) } : undefined }
  );
}

export async function POST(req: Request) {
  const blocked = await adminGate(req,"login");
  if(blocked)return blocked;
  const limit = checkAdminSignInRateLimit(getClientIp(req));
  if (!limit.allowed) return limited(limit.retryAfter);

  const body = (await req.json().catch(() => null)) as { email?: unknown; password?: unknown } | null;
  const email = typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  const password = typeof body?.password === "string" ? body.password : "";
  if (!EMAIL_PATTERN.test(email) || password.length < 1 || password.length > 200) {
    return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
  }

  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anonKey) return NextResponse.json({ error: "Server storage is not configured." }, { status: 500 });

  const supabase = createClient(url, anonKey, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.auth.signInWithPassword({ email, password });
  const session = data.session;
  const account = data.user?.email?.trim().toLowerCase() ?? "";
  if (error || !session || !account) {
    return NextResponse.json({ error: "Email or password is incorrect." }, { status: 401 });
  }
  if (!isAllowedAdminEmail(account)) {
    const denied = NextResponse.json({ error: "This account is not allowed to manage the shop." }, { status: 403 });
    clearChallenge(denied);
    return denied;
  }

  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  const sent = await sendAdminSignInCode(account, code, `admin-signin-${randomUUID()}`);
  if (sent.error) return NextResponse.json({ error: sent.error }, { status: sent.error === "Email is not configured." ? 500 : 502 });

  const challenge = issueChallenge(account, code, session.access_token, session.refresh_token);
  if (!challenge) return NextResponse.json({ error: "Sign-in verification could not be started." }, { status: 500 });

  const response = NextResponse.json({ ok: true });
  if (!await registerChallenge(challenge) || !writeChallenge(response, challenge)) {
    return NextResponse.json({ error: "Sign-in verification could not be started." }, { status: 500 });
  }
  return response;
}
