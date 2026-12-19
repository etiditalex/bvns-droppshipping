/* Offline checkout tests. Never contacts Paystack or a live database. */
const fs = require("node:fs"),
  ts = require("typescript"),
  assert = require("node:assert/strict"),
  crypto = require("node:crypto");
const env = { PAYSTACK_SECRET_KEY: "test-only", DROPSHIP_USD_TO_KES: "130" };
let order, request, transaction;
const db = {
  from() {
    return this;
  },
  select() {
    return this;
  },
  eq() {
    return this;
  },
  async insert(data) {
    order = { id: 1, ...data };
    return {};
  },
  update(data) {
    Object.assign(order, data);
    return this;
  },
  single() {
    return { data: order };
  },
  maybeSingle() {
    return { data: order };
  },
};
let remote,
  captures = 0;
async function fakeFetch(url, init) {
  if (url.includes("paypal.com")) {
    if (url.endsWith("/oauth2/token"))
      return Response.json({ access_token: "mock" });
    if (url.endsWith("verify-webhook-signature"))
      return Response.json({ verification_status: "SUCCESS" });
    if (url.endsWith("/checkout/orders")) {
      const data = JSON.parse(init.body);
      assert.equal(data.purchase_units[0].amount.value, "24.08");
      assert.equal(data.purchase_units[0].amount.currency_code, "USD");
      assert.ok(
        data.payment_source.paypal.experience_context.return_url.endsWith(
          order.reference,
        ),
      );
      remote = { ...data, id: "AB123456789", status: "APPROVED" };
      return Response.json({
        id: remote.id,
        links: [
          {
            rel: "payer-action",
            href:
              "https://www." +
              (env.PAYPAL_ENV === "live" ? "" : "sandbox.") +
              "paypal.com/checkoutnow?token=AB123456789",
          },
        ],
      });
    }
    if (url.endsWith("/capture")) {
      assert.equal(
        init.headers["PayPal-Request-Id"],
        order.reference + "-capture",
      );
      captures++;
      remote.status = "COMPLETED";
      remote.purchase_units[0].payments = {
        captures: [
          {
            id: "CAPTURE1",
            status: "COMPLETED",
            amount: { currency_code: "USD", value: "24.08" },
          },
        ],
      };
    }
    return Response.json(remote);
  }
  if (url.endsWith("/initialize")) {
    request = JSON.parse(init.body);
    return Response.json({
      status: true,
      data: { authorization_url: "https://checkout.paystack.com/test" },
    });
  }
  return Response.json({ status: true, data: transaction });
}
const deps = {
  "server-only": {},
  "@/lib/customer": {
    customer: async () => ({ email: "test@example.com", id: 1 }),
  },
  "@/lib/supabase/admin": { adminClient: () => db },
  "@/lib/orders": {
    parseCheckoutLines: () => [{}],
    priceCart: async () => ({
      ok: true,
      items: [{ unit_price_kes: 1000, product_id: 1, quantity: 3 }],
      subtotal: 3000,
    }),
  },
  "@/lib/rate-limit": {
    getClientIp: () => "",
    checkCheckoutRateLimit: () => ({ allowed: true }),
  },
  "@/lib/dropship/shipping": { SHOP_SHIPPING_KES: 130 },
  "@/lib/site": { SITE_NAME: "BVNS" },
};
function load(file) {
  const m = {};
  new Function(
    "exports",
    "require",
    "process",
    "fetch",
    ts.transpile(fs.readFileSync(file, "utf8"), {
      target: ts.ScriptTarget.ES2022,
      module: ts.ModuleKind.CommonJS,
      esModuleInterop: true,
    }),
  )(m, (id) => deps[id] ?? require(id), { env }, fakeFetch);
  return m;
}
const money = (deps["@/lib/money"] = load("lib/money.ts")),
  pay = (deps["@/lib/paystack"] = load("lib/paystack.ts"));
deps["@/lib/paypal"] = load("lib/paypal.ts");
const { POST } = load("app/api/checkout/route.ts");
const buy = (currency, expectedAmount, provider, rate) =>
  POST(
    new Request("https://bvns.co.ke/api/checkout", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        currency,
        expectedAmount,
        provider,
        rate,
        cart: [{ expectedPrice: 1000 }],
        customer: {
          email: "test@example.com",
          phone: "0712345678",
          firstName: "Test",
          lastName: "Buyer",
          address: "Sample address",
          town: "Mombasa",
        },
      }),
    }),
  );
(async () => {
  assert.equal((await buy("USD", 2407)).status, 409);
  assert.equal((await buy("KES", 313000)).status, 200);
  assert.equal(request.amount, 313000);
  assert.equal(request.currency, "KES");
  assert.ok(request.channels.includes("mobile_money"));
  transaction = {
    id: 2,
    amount: 313000,
    currency: "KES",
    reference: order.reference,
    status: "success",
  };
  assert.equal(await pay.settleOrder(db, order.reference), "paid");
  env.PAYSTACK_USD_ENABLED = "true";
  assert.equal((await buy("USD", 1)).status, 409);
  assert.equal((await buy("USD", 2407)).status, 409);
  assert.equal((await buy("KES", 1)).status, 409);
  assert.equal(request.currency, "KES");
  // Previously issued checkout references still settle in the original currency.
  order = {
    ...order,
    status: "pending",
    currency: "USD",
    charge_subunit: 2407,
    reference: "historical",
  };
  transaction = { ...transaction, amount: 2407, currency: "USD" };
  assert.equal(await pay.settleOrder(db, order.reference), "pending");
  transaction.reference = order.reference;
  assert.equal(await pay.settleOrder(db, order.reference), "paid");
  assert.equal(order.paid_amount_kes, null);
  assert.equal(await pay.settleOrder(db, order.reference), "paid");
  order.status = "pending";
  transaction.amount = 2406;
  assert.equal(await pay.settleOrder(db, order.reference), "review");
  order.status = "pending";
  transaction.amount = 2407;
  transaction.currency = "KES";
  assert.equal(await pay.settleOrder(db, order.reference), "review");
  const sig = crypto
    .createHmac("sha512", env.PAYSTACK_SECRET_KEY)
    .update("event")
    .digest("hex");
  assert.ok(pay.validWebhookSignature("event", sig));
  assert.ok(!pay.validWebhookSignature("changed", sig));
  assert.equal(money.display(2407, "USD"), "US$24.07");
  const pp = deps["@/lib/paypal"];
  Object.assign(env, {
    PAYPAL_ENV: "sandbox",
    PAYPAL_CLIENT_ID: "test",
    PAYPAL_CLIENT_SECRET: "mock",
    PAYPAL_WEBHOOK_ID: "testhook",
    PAYPAL_USD_TO_KES: "130",
  });
  assert.equal((await buy("USD", 2408, "paypal", 129)).status, 409);
  assert.equal((await buy("USD", 1, "paypal", 130)).status, 409);
  assert.equal((await buy("USD", 2408, "paypal", 130)).status, 200);
  assert.equal(order.charge_subunit, 2408);
  assert.equal(order.total_kes, 3130);
  assert.equal(await pp.settlePaypal(db, remote.id, order.reference, 2), null);
  assert.equal(
    await pp.settlePaypal(db, remote.id, order.reference, 1),
    "review",
  );
  assert.equal(captures, 1);
  env.PAYPAL_ENV = "live";
  assert.equal((await buy("USD", 2408, "paypal", 130)).status, 200);
  remote.purchase_units[0].amount.value = "0.01";
  await assert.rejects(pp.settlePaypal(db, remote.id), /mismatch/);
  remote.purchase_units[0].amount.value = "24.08";
  assert.equal(await pp.settlePaypal(db, remote.id), "paid");
  assert.equal(await pp.settlePaypal(db, remote.id), "paid");
  assert.equal(captures, 2);
  order.status = "pending";
  remote.purchase_units[0].payments.captures[0].amount.currency_code = "KES";
  assert.equal(await pp.settlePaypal(db, remote.id), "review");
  assert.equal(await pp.verifyPaypalEvent(new Headers(), {}), false);
  const headers = new Headers();
  for (const k of [
    "auth-algo",
    "cert-url",
    "transmission-id",
    "transmission-sig",
    "transmission-time",
  ])
    headers.set("paypal-" + k, "test");
  assert.equal(await pp.verifyPaypalEvent(headers, {}), true);
  console.log(
    "Mock PayPal sandbox, capture, rate, amount, ownership, replay and webhook checks passed",
  );
  console.log(
    "KES, USD rejection, historical settlement, tampering, signed event, duplicate and mismatch tests passed",
  );
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
