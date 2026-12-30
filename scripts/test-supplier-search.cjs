/* Run with node scripts/test-supplier-search.cjs. No network or database required. */
const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const ts = require("typescript");
const root = path.resolve(__dirname, "..");
const env = { ALIEXPRESS_APP_KEY: "dummy", ALIEXPRESS_APP_SECRET: "dummy", ALIEXPRESS_TRACKING_ID: "dummy" };
let records, sent, saved;
async function fakeFetch(_, options) {
  sent = options.body;
  return { ok: true, text: async () => JSON.stringify({ products: records }) };
}
function load(filename) {
  const module = { exports: {} };
  const resolve = id => {
    if (id === "server-only") return {};
    if (id.startsWith("@/")) return load(path.join(root, id.slice(2)));
    if (id.startsWith(".")) return load(path.resolve(path.dirname(filename), id));
    return require(id);
  };
  const js = ts.transpile(fs.readFileSync(filename + ".ts", "utf8"), {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS, esModuleInterop: true
  });
  new Function("exports", "require", "fetch", "process", js)(module.exports, resolve, fakeFetch, { env });
  return module.exports;
}
const { pullAliExpressIntoCatalog, aliQuotes } = load(path.join(root, "lib/dropship/aliexpress"));
const { catalogMatcher } = load(path.join(root, "lib/dropship/search-match"));
const admin = {
  order() { return this; }, range() { return { data: [] }; },
  from() { return this; }, select() { return this; }, eq() { return this; }, in() { return { data: [] }; },
  upsert(rows) { saved = rows; return { select: () => ({ data: rows.map((r,i) => ({...r,shop_price:r.price_kes+123,id:i+1})) }) }; }
};
async function test(query, category, titles, expected, automatic = false) {
  records = titles.map((product_title,i) => ({
    product_id: String(100000001+i), product_title, target_sale_price: "500",
    product_main_image_url: "https://example.org/product.jpg"
  }));
  saved = []; sent = null;
  const result = await pullAliExpressIntoCatalog(admin,{query, category, automatic});
  assert.equal(sent.get("keywords") || sent.get("product_ids"),query);
  assert.deepEqual(saved.map(r => r.name), expected, query);
  assert.equal(result.products.length,expected.length);
  result.products.forEach((p,i)=>assert.equal(p.price,saved[i].price_kes+123));
  if (!automatic && sent.has("keywords")) for (const title of expected) assert.ok(catalogMatcher(query)(title,65000),title);
}
(async () => {
  const tool = "1005009806803482";
  records = [
    {product_id:tool,target_sale_price:"4.57",target_app_sale_price:"1.50"},
    {product_id:"100000002",target_app_sale_price:"0.99"},
    {product_id:"100000003",target_sale_price:"630",target_sale_price_currency:"KES"},
    {product_id:"100000004",sale_price:"1.00"},
    {product_id:"100000005",target_sale_price:"3-10"},
  ];
  const quotes = await aliQuotes(records.map(r=>r.product_id));
  assert.equal(sent.get("country"),"KE");
  assert.deepEqual([...quotes],[[tool,653],["100000003",630]]);
  records = [{product_id:tool,target_sale_price:"6.00"}];
  assert.equal((await aliQuotes([tool])).get(tool),780);
  await test("Samsung Galaxy S24","",["Samsung Galaxy S24 case","Samsung Galaxy S24"],["Samsung Galaxy S24"]);
  const hp = "HP EliteBook laptop 16 GB RAM";
  const phone = "Samsung Galaxy S24 smartphone 256GB";
  await test("HP laptop 16GB","Computers",["Dell laptop 16GB",hp,"HP laptop 8GB","HP laptop bag 16GB"],[hp]);
  await test("Samsung phone 256GB","Phone",["Xiaomi phone 256GB",phone,"Samsung phone case 256GB"],[phone]);
  await test("iPhone 15","Phone",["iPhone 14","iPhone 15 case","Apple iPhone15"],["Apple iPhone15"]);
  await test("iPhone 15 case","Accessories",["iPhone 15","Case for iPhone 15"],["Case for iPhone 15"]);
  await test("red running shoes","Shoes",["Black running shoes","Red shoe","Red running shoe"],["Red running shoe"]);
  await test("office chair","Home",["Office desk","Office chair cover","Office chair"],["Office chair"]);
  await test("blue handbag","Bags",["Red handbag","Blue backpack"],[]);
  await test("100000001","",["One","Two"],["One"]);
  await test("fashion clothes dress shirt jacket hoodie","Fashion",["Summer dress","Speaker"],["Summer dress"],true);
  console.log("10 supplier search regression checks passed");
})();
