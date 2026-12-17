import {adminGate,consumeChallenge,markVerified} from "@/lib/admin-verification";
import { NextResponse } from "next/server";
import { ADMIN_CODE_ATTEMPTS, clearChallenge, codeMatches, readChallenge, writeChallenge } from "@/lib/admin-challenge";
import { checkAdminCodeRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

function limited(retryAfter?: number) {
  return NextResponse.json(
    { error: "Too many attempts. Try again in a few minutes." },
    { status: 429, headers: retryAfter ? { "Retry-After": String(retryAfter) } : undefined }
  );
}

export async function POST(req: Request) {
  const blocked = await adminGate(req,"code");
  if(blocked)return blocked;
  const limit = checkAdminCodeRateLimit(getClientIp(req));
  if (!limit.allowed) return limited(limit.retryAfter);

  const challenge = readChallenge(req);
  if (!challenge) return NextResponse.json({ error: "That code expired. Sign in again." }, { status: 401 });
  if (challenge.attempts >= ADMIN_CODE_ATTEMPTS) {
    const locked = NextResponse.json({ error: "Too many attempts. Sign in again." }, { status: 401 });
    clearChallenge(locked);
    return locked;
  }

  const body = (await req.json().catch(() => null)) as { code?: unknown } | null;
  const code = typeof body?.code === "string" ? body.code.trim() : "";
  if (!await consumeChallenge(challenge,codeMatches(challenge, code))) {
    const response = NextResponse.json({ error: "That code is incorrect." }, { status: 401 });
    writeChallenge(response, { ...challenge, attempts: challenge.attempts + 1 });
    return response;
  }

  const response = NextResponse.json({ access_token: challenge.accessToken, refresh_token: challenge.refreshToken });
  markVerified(response,challenge.accessToken);
  clearChallenge(response);
  return response;
}
