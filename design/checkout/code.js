(async () => {
  const page = figma.currentPage,
    y0 = Math.max(0, ...page.children.map((n) => n.y + n.height)) + 150;
  for (const style of ["Regular", "Semi Bold"])
    await figma.loadFontAsync({ family: "Inter", style });
  const fill = (h) => [{ type: "SOLID", color: figma.util.rgb(h) }],
    ids = [];

  for (const [i, name] of [
    "Product details",
    "Checkout",
    "Added to cart",
  ].entries()) {
    const f = figma.createFrame();
    f.name = "BVNS \u2022 " + name;
    f.x = i * 1380;
    f.y = y0;
    f.resize(1280, i === 0 ? 1360 : 880);
    f.fills = fill("#f2f3f5");
    ids.push(f.id);
    function box(x, y, w, h, c = "#ffffff") {
      const n = figma.createRectangle();
      f.appendChild(n);
      n.resize(w, h);
      n.x = x;
      n.y = y;
      n.cornerRadius = 6;
      n.fills = fill(c);
      return n;
    }
    function label(s, x, y, w, size = 15, b = false, c = "#242424") {
      const n = figma.createText();
      f.appendChild(n);
      n.fontName = { family: "Inter", style: b ? "Semi Bold" : "Regular" };
      n.fontSize = size;
      n.lineHeight = { value: size * 1.5, unit: "PIXELS" };
      n.resize(w, 24);
      n.textAutoResize = "HEIGHT";
      n.characters = s;
      n.x = x;
      n.y = y;
      n.fills = fill(c);
    }
    function pic(x, y, z) {
      const a = figma.createNodeFromSvg(
        '<svg xmlns="http://www.w3.org/2000/svg" width="200" height="200"><rect x="62" width="76" height="200" rx="22" fill="#393e44"/><rect x="39" y="39" width="122" height="122" rx="31" fill="#151719" stroke="#777" stroke-width="4"/><circle cx="100" cy="100" r="42" fill="none" stroke="#da2334" stroke-width="7"/><circle cx="100" cy="100" r="31" fill="none" stroke="#02bc79" stroke-width="6"/><path d="M100 77V100L116 110" stroke="white" stroke-width="4" fill="none"/></svg>',
      );
      f.appendChild(a);
      a.x = x;
      a.y = y;
      a.rescale(z / a.width);
    }
    function panel(x, y, w, h, title, body) {
      box(x, y, w, h);
      label(title, x + 20, y + 16, w - 40, 17, true);
      box(x, y + 52, w, 1, "#eeeeee");
      label(body, x + 20, y + 72, w - 40);
    }
    function btn(x, y, w, str) {
      box(x, y, w, 48, "#d52031");
      label(str, x + 20, y + 12, w - 30, 16, true, "#ffffff");
    }
    label("Shop    /    " + name, 40, 18, 600, 13);
    if (i === 1) {
      panel(40, 60, 756, 232, "Shopping cart (1)", "");
      pic(60, 126, 130);
      label("Smart watch\nBlack   /   Quantity 1", 220, 137, 310, 18);
      label("KSh 1,290", 645, 137, 139, 20, true);
      panel(
        40,
        308,
        756,
        190,
        "Delivery to Kenya",
        "Estimated delivery in 14–30 days depending on the type of order.\n\nShipping information     /     Returns and support",
      );
      panel(
        812,
        60,
        428,
        684,
        "Checkout",
        "Order summary                                            KSh 1,290\n\nDelivery address",
      );
      [
        "First and last name",
        "Email address",
        "Phone number",
        "Town",
        "Delivery address",
      ].forEach((s, j) => {
        box(832, 230 + j * 68, 388, 50, "#f4f5f6");
        label(s, 846, 243 + j * 68, 330);
      });
      label("I agree to the Terms and Conditions", 832, 588, 370);
      btn(832, 650, 388, "Pay with Paystack");
      continue;
    }
    box(40, 60, 876, 462);
    pic(68, 95, 284);
    label("Smart watch with adjustable strap", 384, 88, 510, 23);
    label("Watches", 384, 135, 240, 15, false, "#097a4c");
    box(384, 180, 504, 32, "#d52031");
    label("Special offer", 396, 185, 250, 14, true, "#ffffff");
    label("KSh 1,290", 384, 228, 340, 28, true);
    label(
      "In stock\n\nColour     Black\n\nQuantity    -      1      +",
      384,
      283,
      380,
    );
    btn(384, 418, 504, "Add to cart");
    panel(
      932,
      60,
      308,
      355,
      "Delivery & returns",
      "Kenya\n\nEstimated delivery in 14–30 days depending on the type of order.\n\nShipping information\n\nReturns and refunds",
    );
    panel(
      932,
      431,
      308,
      195,
      "Seller information",
      "BVNS Dropshipping\n\nContact support",
    );
    panel(
      40,
      538,
      876,
      230,
      "Product details",
      "Smart watch with adjustable strap",
    );
    panel(
      40,
      784,
      876,
      190,
      "Specifications",
      "Category     Watches                                   Colour     Black\n\nProduct ID    1",
    );
    panel(40, 990, 876, 250, "Related products", "");
    for (let j = 0; j < 4; j++) pic(65 + j * 210, 1060, 140);
    if (i === 2) {
      box(0, 0, 1280, 880, "#000000").opacity = 0.5;
      box(400, 280, 480, 320);
      label(
        "Added to cart                              \u00d7",
        426,
        306,
        433,
        22,
        true,
      );
      pic(426, 365, 96);
      label("Smart watch\nBlack  /  Qty 1\nKSh 1,290", 550, 364, 288, 17);
      btn(426, 500, 428, "View cart & checkout");
      label("Continue shopping", 566, 562, 200, 14);
    }
  }
  figma.viewport.scrollAndZoomIntoView(
    page.children.filter((n) => ids.includes(n.id)),
  );
  figma.closePlugin("Created three editable BVNS frames");
})().catch((error) => figma.closePlugin(String(error)));

