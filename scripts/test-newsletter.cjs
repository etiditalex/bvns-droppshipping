const assert = require("node:assert/strict"),
  ts = require("typescript"),
  fs = require("node:fs");
let saved = false,
  opted = false,
  attempts = 0;
const query = {
  upsert() {
    return this;
  },
  select() {
    return this;
  },
  eq() {
    return this;
  },
  single() {
    return { data: { unsubscribed_at: opted ? "today" : null } };
  },
  then(resolve) {
    resolve({ data: saved ? [] : [{}] });
    saved = true;
  },
};
const imports = {
  "next/server": { NextResponse: Response },
  "@/lib/rate-limit": {
    checkNewsletterRateLimit: () => ({ allowed: true }),
    getClientIp: () => "",
  },
  "@/lib/supabase/admin": { adminClient: () => ({ from: () => query }) },
  "@/lib/email/send-newsletter-welcome": {
    sendNewsletterWelcome: async () =>
      ++attempts === 1 ? { error: "failed" } : { id: "accepted" },
  },
};
const api = {};
new Function(
  "exports",
  "require",
  ts.transpileModule(fs.readFileSync("app/api/newsletter/route.ts", "utf8"), {
    compilerOptions: { module: 1, target: 9 },
  }).outputText,
)(api, (k) => imports[k]);
async function test() {
  const submit = () =>
    api.POST({ json: async () => ({ email: "test@example.org" }) });
  assert.equal((await submit()).status, 502);
  assert.equal((await (await submit()).json()).sent, true);
  assert.equal((await (await submit()).json()).sent, true);
  opted = true;
  assert.equal((await (await submit()).json()).sent, false);
  assert.equal(attempts, 3);
  console.log("Welcome failure, retry, existing signup and opt-out passed");
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
