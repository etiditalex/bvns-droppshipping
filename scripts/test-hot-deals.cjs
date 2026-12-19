// In-memory tests only. No database connection or email delivery.
const ts = require("typescript"),
  fs = require("node:fs"),
  assert = require("node:assert/strict");
function load(path, imports = {}) {
  const out = {};
  new Function(
    "exports",
    "require",
    ts.transpileModule(fs.readFileSync(path, "utf8"), {
      compilerOptions: {
        module: ts.ModuleKind.CommonJS,
        target: ts.ScriptTarget.ES2022,
      },
    }).outputText,
  )(out, (name) => {
    assert.ok(imports[name], name);
    return imports[name];
  });
  return out;
}
const template = load("lib/email/hot-deals.ts", {
  "@/lib/site": { SITE_URL: "https://bvns.co.ke", SOCIAL_LINKS: [] },
});
const items = [
  {
    id: 1,
    name: "Phone <script>",
    image_url: "https://example.org/phone.jpg",
    shop_price: 750,
    shop_original: 1000,
  },
];
const token = "12345678-abcd-1234-0000-123456789abc";
const rows = [
  { email: "a@example.org", unsubscribe_token: token },
  {
    email: "b@example.org",
    unsubscribe_token: token.replace("a", "b"),
    unsubscribed_at: "yesterday",
  },
];
const job = {
  id: "batch1",
  product_ids: [1],
  created_at: new Date().toISOString(),
};
for (let count = 1; count <= 12; count++) {
  const products = Array.from({ length: count }, (_, i) => ({
    ...items[0],
    id: i + 1,
  }));
  const { html, text } = template.hotDeals(products, token);
  const expected = products.slice(0, 10).map((p) => "/product/" + p.id);
  assert.deepEqual(html.match(/\/product\/\d+/g), expected);
  assert.deepEqual(text.match(/\/product\/\d+/g), expected);
}
let sends = 0;
const db = {
  from(name) {
    let data =
      name === "hot_deal_jobs" ? [job] : name === "products" ? items : rows;
    return new Proxy(
      {},
      {
        get(_, method, proxy) {
          if (method === "then") return (resolve) => resolve({ data });
          return (key, value) => {
            if (method === "maybeSingle" || method === "single")
              return { data: data[0] };
            if (method === "is" || method === "or")
              data = data.filter(
                (r) => !r[method === "or" ? "last_digest" : key],
              );
            if (method === "update") data.forEach((r) => Object.assign(r, key));
            if (method === "eq" && key === "unsubscribe_token")
              data = data.filter((r) => r[key] === value);
            return proxy;
          };
        },
      },
    );
  },
};
const admin = { "@/lib/supabase/admin": { adminClient: () => db } };
const worker = load("lib/email/dispatch-deals.ts", {
  ...admin,
  "@/lib/email/hot-deals": template,
  "@/lib/email/deliver": { resendFrom: () => "test@example.org" },
  resend: {
    Resend: class {
      batch = {
        send: async (mails) => {
          assert.equal(mails.length, 1);
          assert.equal(mails[0].to, rows[0].email);
          if (job.campaign_subject)
            assert.equal(mails[0].subject, job.campaign_subject);
          assert.match(mails[0].html, /25% OFF/);
          assert.ok(!mails[0].html.includes("<script>"));
          assert.ok(mails[0].headers["List-Unsubscribe"].includes(token));
          sends++;
          return { data: { data: [{}] } };
        },
      };
    },
  },
});
const cron = load("app/api/cron/hot-deals/route.ts", {
  ...admin,
  "@/lib/email/dispatch-deals": worker,
});
const unsub = load("app/api/newsletter/unsubscribe/route.ts", admin);
async function test() {
  Object.assign(process.env, {
    CRON_SECRET: "local",
    RESEND_API_KEY: "fake",
    HOT_DEALS_ENABLED: "true",
  });
  const req = new Request("https://example.org", {
    headers: { Authorization: "Bearer local" },
  });
  assert.equal((await cron.GET(new Request(req.url))).status, 401);
  assert.equal(await worker.dispatchDeals(db, job.id), 1);
  assert.ok(job.completed_at);
  assert.equal(job.last_token, token);
  await cron.GET(req);
  assert.equal(sends, 1);
  Object.assign(job, {
    id: "csv-job",
    campaign_subject: "BVNS Shoes and phones",
    last_token: null,
    completed_at: null,
    accepted_count: 0,
  });
  db.rpc = async (name, args) => {
    assert.equal(name, "campaign_batch");
    assert.equal(args.campaign, job.id);
    return { data: [rows[0]] };
  };
  assert.equal(await worker.dispatchDeals(db, job.id), 1);
  assert.equal(job.accepted_count, 1);
  assert.equal(sends, 2);
  const link = new Request(req.url + "?token=" + token);
  unsub.GET();
  assert.ok(!rows[0].unsubscribed_at);
  assert.equal((await unsub.POST(link)).status, 200);
  assert.ok(rows[0].unsubscribed_at);
  console.log("Hot Deals checks passed");
}
test().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
