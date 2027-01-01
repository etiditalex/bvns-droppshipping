import { customer as verifiedCustomer } from "@/lib/customer";
import { NextResponse } from "next/server";
import crypto from "crypto";
import { adminClient } from "@/lib/supabase/admin";
import { parseCheckoutLines, priceCart } from "@/lib/orders";
import { initializeIntaSend, intasendConfigured } from "@/lib/intasend";
import { checkCheckoutRateLimit, getClientIp } from "@/lib/rate-limit";
import { paypalRate, startPaypal } from "@/lib/paypal";
import { minimumCharge, display, usdCents } from "@/lib/money";
import { SHOP_SHIPPING_KES } from "@/lib/dropship/shipping";

export const dynamic = "force-dynamic";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function text(raw: unknown, max: number): string {
  return typeof raw === "string"
    ? raw
        .replace(/[\u0000-\u001F]/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, max)
    : "";
}

function kenyanPhone(raw: string): string | null {
  const digits = raw.replace(/[\s-]/g, "");
  const phone = digits.startsWith("+254")
    ? `254${digits.slice(4)}`
    : digits.startsWith("254")
      ? digits
      : digits.startsWith("0")
        ? `254${digits.slice(1)}`
        : digits.length === 9
          ? `254${digits}`
          : digits;
  return /^254[17]\d{8}$/.test(phone) ? phone : null;
}

export async function POST(req: Request) {
  const limit = checkCheckoutRateLimit(getClientIp(req));
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many checkout attempts. Try again in a few minutes." },
      {
        status: 429,
        headers: limit.retryAfter
          ? { "Retry-After": String(limit.retryAfter) }
          : undefined,
      },
    );
  }

  const account = await verifiedCustomer();
  if (!account || req.headers.get("sec-fetch-site") === "cross-site")
    return NextResponse.json(
      { error: "Verify your email before checkout." },
      { status: 401 },
    );
  let body: Record<string, unknown>;
  try {
    body = (await req.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  const customer = (body.customer ?? {}) as Record<string, unknown>;
  const firstName = text(customer.firstName, 60);
  const lastName = text(customer.lastName, 60);
  const email = account.email;
  if (customer.email !== email)
    return NextResponse.json(
      { error: "Please confirm your account again." },
      { status: 401 },
    );
  const phone = kenyanPhone(text(customer.phone, 20));
  const town = text(customer.town, 80);
  const address = text(customer.address, 300);
  const notes = text(customer.notes, 500);

  if (!firstName || !lastName)
    return NextResponse.json(
      { error: "Enter your first and last name." },
      { status: 400 },
    );
  if (!EMAIL_PATTERN.test(email))
    return NextResponse.json(
      { error: "Enter a valid email address." },
      { status: 400 },
    );
  if (!phone)
    return NextResponse.json(
      { error: "Enter a valid Kenyan phone number, e.g. 0712345678." },
      { status: 400 },
    );
  if (!town || address.length < 5)
    return NextResponse.json(
      { error: "Enter your town and delivery address." },
      { status: 400 },
    );

  const currency = body.currency;
  const paypal = body.provider === "paypal";
  const rate = paypalRate();
  if (
    paypal
      ? currency !== "USD" || !rate || rate !== body.rate
      : currency !== "KES" ||
        (body.provider !== undefined && body.provider !== "intasend")
  )
    return NextResponse.json(
      { error: "Payment options or exchange rate changed. Refresh your cart." },
      { status: 409 },
    );
  const lines = parseCheckoutLines(body.cart);
  if (!lines)
    return NextResponse.json(
      { error: "Your cart could not be read. Refresh and try again." },
      { status: 400 },
    );

  const admin = adminClient();
  if (!admin || (!paypal && !intasendConfigured())) {
    console.error("checkout: payments unavailable", {
      admin: Boolean(admin),
      paypal,
      intasend: paypal ? undefined : intasendConfigured(),
    });
    return NextResponse.json(
      { error: "Checkout is not available right now." },
      { status: 503 },
    );
  }

  let priced;
  try {
    priced = await priceCart(admin, lines);
  } catch (error) {
    console.error("checkout: price check failed", error instanceof Error ? error.message : "unknown");
    return NextResponse.json(
      { error: "Checkout is not available right now." },
      { status: 503 },
    );
  }
  if (!priced.ok)
    return NextResponse.json({ error: priced.error }, { status: 409 });

  const submitted = body.cart as { expectedPrice?: number }[];
  if (
    priced.items.some(
      (item, i) => submitted[i]?.expectedPrice !== item.unit_price_kes,
    )
  ) {
    return NextResponse.json(
      {
        error: "Prices have changed. Review the updated cart before paying.",
        prices: Object.fromEntries(
          priced.items.map((item) => [item.product_id, item.unit_price_kes]),
        ),
      },
      { status: 409 },
    );
  }

  const total = priced.subtotal + SHOP_SHIPPING_KES;
  const amount = paypal ? usdCents(total * 100, rate!) : total * 100;
  if (
    !Number.isSafeInteger(amount) ||
    amount <= 0 ||
    amount !== body.expectedAmount
  )
    return NextResponse.json(
      {
        error:
          "Your payment total has changed. Refresh and review your cart before paying.",
      },
      { status: 409 },
    );
  if (!paypal && amount < minimumCharge.KES)
    return NextResponse.json(
      {
        error:
          "IntaSend requires at least " +
          display(minimumCharge.KES, "KES") +
          ". Add items to continue.",
      },
      { status: 400 },
    );
  const reference = `bvns-${paypal ? "pp-" : ""}${crypto.randomUUID().replace(/-/g, "")}`;

  const { error: insertError } = await admin.from("orders").insert({
    reference,
    status: "pending",
    customer_id: account.id,
    customer_name: `${firstName} ${lastName}`,
    email,
    phone,
    delivery_town: town,
    delivery_address: address,
    customer_notes: notes || null,
    items: priced.items,
    subtotal_kes: priced.subtotal,
    shipping_kes: SHOP_SHIPPING_KES,
    total_kes: total,
    currency,
    ...(paypal
      ? {
          paypal_environment: process.env.PAYPAL_ENV?.trim(),
          charge_subunit: amount,
          paypal_usd_to_kes: rate,
        }
      : {}),
  });
  if (insertError) {
    console.error("checkout: order insert failed", insertError.message);
    return NextResponse.json(
      { error: "Checkout is not available right now." },
      { status: 500 },
    );
  }

  const origin = (
    process.env.NEXT_PUBLIC_SITE_URL || new URL(req.url).origin
  ).replace(/\/$/, "");
  const payment = await (
    paypal
      ? startPaypal(admin, reference, amount, {
          name: firstName + " " + lastName,
          address,
          town,
        })
      : initializeIntaSend(admin, { email, amountSubunit: amount, reference, callbackUrl: origin + "/order/confirmation?ref=" + reference })
  ).catch((err) => {
    console.error(
      "Payment initialization failed",
      paypal ? "paypal" : "intasend",
      err instanceof Error ? err.message : "",
    );
    return null;
  });

  if (!payment) {
    await admin
      .from("orders")
      .update({ status: "failed" })
      .eq("reference", reference)
      .eq("status", "pending");
    return NextResponse.json(
      { error: "Payment could not be started. Please try again." },
      { status: 502 },
    );
  }

  const response = NextResponse.json({
    reference,
    authorization_url: payment.authorizationUrl,
  });
  if ("signature" in payment && typeof payment.signature === "string") {
    response.cookies.set("is_" + reference, payment.signature, { httpOnly: true, secure: true, sameSite: "lax", path: "/api/checkout/status", maxAge: 3600 });
  }
  return response;
}
