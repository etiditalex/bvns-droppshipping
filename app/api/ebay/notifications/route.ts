import { createHash, createPublicKey, verify, type KeyObject } from "node:crypto";
import { notificationKey } from "@/lib/dropship/ebay";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const keys = new Map<string, { key: KeyObject; digest: string; until: number }>();
const headers = { "Cache-Control": "no-store" };

function challengeCode(url: string): string {
  const query = url.split("?")[1]?.split("#")[0] ?? "";
  for (const part of query.split("&")) {
    const index = part.indexOf("=");
    if (index < 0 || decodeURIComponent(part.slice(0, index)) !== "challenge_code") continue;
    // Keep a literal "+" . URLSearchParams would turn it into a space and eBay would reject the hash.
    return decodeURIComponent(part.slice(index + 1).replace(/\+/g, "%2B"));
  }
  return "";
}

export function GET(request: Request) {
  const challenge = challengeCode(request.url);
  const token = process.env.EBAY_VERIFICATION_TOKEN;
  const endpoint = process.env.EBAY_NOTIFICATION_ENDPOINT;
  if (!challenge || challenge.length > 2048) return new Response(null, { status: 400, headers });
  if (
    !token ||
    !/^[A-Za-z0-9_-]{32,80}$/.test(token) ||
    !endpoint ||
    !/^https:\/\/[a-z0-9.-]+\/api\/ebay\/notifications$/i.test(endpoint)
  ) {
    return new Response(null, { status: 503, headers });
  }
  const challengeResponse = createHash("sha256")
    .update(challenge)
    .update(token)
    .update(endpoint)
    .digest("hex");
  return Response.json({ challengeResponse }, { headers });
}

async function signingKey(kid: string) {
  const cached = keys.get(kid);
  if (cached && cached.until > Date.now()) return cached;
  const info = await notificationKey(kid).catch((error) => {
    const stage = error?.message === "auth" ? "oauth" :
      error?.message === "Missing eBay credentials" ? "configuration" : "key lookup";
    console.error("[ebay-notifications]", stage, Number(error?.httpStatus) || "unavailable");
    return null;
  });
  if (!info) return null;
  const digest = info.digest.trim().toLowerCase().replace("-", "");
  if (!["sha1", "sha256"].includes(digest)) throw new Error("Unexpected eBay digest");
  // Accept compact PEM, escaped line breaks and raw base64 SPKI.
  const encoded = info.key.replace(/-----(?:BEGIN|END) PUBLIC KEY-----/g, "")
    .replace(/\\[rn]|\s/g, "");
  const key = createPublicKey({ key: Buffer.from(encoded, "base64"), format: "der", type: "spki" });
  if (key.asymmetricKeyType !== "ec") throw new Error("Unexpected eBay key type");
  const entry = { key, digest, until: Date.now() + 3600000 };
  if (keys.size >= 16) keys.clear();
  keys.set(kid, entry);
  return entry;
}

export async function POST(request: Request) {
  const signature = request.headers.get("x-ebay-signature");
  if (!signature || signature.length > 4096) return new Response(null, { status: 412 });
  if (Number(request.headers.get("content-length")) > 65536) return new Response(null, { status: 413 });
  const raw = Buffer.from(await request.arrayBuffer());
  if (raw.length > 65536) return new Response(null, { status: 413 });
  let kid: string, signed: string;
  try {
    const data = JSON.parse(Buffer.from(signature, "base64").toString("utf8"));
    kid = data.kid;
    signed = data.signature;
    if (typeof kid !== "string" || !/^[a-z0-9_-]{1,128}$/i.test(kid) || typeof signed !== "string" || !signed)
      return new Response(null, { status: 412 });
  } catch {
    return new Response(null, { status: 412 });
  }
  try {
    const entry = await signingKey(kid);
    if (!entry) return new Response(null, { status: 503 });
    const { key, digest } = entry;
    if (!verify(digest, raw, key, Buffer.from(signed, "base64"))) return new Response(null, { status: 412 });
  } catch {
    console.error("[ebay-notifications] signing key or signature processing failed");
    return new Response(null, { status: 503 });
  }
  try {
    const event = JSON.parse(raw.toString("utf8"));
    if (event?.metadata?.topic !== "MARKETPLACE_ACCOUNT_DELETION" || !event?.notification?.notificationId)
      return new Response(null, { status: 400 });
    // BVNS persists listing IDs only. No eBay userId, username or eIAS token is
    // stored or mapped to local buyers. Revisit if account linking is added.
    return new Response(null, { status: 204 });
  } catch {
    return new Response(null, { status: 400 });
  }
}
