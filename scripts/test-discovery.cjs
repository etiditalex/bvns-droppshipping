// Run with node scripts/test-discovery.cjs. Use an in-memory catalogue with
// a deliberately low response limit to exercise the sitemap batch loop.
const fs = require("node:fs");
const ts = require("typescript");
const assert = require("node:assert/strict");
const count = 100001;
const query = {
  count,
  select() {
    return this;
  },
  eq(k, v) {
    assert.equal(k, "is_active");
    assert.equal(v, true);
    return this;
  },
  order(k) {
    assert.equal(k, "id");
    return this;
  },
  range(from, to) {
    const length = Math.max(0, Math.min(317, to - from + 1, count - from));
    return {
      data: Array.from({ length }, (_, i) => ({
        id: from + i + 1,
        image_url: "https://example.org/item.jpg?w=1&h=2",
      })),
    };
  },
};
const mocks = {
  "@/lib/site": { SITE_URL: "https://bvns.co.ke" },
  "@/lib/supabase/public": { publicClient: () => ({ from: () => query }) },
  "@/lib/dropship/shop-search": {
    productPath: (id) => "/product/" + id,
    shopDepartmentPath: (d) => "/department/" + d.slug,
  },
  "@/lib/dropship/departments-server": {
    getShopDepartments: async () => [{ slug: "shoes" }],
  },
};
const api = {};
new Function(
  "exports",
  "require",
  ts.transpile(fs.readFileSync("lib/sitemaps.ts", "utf8"), {
    module: ts.ModuleKind.CommonJS,
    target: ts.ScriptTarget.ES2022,
  }),
)(api, (id) => mocks[id]);
(async () => {
  const index = await (await api.sitemapIndex()).text();
  const parts = Array.from(index.matchAll(/sitemaps\/([^<]+)/g), (m) => m[1]);
  assert.equal(parts.length, 22);
  let last = 0;
  for (const part of parts) {
    const xml = await (await api.sitemapPart(part)).text();
    if (part === "pages.xml") {
      assert.match(xml, /department\/shoes/);
      assert.doesNotMatch(xml, /\/(admin|cart|account)/);
      continue;
    }
    assert.match(xml, /w=1&amp;h=2/);
    for (const m of xml.matchAll(
      /<loc>https:\/\/bvns\.co\.ke\/product\/(\d+)<\/loc>/g,
    ))
      assert.equal(Number(m[1]), ++last);
  }
  assert.equal(last, count);
  assert.equal((await api.sitemapPart("products-0.xml")).status, 404);
  assert.equal((await api.sitemapPart("products-22.xml")).status, 404);
  query.range = () => ({ error: true });
  assert.equal((await api.sitemapPart("products-1.xml")).status, 503);
  console.log(
    "Verified all",
    last,
    "product URLs, department links, escaped images and failure responses.",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
