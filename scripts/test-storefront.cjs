const assert = require("node:assert/strict");
const ts = require("typescript");
const fs = require("node:fs");
const mod = {};
const source = fs.readFileSync("lib/dropship/storefront.ts", "utf8");
new Function(
  "exports",
  ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.CommonJS,
      target: ts.ScriptTarget.ES2022,
    },
  }).outputText,
)(mod);
const { rank, defaults, valid, classify, band } = mod;
const labels = [
  "USB charger",
  "Leather shoes",
  "Kitchen blender",
  "Makeup",
  "Folding tool",
  "Handbag",
  "Car holder",
  "Baby clothes",
  "4K TV",
];
const rows = Array.from({ length: 10800 }, (_, i) => {
  const g = 8 - Math.floor(i / 1200);
  return {
    id: i + 1,
    name: labels[g] + " " + i,
    category: "General",
    shop_price: [550, 1800, 4000, 7000, 21000][i % 5],
    image_url: "https://images.example/" + i,
    rating: 4,
    source: "catalog",
  };
});
assert(valid(defaults));
assert(!valid({ ...defaults, bands: [1, 2] }));
assert(!valid({ ...defaults, pins: [1, 1] }));
const run = (s = {}, day = 10, m = {}) =>
  rank(rows, { ...defaults, ...s }, m, day);
const ids = run();
assert.equal(new Set(ids).size, rows.length);
assert.deepEqual(run(), ids);
assert.notDeepEqual(run({}, 11).slice(0, 24), ids.slice(0, 24));
assert.deepEqual(run({ rotate: false }, 11), run({ rotate: false }, 12));
const first = ids.slice(0, 24).map((id) => rows[id - 1]);
const groups = first.map((p) => classify(p.name, p.category));
const cheap = first.filter((p) => band(p.shop_price) <= 1).length;
console.log({ total: ids.length, groups, cheap });
assert(new Set(groups).size >= 8);
assert(groups.filter((n) => n === 8).length <= 2);
assert(cheap >= 14 && cheap <= 17);
const pinned = run({ pins: [44, 22], exclude: [3] }, 10, { 44: { broken: 3 } });
assert.equal(pinned[0], 22);
assert(!pinned.includes(44));
assert(!pinned.includes(3));
rows[5].image_url = "";
rows[9].shop_price = 0;
assert.equal(run().length, rows.length - 2);
const small = rank(rows.slice(10, 46), defaults, {}, 10);
assert.equal(small.length, 36);
console.log("Storefront ranking checks passed");

// Exercise the server query paths before the optional migration is installed.
async function checkPages() {
  const db = {
    rpc: async () => ({ error: { code: "PGRST202" } }),
    from(table) {
      let result = rows;
      return {
        select() { return this },
        eq() { return this },
        gt(key, value) { result = result.filter(r => r[key] > value); return this },
        neq(key, value) { result = result.filter(r => r[key] !== value); return this },
        lt(key, value) { result = result.filter(r => r[key] < value); return this },
        order() { return this },
        in(key, values) { result = result.filter(r => values.includes(r[key])); return this },
        limit(n) { return { data: result.slice(0, n) } },
        single() { assert.equal(table, "storefront_settings"); return { error: { code: "PGRST205" } } },
        then(resolve) { resolve({ data: result }) },
      };
    },
  };
  const mocks = {
    "server-only": {},
    "next/cache": { unstable_cache: fn => fn },
    "@/lib/supabase/admin": { adminClient: () => db },
    "@/lib/supabase/public": { publicClient: () => db },
    "./catalog": { PUBLIC_COLUMNS: "id", mapProductRow: r => ({ id: r.id }) },
    "./storefront": mod,
  };
  const api = {};
  const server = fs.readFileSync("lib/dropship/storefront-server.ts", "utf8");
  new Function("exports", "require", ts.transpileModule(server, {
    compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
  }).outputText)(api, key => mocks[key]);
  const state = await api.snapshot();
  assert.equal(state.ready, false);
  assert.equal(state.rows.length, 10798);
  const a = await api.storefrontPage(0, 24, "");
  const b = await api.storefrontPage(a.next, 24, "");
  assert.equal(new Set([...a.products, ...b.products].map(p => p.id)).size, 48);
  const budget = await api.storefrontPage(0, 24, "budget");
  assert.equal(budget.products.length, 24);
  assert(budget.products.every(p => rows[p.id - 1].shop_price < 1000));
  assert.equal(a.hasTrends, false);
  console.log("Missing migration, pagination and budget checks passed");
}
checkPages().catch(e => { console.error(e); process.exitCode = 1 });
