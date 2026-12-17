import { readFileSync } from "node:fs";
import { generateKeyPairSync, sign } from "node:crypto";
import { strict as assert } from "node:assert";
import { test } from "node:test";
import ts from "typescript";
import { runInNewContext } from "node:vm";
import * as crypto from "node:crypto";

// Run with node --test scripts/google-sign-in.test.mjs. No network or database.
function load(path, mocks) {
  const code = ts.transpileModule(readFileSync(path, "utf8"), {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText;
  const exports = {};
  runInNewContext(code, {
    exports,
    require: (key) => mocks[key],
    process: { env: { GOOGLE_CLIENT_ID: "test-client" } },
    Buffer,
    AbortSignal,
    Response,
    URL,
    fetch: async () => Response.json({ keys: [key] }),
  });
  return exports;
}
const { privateKey, publicKey } = generateKeyPairSync("rsa", {
  modulusLength: 2048,
});
const key = {
  ...publicKey.export({ format: "jwk" }),
  kid: "test",
  alg: "RS256",
  use: "sig",
};
const identity = load("lib/google-identity.ts", { "node:crypto": crypto });
const encode = (value) =>
  Buffer.from(JSON.stringify(value)).toString("base64url");
const now = Math.floor(Date.now() / 1000);
function token(nonce, override = {}) {
  const input =
    encode({ kid: "test", alg: "RS256" }) +
    "." +
    encode({
      nonce,
      iss: "https://accounts.google.com",
      aud: "test-client",
      sub: "123",
      email: "Shopper@gmail.com",
      email_verified: true,
      iat: now,
      exp: now + 300,
      ...override,
    });
  return (
    input +
    "." +
    sign("RSA-SHA256", Buffer.from(input), privateKey).toString("base64url")
  );
}
test("Google customer login and rejection paths", async () => {
  const jar = new Map();
  const cookies = () => ({
    get: (k) => ({ value: jar.get(k) }),
    set: (k, v) => jar.set(k, v),
  });
  const sessions = [];
  const digest = (s) => crypto.createHash("sha256").update(s).digest("hex");
  let params;
  const { GET, POST } = load("app/api/account/google/route.ts", {
    "node:crypto": crypto,
    "next/headers": { cookies },
    "@/lib/customer": {
      sessionDigest: digest,
      saveSession: (t) => sessions.push(t),
    },
    "@/lib/supabase/admin": {
      adminClient: () => ({
        rpc: async (name, p) => {
          assert.equal(name, "shop_google_sign_in");
          params = p;
          return { data: true };
        },
      }),
    },
    "@/lib/rate-limit": {
      getClientIp: () => "",
      checkCustomerRateLimit: () => ({ allowed: true }),
    },
    "@/lib/google-identity": identity,
  });
  const challenge = async () => (await (await GET()).json()).nonce;
  const post = (credential, origin = "https://bvns.co.ke") =>
    POST(
      new Request("https://bvns.co.ke/api/account/google", {
        method: "POST",
        headers: { origin, "content-type": "application/json" },
        body: JSON.stringify({ credential }),
      }),
    );
  for (const claims of [
    { aud: "other" },
    { iss: "wrong" },
    { exp: now - 1 },
    { nonce: "wrong" },
    { email_verified: false },
    { email: "test@example.org" },
    { sub: "" },
  ]) {
    assert.equal((await post(token(await challenge(), claims))).status, 401);
  }
  assert.equal((await post(token(await challenge()) + "bad")).status, 401);
  assert.equal(sessions.length, 0);
  const jwt = token(await challenge());
  assert.equal((await post(jwt, "https://example.org")).status, 403);
  assert.equal((await post(jwt)).status, 200);
  assert.equal(params.p_email, "shopper@gmail.com");
  assert.equal(params.p_session, digest(sessions[0]));
  assert.equal((await post(jwt)).status, 401);
  assert.equal(
    (
      await post(
        token(await challenge(), {
          email: "test@example.org",
          hd: "example.org",
        }),
      )
    ).status,
    200,
  );
  assert.equal(sessions.length, 2);
});
