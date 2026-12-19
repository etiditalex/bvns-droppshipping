const assert = require("node:assert/strict"),
  ts = require("typescript"),
  fs = require("node:fs");
const out = {};
new Function(
  "exports",
  ts.transpileModule(fs.readFileSync("lib/dropship/store-title.ts", "utf8"), {
    compilerOptions: { module: 1, target: 9 },
  }).outputText,
)(out);
const { storeTitle } = out;
assert.equal(
  storeTitle("2024 Hot Sale Wireless Wireless Earbuds – Free Shipping"),
  "Wireless Earbuds",
);
assert.equal(storeTitle("BVNS Kenya tote"), "BVNS Kenya tote");
assert.equal(storeTitle("ab"), "ab");
assert.equal(storeTitle("New Arrival | Phone Case"), "Phone Case");
console.log("Store title cleanup passed");
