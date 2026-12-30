const assert = require("node:assert/strict");
const ts = require("typescript");
const fs = require("node:fs");
let price, writes, fail, refreshed, quantity;
const db = {
  from() { return this; }, eq() { return this; }, select() { return this; },
  update(patch) { writes.push(patch); return this; },
  maybeSingle() { return { data: fail ? null : { id: 5 } }; }
};
function load(name, dependencies) {
  const code = ts.transpile(fs.readFileSync("lib/dropship/"+name+".ts","utf8"), {
    target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS
  });
  const out = {};
  new Function("exports","require","process",code)(out, id => dependencies[id], {env:{}});
  return out;
}
const {checkPrices} = load("refresh-prices", {
  "./supplier-policy":load("supplier-policy",{}),
  "@/lib/shop-cache":{refreshShop(){ refreshed++; }},
  "./aliexpress":{async aliQuotes(){ return new Map([["123456",price]]); }},
  "./ebay":{async ebayRefreshPrice(id,n){ quantity=n; return price; }}
});
async function run(value,scheduled=false,source="aliexpress") {
  price=value; writes=[]; refreshed=0;
  return checkPrices(db,[{id:5,source,source_product_id:"123456",price_kes:230,shop_price:430,original_price_kes:480}],scheduled,new Map([[5,3]]));
}
(async()=>{
  assert.equal((await run(653)).blocked,1);
  assert.deepEqual(writes,[{price_kes:653,original_price_kes:null}]);
  assert.equal(refreshed,1);
  assert.equal((await run(230)).blocked,0);
  assert.equal(writes.length,0);
  assert.equal((await run(null)).blocked,1);
  assert.equal(writes.length,0);
  assert.equal((await run(215,true)).changed,1);
  assert.ok(writes[0].supplier_checked_at);
  assert.equal(writes[0].price_kes,215);
  assert.equal((await run(null,true)).blocked,1);
  assert.deepEqual(Object.keys(writes[0]),["supplier_attempt_at"]);
  assert.equal((await run(700,false,"ebay")).blocked,1);
  assert.equal(quantity,3);
  fail=true;
  assert.equal((await run(653)).errors,1);
  assert.equal(refreshed,0);
  console.log("Price refresh and checkout checks passed");
})();
