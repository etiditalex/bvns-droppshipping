const assert = require("node:assert/strict"),
  ts = require("typescript"),
  fs = require("node:fs");
const out = {};
new Function(
  "exports",
  ts.transpileModule(fs.readFileSync("lib/email/import-digest.ts", "utf8"), {
    compilerOptions: { module: 1, target: 9 },
  }).outputText,
)(out);
const { nairobiDate, nairobiDayStart, mergeDigestProducts } = out;
assert.equal(nairobiDate(Date.parse("2026-12-19T21:00:00Z")), "2026-12-20");
assert.equal(nairobiDate(Date.parse("2026-12-19T20:59:59Z")), "2026-12-19");
assert.equal(nairobiDayStart(Date.parse("2026-12-19T21:00:00Z")), "2026-12-20T00:00:00+03:00");
assert.deepEqual(
  mergeDigestProducts([{ product_ids: [1, 2] }, { product_ids: [2, 3, 4] }], 2),
  [3, 4],
);
assert.deepEqual(mergeDigestProducts([{ product_ids: null }, {}]), []);
console.log("Import digest: one Kenya day, newest listings kept.");
