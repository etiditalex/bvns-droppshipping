import "server-only";

import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";

const PREFIX = "bvns_admin_2fa";
const CHUNK = 3000;
const MAX_CHUNKS = 4;
export const ADMIN_CODE_ATTEMPTS = 5;
export const ADMIN_CODE_TTL_MS = 10 * 60 * 1000;

export type AdminChallenge = {
  email: string;
  codeHash: string;
  accessToken: string;
  refreshToken: string;
  expiresAt: number;
  attempts: number;
};

function signingKey(): Buffer | null {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!secret) return null;
  return createHash("sha256").update(`bvns-admin-2fa:${secret}`).digest();
}

function hashCode(email: string, code: string, key: Buffer): string {
  return createHmac("sha256", key).update(`${email}:${code}`).digest("base64url");
}

function seal(challenge: AdminChallenge, key: Buffer): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key, iv);
  const body = Buffer.concat([cipher.update(JSON.stringify(challenge), "utf8"), cipher.final()]);
  return Buffer.concat([iv, cipher.getAuthTag(), body]).toString("base64url");
}

function open(sealed: string, key: Buffer): AdminChallenge | null {
  try {
    const raw = Buffer.from(sealed, "base64url");
    if (raw.length < 29) return null;
    const iv = raw.subarray(0, 12);
    const tag = raw.subarray(12, 28);
    const body = raw.subarray(28);
    const decipher = createDecipheriv("aes-256-gcm", key, iv);
    decipher.setAuthTag(tag);
    const json = Buffer.concat([decipher.update(body), decipher.final()]).toString("utf8");
    const parsed = JSON.parse(json) as AdminChallenge;
    if (!parsed.email || !parsed.codeHash || !parsed.accessToken || !parsed.refreshToken || !parsed.expiresAt) return null;
    if (parsed.expiresAt < Date.now()) return null;
    return parsed;
  } catch {
    return null;
  }
}

function cookieOptions() {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax" as const,
    path: "/api/admin",
    maxAge: Math.ceil(ADMIN_CODE_TTL_MS / 1000),
  };
}

function parseCookies(header: string): Record<string, string> {
  const jar: Record<string, string> = {};
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq < 1) continue;
    jar[trimmed.slice(0, eq)] = decodeURIComponent(trimmed.slice(eq + 1));
  }
  return jar;
}

export function issueChallenge(email: string, code: string, accessToken: string, refreshToken: string): AdminChallenge | null {
  const key = signingKey();
  if (!key) return null;
  return {
    email,
    codeHash: hashCode(email, code, key),
    accessToken,
    refreshToken,
    expiresAt: Date.now() + ADMIN_CODE_TTL_MS,
    attempts: 0,
  };
}

export function replaceChallengeCode(challenge: AdminChallenge, code: string): AdminChallenge | null {
  const key = signingKey();
  if (!key) return null;
  return { ...challenge, codeHash: hashCode(challenge.email, code, key), expiresAt: Date.now() + ADMIN_CODE_TTL_MS };
}

export function codeMatches(challenge: AdminChallenge, code: string): boolean {
  const key = signingKey();
  if (!key || !/^\d{6}$/.test(code)) return false;
  const actual = Buffer.from(hashCode(challenge.email, code, key));
  const expected = Buffer.from(challenge.codeHash);
  return actual.length === expected.length && timingSafeEqual(actual, expected);
}

export function readChallenge(req: Request): AdminChallenge | null {
  const key = signingKey();
  if (!key) return null;
  const jar = parseCookies(req.headers.get("cookie") ?? "");
  const count = Number(jar[`${PREFIX}_n`]);
  if (!Number.isInteger(count) || count < 1 || count > MAX_CHUNKS) return null;
  let sealed = "";
  for (let index = 0; index < count; index += 1) {
    const part = jar[`${PREFIX}_${index}`];
    if (!part) return null;
    sealed += part;
  }
  return open(sealed, key);
}

export function writeChallenge(response: NextResponse, challenge: AdminChallenge): boolean {
  const key = signingKey();
  if (!key) return false;
  const sealed = seal(challenge, key);
  const parts = sealed.match(new RegExp(`.{1,${CHUNK}}`, "g")) ?? [];
  if (parts.length < 1 || parts.length > MAX_CHUNKS) return false;
  const options = cookieOptions();
  response.cookies.set(`${PREFIX}_n`, String(parts.length), options);
  parts.forEach((part, index) => response.cookies.set(`${PREFIX}_${index}`, part, options));
  for (let index = parts.length; index < MAX_CHUNKS; index += 1) {
    response.cookies.set(`${PREFIX}_${index}`, "", { ...options, maxAge: 0 });
  }
  return true;
}

export function clearChallenge(response: NextResponse) {
  const options = { ...cookieOptions(), maxAge: 0 };
  response.cookies.set(`${PREFIX}_n`, "", options);
  for (let index = 0; index < MAX_CHUNKS; index += 1) {
    response.cookies.set(`${PREFIX}_${index}`, "", options);
  }
}
