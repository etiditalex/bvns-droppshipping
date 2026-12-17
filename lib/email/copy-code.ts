import "server-only";
import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from "node:crypto";
import { SITE_URL } from "@/lib/site";

function key() {
  const secret = process.env.SUPABASE_SERVICE_ROLE_KEY?.trim();
  if (!secret) throw Error("Missing code encryption key");
  return createHmac("sha256", secret).update("bvns-email-copy-v1").digest();
}

// Keep the bearer token out of request URLs, access logs and referrers.
export function copyLink(code: string) {
  if (!/^\d{6}$/.test(code)) throw Error("Expected six digits");
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", key(), iv);
  const encrypted = Buffer.concat([
    cipher.update(code + String(Date.now() + 600000)),
    cipher.final(),
  ]);
  return (
    SITE_URL +
    "/copy-code#" +
    Buffer.concat([iv, encrypted, cipher.getAuthTag()]).toString("base64url")
  );
}
export function readCopyToken(token: unknown) {
  if (typeof token !== "string" || !/^[-_a-zA-Z0-9]{63}$/.test(token))
    return null;
  try {
    const data = Buffer.from(token, "base64url");
    const cipher = createDecipheriv("aes-256-gcm", key(), data.subarray(0, 12));
    cipher.setAuthTag(data.subarray(-16));
    const plain = Buffer.concat([
      cipher.update(data.subarray(12, -16)),
      cipher.final(),
    ]).toString();
    const remaining = Number(plain.slice(6)) - Date.now();
    return remaining > 0 ? { code: plain.slice(0, 6), remaining } : null;
  } catch {
    return null;
  }
}
