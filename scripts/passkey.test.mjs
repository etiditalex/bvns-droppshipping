import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import * as crypto from "node:crypto";
import { createRequire } from "node:module";
import ts from "typescript";
const require = createRequire(import.meta.url);
const webauthn = require("@simplewebauthn/server");
const { encodeCBOR } = createRequire(require.resolve("@simplewebauthn/server"))(
  "@levischuck/tiny-cbor",
);
const b64 = (b) => Buffer.from(b).toString("base64url");
const hash = (b) => crypto.createHash("sha256").update(b).digest();
const origin = "https://bvns.co.ke";
test("enroll and authenticate a simulated ES256 passkey, reject invalid requests", async () => {
  const rows = {},
    jar = new Map(),
    sessions = [];
  const user = { id: crypto.randomUUID(), email: "shopper@example.org" };
  let signedIn = false;
  const db = {
    from(table) {
      return {
        eq() {
          return this;
        },
        gt() {
          return this;
        },
        lt() {
          return this;
        },
        select() {
          return this;
        },
        delete() {
          return this;
        },
        order() {
          return { data: [] };
        },
        maybeSingle() {
          return { data: user };
        },
        single() {
          return { data: { ...rows[table], shop_customers: user } };
        },
        insert(row) {
          rows[table] = row;
          return {};
        },
        update() {
          return this;
        },
      };
    },
  };
  const mocks = {
    "node:crypto": crypto,
    "@simplewebauthn/server": webauthn,
    "next/headers": {
      cookies: () => ({
        get: (k) => ({ value: jar.get(k) }),
        set: (k, v) => jar.set(k, v),
      }),
    },
    "@/lib/customer": {
      customer: () => (signedIn ? user : null),
      sessionKey: () => "session",
      sessionDigest: (s) => b64(hash(s)),
      saveSession: (s) => sessions.push(s),
    },
    "@/lib/supabase/admin": { adminClient: () => db },
    "@/lib/rate-limit": {
      getClientIp: () => "",
      checkCustomerRateLimit: () => ({ allowed: true }),
    },
  };
  const exports = {};
  const code = ts.transpileModule(
    readFileSync("app/api/account/passkey/route.ts", "utf8"),
    {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    },
  ).outputText;
  new Function("exports", "require", code)(exports, (k) => mocks[k]);
  const post = (purpose, response, source = origin) =>
    exports.POST(
      new Request(origin + "/api/account/passkey", {
        method: "POST",
        headers: { origin: source, "content-type": "application/json" },
        body: JSON.stringify({ purpose, response }),
      }),
    );
  assert.equal((await post("register")).status, 401);
  assert.equal((await post("login", null, "https://example.org")).status, 403);
  signedIn = true;
  const { privateKey, publicKey } = crypto.generateKeyPairSync("ec", {
    namedCurve: "prime256v1",
  });
  const { x, y } = publicKey.export({ format: "jwk" });
  const cose = encodeCBOR(
    new Map([
      [1, 2],
      [3, -7],
      [-1, 1],
      [-2, Buffer.from(x, "base64url")],
      [-3, Buffer.from(y, "base64url")],
    ]),
  );
  const raw = crypto.randomBytes(32),
    id = b64(raw);
  const base = {
    id,
    rawId: id,
    type: "public-key",
    clientExtensionResults: {},
  };
  const client = async (purpose) =>
    Buffer.from(
      JSON.stringify({
        type: purpose === "register" ? "webauthn.create" : "webauthn.get",
        challenge: (await (await post(purpose)).json()).options.challenge,
        origin,
        crossOrigin: false,
      }),
    );
  const rp = hash("bvns.co.ke");
  const authData = Buffer.concat([
    rp,
    Buffer.from([69, 0, 0, 0, 0]),
    Buffer.alloc(16),
    Buffer.from([0, 32]),
    raw,
    cose,
  ]);
  const obj = encodeCBOR(
    new Map([
      ["fmt", "none"],
      ["attStmt", new Map()],
      ["authData", authData],
    ]),
  );
  const reg = await post("register", {
    ...base,
    response: {
      clientDataJSON: b64(await client("register")),
      attestationObject: b64(obj),
      transports: ["internal"],
    },
  });
  assert.equal(reg.status, 200, await reg.text());
  signedIn = false;
  for (const flag of [1, 5]) {
    const data = await client("login");
    const auth = Buffer.concat([rp, Buffer.from([flag, 0, 0, 0, 1])]);
    const signature = crypto.sign(
      "sha256",
      Buffer.concat([auth, hash(data)]),
      privateKey,
    );
    const assertion = {
      ...base,
      response: {
        clientDataJSON: b64(data),
        authenticatorData: b64(auth),
        signature: b64(signature),
        userHandle: b64(user.id),
      },
    };
    const result = await post("login", assertion);
    assert.equal(result.status, flag === 5 ? 200 : 400, await result.text());
    assert.equal((await post("login", assertion)).status, 400);
  }
  assert.equal(sessions.length, 1);
  assert.equal(rows.shop_sessions.customer_id, user.id);
});
