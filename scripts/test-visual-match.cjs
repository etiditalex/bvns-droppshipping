const assert = require("node:assert/strict"),
  ts = require("typescript"),
  fs = require("node:fs");
const out = {};
new Function(
  "exports",
  ts.transpileModule(fs.readFileSync("lib/dropship/visual-match.ts", "utf8"), {
    compilerOptions: { module: 1, target: 9 },
  }).outputText,
)(out);
const { visualPrint, visualDistance, closeMatches, missedSearch, MAX_CLOSE } = out;

function rgb(fill) {
  const data = new Uint8Array(432);
  for (let i = 0; i < 432; i += 3) {
    data[i] = fill[0];
    data[i + 1] = fill[1];
    data[i + 2] = fill[2];
  }
  return data;
}
function block() {
  const data = new Uint8Array(432);
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 12; x++) {
      const i = (y * 12 + x) * 3;
      const on = x > 3 && x < 9 && y > 2 && y < 10;
      data[i] = on ? 30 : 250;
      data[i + 1] = on ? 30 : 250;
      data[i + 2] = on ? 40 : 250;
    }
  }
  return data;
}
function stripe() {
  const data = new Uint8Array(432);
  for (let y = 0; y < 12; y++) {
    for (let x = 0; x < 12; x++) {
      const i = (y * 12 + x) * 3;
      const on = y % 2 === 0;
      data[i] = on ? 30 : 250;
      data[i + 1] = on ? 30 : 250;
      data[i + 2] = on ? 40 : 250;
    }
  }
  return data;
}

const phone = visualPrint(block());
assert.ok(visualDistance(phone, phone) < 0.01);
assert.ok(visualDistance(phone, visualPrint(block())) < 0.01);
const sameShapeRed = (() => {
  const data = block();
  for (let i = 0; i < 432; i += 3) {
    if (data[i] < 80) {
      data[i] = 180;
      data[i + 1] = 40;
      data[i + 2] = 40;
    }
  }
  return visualPrint(data);
})();
const differentShape = visualPrint(stripe());
const wash = visualPrint(rgb([40, 40, 50]));
assert.ok(
  visualDistance(phone, sameShapeRed) < visualDistance(phone, differentShape),
  "shape should beat a colour-only match",
);
assert.ok(visualDistance(phone, wash) > visualDistance(phone, sameShapeRed));
assert.deepEqual(
  closeMatches([
    { id: "near", score: 0.2 },
    { id: "far", score: MAX_CLOSE + 0.2 },
  ]).map((m) => m.id),
  ["near"],
);
assert.deepEqual(closeMatches([{ id: "noise", score: MAX_CLOSE + 0.01 }]), []);
assert.equal(
  missedSearch("red kettle"),
  'Sorry, your search "red kettle" did not match any products. Please try again',
);
assert.equal(
  missedSearch(""),
  'Sorry, your search "" did not match any products. Please try again',
);
console.log("Visual match prefers similar product shape over colour wash.");
