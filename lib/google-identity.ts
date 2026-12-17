import "server-only";
import { createPublicKey, verify, type JsonWebKey } from "node:crypto";

type Key = JsonWebKey & { kid: string };
let cache: { expires: number; keys: Key[] } | undefined;
async function keys() {
  if (cache && cache.expires > Date.now()) return cache.keys;
  const res = await fetch("https://www.googleapis.com/oauth2/v3/certs", {
    cache: "no-store",
    signal: AbortSignal.timeout(6000),
  });
  if (!res.ok) throw Error("Google signing keys unavailable");
  const age = Number(
    res.headers.get("cache-control")?.match(/max-age=(\d+)/)?.[1] ?? 60,
  );
  const { keys } = await res.json();
  cache = { keys, expires: Date.now() + 1000 * Math.min(age, 3600) };
  return cache.keys;
}
function decode(part: string) {
  try {
    return JSON.parse(Buffer.from(part, "base64url").toString("utf8"));
  } catch {
    return null;
  }
}
export async function googleIdentity(
  token: unknown,
  clientId: string,
  nonce: string,
) {
  if (
    typeof token !== "string" ||
    token.length > 8192 ||
    !/^[-\w]+\.[-\w]+\.[-\w]+$/.test(token)
  )
    return null;
  const [header, payload, sig] = token.split(".");
  const h = decode(header);
  if (h?.alg !== "RS256" || typeof h.kid !== "string") return null;
  const key = (await keys()).find(
    (k) =>
      k.kid === h.kid &&
      k.kty === "RSA" &&
      k.alg === "RS256" &&
      k.use === "sig",
  );
  if (
    !key ||
    !verify(
      "RSA-SHA256",
      Buffer.from(header + "." + payload),
      createPublicKey({ key, format: "jwk" }),
      Buffer.from(sig, "base64url"),
    )
  )
    return null;
  const p = decode(payload);
  const now = Date.now() / 1000;
  if (
    !["accounts.google.com", "https://accounts.google.com"].includes(p?.iss) ||
    p.aud !== clientId ||
    (p.azp !== undefined && p.azp !== clientId) ||
    !nonce ||
    p.nonce !== nonce ||
    !Number.isSafeInteger(p.exp) ||
    p.exp <= now ||
    !Number.isSafeInteger(p.iat) ||
    p.iat > now + 60 ||
    p.iat < now - 600 ||
    typeof p.sub !== "string" ||
    !p.sub.trim() ||
    p.sub.length > 255 ||
    p.email_verified !== true ||
    typeof p.email !== "string"
  )
    return null;
  const email = p.email.trim().toLowerCase();
  if (email.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    return null;
  // Google may not control third-party mailboxes. Require the existing email code for those.
  if (
    !email.endsWith("@gmail.com") &&
    !(typeof p.hd === "string" && p.hd.trim())
  )
    return null;
  return { email, sub: p.sub as string };
}
