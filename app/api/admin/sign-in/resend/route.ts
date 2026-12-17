import {adminGate,registerChallenge} from "@/lib/admin-verification";
import { randomInt, randomUUID } from "node:crypto";
import { NextResponse } from "next/server";
import { readChallenge, replaceChallengeCode, writeChallenge } from "@/lib/admin-challenge";
import { sendAdminSignInCode } from "@/lib/email/send-admin-sign-in-code";
import { checkAdminCodeRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const blocked = await adminGate(req,"code");
  if(blocked)return blocked;
  const limit = checkAdminCodeRateLimit(getClientIp(req));
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many attempts. Try again in a few minutes." },
      { status: 429, headers: limit.retryAfter ? { "Retry-After": String(limit.retryAfter) } : undefined }
    );
  }

  const challenge = readChallenge(req);
  if (!challenge) return NextResponse.json({ error: "That code expired. Sign in again." }, { status: 401 });

  const code = randomInt(0, 1_000_000).toString().padStart(6, "0");
  const sent = await sendAdminSignInCode(challenge.email, code, `admin-signin-${randomUUID()}`);
  if (sent.error) return NextResponse.json({ error: sent.error }, { status: sent.error === "Email is not configured." ? 500 : 502 });

  const next = replaceChallengeCode(challenge, code);
  if (!next) return NextResponse.json({ error: "Sign-in verification could not be started." }, { status: 500 });

  const response = NextResponse.json({ ok: true });
  if (!await registerChallenge(next,challenge) || !writeChallenge(response, next)) {
    return NextResponse.json({ error: "Sign-in verification could not be started." }, { status: 500 });
  }
  return response;
}
