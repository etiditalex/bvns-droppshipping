const assert = require("node:assert/strict");
const {
  canOptimizeRemoteImage,
  displayImage,
} = require("../lib/image-hosts");

assert.equal(canOptimizeRemoteImage("/brand/logo.jpg"), true);
assert.equal(canOptimizeRemoteImage("data:image/webp;base64,xx"), false);
assert.equal(
  canOptimizeRemoteImage("https://i.ebayimg.com/images/g/abc/s-l1600.jpg"),
  true,
);
assert.equal(
  canOptimizeRemoteImage("http://i.ebayimg.com/images/g/abc/s-l1600.jpg"),
  true,
);
assert.equal(canOptimizeRemoteImage("https://gw.alicdn.com/kf/Sabc.jpg"), true);
assert.equal(
  canOptimizeRemoteImage(
    "https://ae-pic-a2.aliexpress-media.com/kf/Sabc.jpg",
  ),
  true,
);
assert.equal(
  canOptimizeRemoteImage("https://evilalicdn.com/kf/Sabc.jpg"),
  false,
);
assert.equal(canOptimizeRemoteImage("https://example.com/photo.jpg"), false);

assert.equal(
  displayImage("https://i.ebayimg.com/images/g/abc/s-l1600.jpg", 640),
  "https://i.ebayimg.com/images/g/abc/s-l800.jpg",
);
assert.equal(
  displayImage("https://i.ebayimg.com/images/g/abc/s-l225.jpg", 640),
  "https://i.ebayimg.com/images/g/abc/s-l225.jpg",
);
assert.equal(
  displayImage("http://i.ebayimg.com/images/g/abc/s-l1600.jpg", 800),
  "https://i.ebayimg.com/images/g/abc/s-l800.jpg",
);
assert.equal(
  displayImage(
    "https://ae01.alicdn.com/kf/Sabc.jpg_960x960q75.jpg_.webp",
    640,
  ),
  "https://ae01.alicdn.com/kf/Sabc.jpg_640x640q75.jpg_.webp",
);
assert.equal(
  displayImage(
    "https://ae01.alicdn.com/kf/Sabc.jpg_960x960q75.jpg_.webp",
    700,
  ),
  "https://ae01.alicdn.com/kf/Sabc.jpg_960x960q75.jpg_.webp",
);
assert.equal(
  displayImage("https://ae01.alicdn.com/kf/Sabc.jpg", 640),
  "https://ae01.alicdn.com/kf/Sabc.jpg",
);
assert.equal(displayImage("/brand/logo.jpg", 640), "/brand/logo.jpg");
assert.equal(
  displayImage("data:image/webp;base64,xx", 640),
  "data:image/webp;base64,xx",
);

console.log(
  "Image hosts snap to real CDN sizes and upgrade http supplier photos.",
);
