/* Run with node scripts/test-supplier-search.cjs. No network or database required. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
function load(filename) {
  const module = { exports: {} };
  const resolve = (id) => {
    if (id === "server-only") return {};
    if (id.startsWith("@/")) return load(path.join(root, id.slice(2)));
    if (id.startsWith(".")) return load(path.resolve(path.dirname(filename), id));
    return require(id);
  };
  const js = ts.transpile(fs.readFileSync(filename + ".ts", "utf8"), {
    target: ts.ScriptTarget.ES2022,
    module: ts.ModuleKind.CommonJS,
    esModuleInterop: true,
  });
  new Function("exports", "require", "fetch", "process", js)(module.exports, resolve, fakeFetch, { env });
  return module.exports;
}
const env = { EBAY_CLIENT_ID: "dummy", EBAY_CLIENT_SECRET: "dummy", DROPSHIP_USD_TO_KES: "130" };
const listing = {
  itemId: "v1|123456789012|0",
  title: "Red running shoes",
  categories: [{ categoryName: "Shoes" }],
  buyingOptions: ["FIXED_PRICE"],
  price: { currency: "USD", value: "10.00" },
  shippingOptions: [{ shippingCost: { currency: "USD", value: "2" } }],
  estimatedAvailabilities: [{ estimatedAvailabilityStatus: "IN_STOCK", estimatedAvailableQuantity: 2 }],
  image: { imageUrl: "https://i.ebayimg.com/images/test.jpg" },
};
let tokens = 0,
  requests = 0,
  code = 200,
  saved = [],
  items = [listing],
  detail = listing;
async function fakeFetch(url, opts) {
  if (url.includes("/oauth2/token")) {
    tokens++;
    assert.ok(opts.headers.Authorization.startsWith("Basic "));
    return Response.json({ access_token: "dummy", expires_in: 7200 });
  }
  requests++;
  assert.equal(opts.headers.Authorization, "Bearer dummy");
  if (code !== 200) {
    const status = code;
    code = 200;
    return new Response("", { status });
  }
  if (url.includes("item_summary/search")) {
    assert.ok(new URL(url).searchParams.get("filter").includes("deliveryCountry:KE"));
    return Response.json({ itemSummaries: items });
  }
  return Response.json(detail);
}
const db = {
  order() { return this; }, range() { return { data: [] }; },
  from() {
    return this;
  },
  select() {
    return this;
  },
  eq() {
    return this;
  },
  in(field, ids) {
    return { data: saved.filter((r) => ids.includes(r[field])) };
  },
  upsert(rows, options) {
    assert.equal(options.onConflict, "source,source_product_id");
    for (const row of rows)
      if (!saved.some((s) => s.source_product_id === row.source_product_id))
        saved.push({ ...row, shop_price: 2228, id: saved.length + 1, is_active: true });
    return {};
  },
};
const modulePath = path.join(root, "lib/dropship/ebay");
(async () => {
  const sandbox = load(modulePath);
  const input = { query: "red running shoes" };
  const result = await sandbox.pullEbayIntoCatalog(db, input);
  assert.equal(result.preview, true);
  assert.equal(saved.length, 0);
  assert.equal(sandbox.ebayPublic(), false);
  env.EBAY_ENVIRONMENT = "production";
  const live = load(modulePath);
  assert.equal(live.ebayPublic(), false);
  const pull = (query = input.query) => live.pullEbayIntoCatalog(db, { query });
  const before = tokens;
  const [a, b] = await Promise.all([pull(), pull()]);
  assert.equal(tokens, before + 1);
  assert.equal(saved.length, 1);
  assert.equal(a.products[0].source, "ebay");
  assert.equal(saved[0].price_kes, 1560);
  assert.equal(a.products[0].price, 2228);
  assert.equal(b.products[0].category, "Clothing, Shoes & Accessories");
  assert.ok(!("source_url" in a.products[0]));
  assert.equal((await pull("blue shoes")).products.length, 0);
  for (const patch of [
    { buyingOptions: ["AUCTION"] },
    { shippingOptions: [] },
    { price: { value: "12", currency: "EUR" } },
    { adultOnly: true },
  ]) {
    items = [{ ...listing, ...patch }];
    assert.equal((await pull()).products.length, 0);
  }
  items = [listing];
  code = 401;
  assert.equal((await pull("https://www.ebay.com/itm/shoes/123456789012")).products.length, 1);
  assert.equal(tokens, before + 2);
  const previous = requests;
  assert.equal((await pull("https://wrong.example/itm/123456789012")).products.length, 0);
  assert.equal(requests, previous);
  assert.equal(await live.ebayOrderAvailable(listing.itemId, 3, 1560), false);
  assert.equal(await live.ebayOrderAvailable(listing.itemId, 2, 1560), true);
  assert.equal(await live.ebayOrderAvailable(listing.itemId, 1, 1559), false);
  const { priceCart } = load(path.join(root, "lib/orders"));
  const cart = () => priceCart(db, [{ id: 1, quantity: 1 }]);
  const order = await cart();
  assert.equal(order.subtotal, a.products[0].price);
  assert.equal(order.items[0].source, "ebay");
  assert.equal(order.items[0].supplier_unit_cost_kes, 1560);
  assert.equal(order.items[0].unit_price_kes - order.items[0].supplier_unit_cost_kes, 668);
  detail = { ...listing, estimatedAvailabilities: [{ estimatedAvailabilityStatus: "OUT_OF_STOCK" }] };
  assert.equal((await cart()).ok, false);
  env.EBAY_STOREFRONT_ENABLED = "true";
  const { pullStorefront } = load(path.join(root, "lib/dropship/suppliers"));
  assert.equal((await pullStorefront(db, input)).products.length, 1);
  code = 429;
  assert.equal((await pull()).status, "unavailable");
  console.log(
    "eBay sandbox, OAuth, search, pricing, import, deduplication, storefront and checkout checks passed",
  );
})();
