"use client";

import CheckoutProblem from "./error";
import { AccountDialog } from "@/components/AccountTrigger";
import { useCustomer } from "@/components/CustomerAccount";
import { useEffect, useState } from "react";
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  AlertCircle,
  CreditCard,
  ShieldCheck,
  LockKeyhole,
  ChevronDown,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { formatKes as format } from "@/lib/dropship/catalog";
import { display, quote, minimumCharge, usdCents } from "@/lib/money";
import { useCart } from "@/contexts/CartContext";
import ShopImage from "@/components/ShopImage";
import { DELIVERY_WINDOW, SHOP_SHIPPING_KES } from "@/lib/dropship/shipping";
import { MAX_LINE_QUANTITY } from "@/lib/dropship/limits";
import {
  GENERIC_PAYMENT_FAILURE,
  PaymentClientError,
  messageForPaymentFailure,
} from "@/lib/payment-user-message";
import { WHATSAPP_NUMBER } from "@/lib/site";

type OrderStatus = "pending" | "paid" | "failed" | "review";

const REFERENCE_PATTERN = /^bvns-(?:pp-)?[a-f0-9]{32}$/;

export default function CartClient() {
  const searchParams = useSearchParams();
  const token = searchParams?.get("token");
  const [paypalAttempt, retryPaypal] = useState(0);
  const [paypalLoadFailed, setPaypalLoadFailed] = useState(false);
  const [config, setConfig] = useState<{
    rate: number | null;
    sandbox: boolean;
  }>({ rate: null, sandbox: false });
  const [method, setMethod] = useState<
    "intasend" | "paypal" | null
  >(null);
  const paypal = method === "paypal";
  const [editing, setEditing] = useState(false);
  const [hasAddress, setHasAddress] = useState(false);
  const [expanded, setExpanded] = useState(false);
  function editAddress() {
    if (!email) {
      setSignInOpen(true);
      return;
    }
    setEditing(true);
    requestAnimationFrame(() =>
      document.getElementById("cart-first-name")?.focus(),
    );
  }
  useEffect(() => {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 10000);
    let active = true;
    fetch("/api/paypal", { cache: "no-store", signal: controller.signal })
      .then(async (r) => {
        if (!r.ok) throw new Error();
        const data = await r.json();
        if (typeof data?.sandbox !== "boolean" ||
            (data.rate !== null && !(Number.isFinite(data.rate) && data.rate > 0)))
          throw new Error();
        if (active) setConfig(data);
      })
      .catch(() => { if (active) setPaypalLoadFailed(true); })
      .finally(() => window.clearTimeout(timeout));
    return () => {
      active = false;
      window.clearTimeout(timeout);
      controller.abort();
    };
  }, [paypalAttempt]);
  const rawRef = searchParams?.get("ref") ?? null;
  const ref = rawRef && REFERENCE_PATTERN.test(rawRef) ? rawRef : null;

  useEffect(() => {
    if (!ref) return;
    const params = new URLSearchParams({ ref });
    if (token) params.set("token", token);
    window.location.replace("/order/confirmation?" + params.toString());
  }, [ref, token]);

  const {
    cart,
    removeFromCart,
    updateQuantity,
    refreshPrices,
    clearCart,

    getTotalItems,
  } = useCart();

  const [firstName, setFirstName] = useState("");
  const [lastName, setLastName] = useState("");
  const { email: accountEmail, setEmail, error: accountError } = useCustomer();
  const [signInOpen, setSignInOpen] = useState(false);
  const email = accountEmail ?? "";
  const [phone, setPhone] = useState("");
  const [town, setTown] = useState("");
  const [address, setAddress] = useState("");
  const [notes, setNotes] = useState("");
  const [agreedToTerms, setAgreedToTerms] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [orderStatus, setOrderStatus] = useState<OrderStatus | null>(null);
  const cartIds = Array.from(new Set(cart.map((item) => item.id))).sort((a, b) => a - b).join(",");

  useEffect(() => {
    if (!cartIds) return;
    let active = true;
    fetch("/api/catalog?ids=" + cartIds, { cache: "no-store" })
      .then(async (response) => {
        if (!response.ok) return null;
        return (await response.json()) as { products?: { id?: number; price?: number }[] };
      })
      .then((data) => {
        if (!active || !Array.isArray(data?.products)) return;
        const prices: Record<string, number> = {};
        for (const product of data.products) {
          const id = Number(product.id);
          const price = Number(product.price);
          if (Number.isSafeInteger(id) && id > 0 && Number.isFinite(price) && price > 0)
            prices[id] = price;
        }
        if (Object.keys(prices).length) refreshPrices(prices);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
    // refreshPrices is recreated by CartProvider on every render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartIds]);

  useEffect(() => {
    if (!ref) return;
    let cancelled = false;
    let attempts = 0;
    let timer: number | undefined;
    const poll = async () => {
      attempts += 1;
      try {
        const res = ref.startsWith("bvns-pp-")
          ? await fetch("/api/paypal", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ reference: ref, token }),
            })
          : await fetch(`/api/checkout/status?ref=${encodeURIComponent(ref)}`, {
              cache: "no-store",
            });
        const json = (await res.json()) as { status?: OrderStatus };
        if (cancelled) return;
        if (json.status) setOrderStatus(json.status);
        if (json.status === "paid" || json.status === "review") {
          clearCart();
          return;
        }
        if (json.status === "failed") return;
      } catch {
        /* keep polling */
      }
      if (!cancelled && attempts < 40) timer = window.setTimeout(poll, 3000);
    };
    void poll();
    return () => {
      cancelled = true;
      if (timer) window.clearTimeout(timer);
    };
    // clearCart is stable enough for this one-shot confirmation; re-running would restart polling.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, token]);

  const currency = "KES";
  const shown = quote(cart, SHOP_SHIPPING_KES);
  const totalLabel = display(shown.total, currency);
  const usd = config.rate ? usdCents(shown.total, config.rate) : 0;
  const belowMinimum = paypal ? usd < 1 : shown.total < minimumCharge.KES;

  const onCheckout = async (e: React.FormEvent) => {
    e.preventDefault();
    if (cart.length === 0) return;
    setError(null);

    if (!email || !hasAddress || editing) {
      editAddress();
      return;
    }
    if (!method) {
      setError("Choose a payment method.");
      document.getElementById("pay-mobile")?.focus();
      return;
    }
    if (!agreedToTerms) {
      setError("Please agree to the Terms and Conditions before continuing.");
      return;
    }
    setSubmitting(true);
    try {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
        throw new PaymentClientError("Please enter a valid email address.");
      }
      const res = await fetch("/api/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          provider: paypal ? "paypal" : "intasend",
          rate: paypal ? config.rate : undefined,
          currency: paypal ? "USD" : currency,
          expectedAmount: paypal ? usd : shown.total,
          customer: { firstName, lastName, email, phone, town, address, notes },
          cart: cart.map((item) => ({
            id: item.id,
            expectedPrice: item.price,
            size: item.size ?? null,
            color: item.color ?? null,
            quantity: item.quantity,
          })),
        }),
      });
      const json = (await res.json().catch(() => ({}))) as {
        prices?: Record<string, number>;
        authorization_url?: string;
        error?: string;
      };
      if (res.status === 409 && json.prices) refreshPrices(json.prices);
      if (res.status === 401) {
        setEmail("");
        setSignInOpen(true);
        setSubmitting(false);
        return;
      }
      if (!res.ok) {
        const safeError =
          typeof json.error === "string" && json.error.length > 0 && json.error.length < 180
            ? json.error
            : "";
        throw [400, 409, 429, 502, 503].includes(res.status)
          ? new PaymentClientError(safeError || GENERIC_PAYMENT_FAILURE)
          : new Error();
      }
      if (json.authorization_url?.startsWith("https://")) {
        window.location.assign(json.authorization_url);
        return;
      }
      throw new Error();
    } catch (err: unknown) {
      setError(messageForPaymentFailure(err));
      setSubmitting(false);
    }
  };

  const whatsappHref = WHATSAPP_NUMBER
    ? `https://wa.me/${WHATSAPP_NUMBER}?text=${encodeURIComponent(
        "Hello! I would like to place an order:\n\n" +
          cart
            .map(
              (item) =>
                `• ${item.name}${item.size ? ` (Size: ${item.size})` : ""}${item.color ? ` (Color: ${item.color})` : ""}\n  Quantity: ${item.quantity}\n  Price: ${format(item.price)} each\n`,
            )
            .join("\n") +
          `\nTotal: ${totalLabel}\n\nPlease confirm my order.`,
      )}`
    : null;

  if (accountError && !ref && cart.length) return <CheckoutProblem />;
  return (
    <div className="purchase-body">
      <div className="purchase-wrap">
        {searchParams?.get("paypal") === "cancelled" && (
          <p role="status" className="mb-4 rounded-xl bg-amber-50 p-4">
            PayPal checkout cancelled. Your cart is saved.
          </p>
        )}
        {ref && orderStatus ? (
          <div className="mb-6">
            {orderStatus === "paid" || orderStatus === "review" ? (
              <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-5">
                <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" />
                <div>
                  <p className="text-lg font-bold text-gray-900">
                    {orderStatus === "review"
                      ? "Payment under review"
                      : "Payment received. Thank you!"}
                  </p>
                  <p className="mt-1 text-gray-700">
                    {orderStatus === "review"
                      ? "Please contact BVNS with your order reference before making another payment."
                      : "We will contact you with delivery updates."}
                  </p>
                  <p className="mt-2 text-sm text-gray-600">
                    Order reference:{" "}
                    <span className="font-mono">
                      {ref.slice(-10).toUpperCase()}
                    </span>
                  </p>
                </div>
              </div>
            ) : orderStatus === "failed" ? (
              <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
                <div>
                  <p className="font-semibold text-gray-900">
                    Payment not completed
                  </p>
                  <p className="mt-1 text-sm text-gray-700">
                    Your cart is still saved. Try again or contact us if you
                    need help.
                  </p>
                </div>
              </div>
            ) : (
              <div className="flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-4">
                <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-forest" />
                <div>
                  <p className="font-semibold text-gray-900">
                    Confirming your payment
                  </p>
                  <p className="mt-1 text-sm text-gray-700">
                    This usually takes a few seconds. If you closed the payment
                    page without paying, your cart is still saved.
                  </p>
                </div>
              </div>
            )}
          </div>
        ) : null}

        {cart.length === 0 ? (
          <div className="py-8 text-center">
            <ShoppingCart className="mx-auto mb-4 h-20 w-20 text-gray-300" />
            <h2 className="mb-2 text-2xl font-bold text-gray-900">
              Your cart is empty
            </h2>
            <p className="mb-6 text-gray-600">
              Add some items to your cart to get started.
            </p>
            <Link href="/" className="btn-primary inline-block">
              Browse products
            </Link>
          </div>
        ) : (
          <div className="order-grid">
            <div className="order-column">
              <section className="order-box">
                <h2>Shipping address</h2>
                {editing && email ? (
                  <form
                    className="space-y-4 pt-4"
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (
                        !firstName.trim() ||
                        !lastName.trim() ||
                        !town.trim() ||
                        !phone.trim() ||
                        address.trim().length < 5
                      ) {
                        setError(
                          "Complete all shipping details and enter a full delivery address.",
                        );
                        return;
                      }
                      setHasAddress(true);
                      setEditing(false);
                      setError(null);
                    }}
                  >
                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                      <div>
                        <label
                          htmlFor="cart-first-name"
                          className="mb-2 block text-sm font-medium text-gray-700"
                        >
                          First name
                        </label>
                        <input
                          id="cart-first-name"
                          className="field"
                          value={firstName}
                          onChange={(e) => setFirstName(e.target.value)}
                          autoComplete="given-name"
                          required
                          maxLength={60}
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="cart-last-name"
                          className="mb-2 block text-sm font-medium text-gray-700"
                        >
                          Last name
                        </label>
                        <input
                          id="cart-last-name"
                          className="field"
                          value={lastName}
                          onChange={(e) => setLastName(e.target.value)}
                          autoComplete="family-name"
                          required
                          maxLength={60}
                        />
                      </div>
                    </div>
                    <div>
                      <label
                        htmlFor="cart-email"
                        className="mb-2 block text-sm font-medium text-gray-700"
                      >
                        Email
                      </label>
                      <input
                        id="cart-email"
                        type="email"
                        className="field"
                        value={email}
                        readOnly
                        autoComplete="email"
                        placeholder="you@example.com"
                        required
                        maxLength={120}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="cart-phone"
                        className="mb-2 block text-sm font-medium text-gray-700"
                      >
                        Phone number
                      </label>
                      <input
                        id="cart-phone"
                        type="tel"
                        className="field"
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        autoComplete="tel"
                        placeholder="07XXXXXXXX"
                        required
                        maxLength={20}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="cart-town"
                        className="mb-2 block text-sm font-medium text-gray-700"
                      >
                        Town / county
                      </label>
                      <input
                        id="cart-town"
                        className="field"
                        value={town}
                        onChange={(e) => setTown(e.target.value)}
                        autoComplete="address-level2"
                        placeholder="e.g. Nairobi"
                        required
                        maxLength={80}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="cart-address"
                        className="mb-2 block text-sm font-medium text-gray-700"
                      >
                        Delivery address
                      </label>
                      <textarea
                        id="cart-address"
                        className="field min-h-[80px]"
                        value={address}
                        onChange={(e) => setAddress(e.target.value)}
                        autoComplete="street-address"
                        placeholder="Street, building, apartment, landmark"
                        required
                        maxLength={300}
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="cart-notes"
                        className="mb-2 block text-sm font-medium text-gray-700"
                      >
                        Order notes (optional)
                      </label>
                      <textarea
                        id="cart-notes"
                        className="field min-h-[60px]"
                        value={notes}
                        onChange={(e) => setNotes(e.target.value)}
                        maxLength={500}
                      />
                    </div>
                    <button className="btn-primary" type="submit">
                      Use this address
                    </button>
                  </form>
                ) : (
                  <div className="shipping-line">
                    {hasAddress && (
                      <p>
                        <strong>
                          {firstName} {lastName}
                        </strong>{" "}
                        · {phone}
                        <br />
                        {address}, {town}, Kenya
                      </p>
                    )}
                    <button
                      type="button"
                      className="order-link"
                      disabled={accountEmail === null || submitting}
                      onClick={editAddress}
                    >
                      {hasAddress ? (
                        "Edit address"
                      ) : (
                        <>
                          <Plus size={19} strokeWidth={1.5} /> Add new address
                        </>
                      )}
                    </button>
                  </div>
                )}
              </section>
              <section className="order-box payment-choices">
                <h2>Payment Methods</h2>
                <fieldset disabled={submitting} aria-label="Payment methods">
                  <label>
                    <input
                      id="pay-mobile"
                      type="radio"
                      name="provider"
                      checked={method === "intasend"}
                      onChange={() => {
                        setMethod("intasend");
                        setError(null);
                      }}
                    />
                    <span className="payment-mark"><CreditCard size={20} /></span>
                    <strong>IntaSend</strong>
                    {process.env.NEXT_PUBLIC_INTASEND_GOOGLE_PAY === "true" ? (
                      <span style={{ display: "inline-flex", alignItems: "center", gap: 10, padding: 10, flexWrap: "wrap" }}>
                        <Image src="/google-pay-mark.svg" alt="" width={59} height={40} unoptimized style={{ width: 59, height: "auto" }} />
                        <small>Choose Google Pay at IntaSend checkout where available</small>
                      </span>
                    ) : (
                      <small>Choose your payment method at checkout</small>
                    )}
                  </label>
                  {paypalLoadFailed && (
                    <button type="button" onClick={() => {
                      setPaypalLoadFailed(false);
                      retryPaypal((n) => n + 1);
                    }}>
                      Could not load PayPal. Try again
                    </button>
                  )}
                  {config.rate && (
                    <label>
                      <input
                        type="radio"
                        name="provider"
                        checked={paypal}
                        onChange={() => {
                          setMethod("paypal");
                          setError(null);
                        }}
                      />
                      <span className="payment-mark pp">P</span>
                      <span>
                        <strong>PayPal</strong>
                        {config.sandbox ? " (Sandbox test)" : ""}
                        {paypal && (
                          <small>
                            {display(usd, "USD")} · 1 USD = KSh {config.rate}
                          </small>
                        )}
                      </span>
                    </label>
                  )}
                </fieldset>
                {!paypal && (
                  <span className="intasend-trust">
                    <a
                      href="https://intasend.com/security"
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      <Image
                        src="https://intasend-prod-static.s3.amazonaws.com/img/trust-badges/intasend-trust-badge-with-mpesa-hr-light.png"
                        alt="IntaSend Secure Payments (PCI-DSS Compliant)"
                        width={375}
                        height={78}
                        unoptimized
                      />
                    </a>
                    <strong>
                      <a
                        href="https://intasend.com/security"
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        Secured by IntaSend Payments
                      </a>
                    </strong>
                  </span>
                )}
              </section>
              <section className="order-box shipment">
                <div className="shipment-row">
                  <h2>
                    Your items
                  </h2>
                  <button
                    type="button"
                    className="order-link"
                    aria-expanded={expanded}
                    onClick={() => setExpanded(!expanded)}
                  >
                    {expanded ? "Hide" : "View"} ({getTotalItems()})
                  </button>
                </div>
                <p className="mb-4 text-sm leading-6 text-gray-600">International items ship from suppliers after payment and may arrive separately. Import charges may apply. <Link className="underline" href="/returns">Check return terms</Link> or <Link className="underline" href="/contact">ask us before paying</Link>.</p>
                <div className="shipment-products">
                  {cart.map((item) => (
                    <div className="parcel" key={item.key}>
                      <button
                        type="button"
                        aria-label={"View " + item.name}
                        title={item.name}
                        onClick={() => setExpanded(true)}
                        className="parcel-photo"
                      >
                        {item.image ? (
                          <ShopImage
                            src={item.image}
                            alt={item.name}
                            fill
                            sizes="120px"
                            edge={500}
                            className="object-contain"
                          />
                        ) : (
                          item.name
                        )}
                      </button>
                      <strong>{format(item.price)}</strong>
                      <div className="parcel-qty">
                        <button
                          aria-label="Decrease quantity"
                          disabled={submitting || item.quantity <= 1}
                          onClick={() =>
                            updateQuantity(item.key, item.quantity - 1)
                          }
                        >
                          <Minus size={14} />
                        </button>
                        {item.quantity}
                        <button
                          aria-label="Increase quantity"
                          disabled={
                            submitting || item.quantity >= MAX_LINE_QUANTITY
                          }
                          onClick={() =>
                            updateQuantity(item.key, item.quantity + 1)
                          }
                        >
                          <Plus size={14} />
                        </button>
                      </div>
                      {expanded && (
                        <>
                          <Link
                            className="block text-sm"
                            href={"/product/" + item.id}
                          >
                            {item.name}
                          </Link>
                          <small>
                            {[item.size, item.color]
                              .filter(Boolean)
                              .join(" · ")}
                          </small>
                        </>
                      )}
                      <button
                        type="button"
                        disabled={submitting}
                        aria-label={"Remove " + item.name}
                        className="flex items-center gap-1 text-xs text-gray-600"
                        onClick={() => removeFromCart(item.key)}
                      >
                        <Trash2 size={13} />
                        Remove
                      </button>
                    </div>
                  ))}
                </div>
                <div className="shipment-row">
                  <Link href="/shipping">
                    Kenya delivery · Estimated {DELIVERY_WINDOW}
                  </Link>
                  {cart.length > 1 && (
                    <button disabled={submitting} onClick={clearCart}>
                      Clear cart
                    </button>
                  )}
                </div>
              </section>
            </div>
            <aside className="order-column order-side">
              <form className="order-box summary" onSubmit={onCheckout}>
                <h2>Summary</h2>
                <div>
                  <span>Subtotal</span>
                  <strong>{display(shown.subtotal, currency)}</strong>
                </div>
                <div>
                  <span>Promo codes</span>
                  <details>
                    <summary>
                      Info <ChevronDown size={14} />
                    </summary>
                    <p>
                      Any product discounts are included in the listed prices.
                      No extra codes are available.
                    </p>
                  </details>
                </div>
                <div>
                  <span>Shipping fee</span>
                  <strong>
                    {shown.shipping
                      ? display(shown.shipping, currency)
                      : "Free"}
                  </strong>
                </div>
                <div className="grand-total">
                  <span>Total</span>
                  <strong>{totalLabel}</strong>
                </div>
                {paypal && (
                  <p>
                    PayPal charge <strong>{display(usd, "USD")}</strong>
                  </p>
                )}
                {belowMinimum && (
                  <p role="alert">
                    Minimum payment{" "}
                    {paypal ? "US$0.01" : display(minimumCharge.KES, currency)}
                  </p>
                )}
                {error && (
                  <p className="text-red-700" role="alert">
                    {error}
                  </p>
                )}
                <button
                  className="place-order"
                  type="submit"
                  disabled={accountEmail === null || submitting || belowMinimum}
                >
                  {submitting ? (
                    <>
                      <Loader2 size={18} className="animate-spin" /> Starting
                      payment…
                    </>
                  ) : (
                    "Place order"
                  )}
                </button>
                <label className="terms-confirm">
                  <input
                    type="checkbox"
                    id="cart-terms"
                    checked={agreedToTerms}
                    onChange={(e) => setAgreedToTerms(e.target.checked)}
                  />
                  <span>
                    I agree to the{" "}
                    <Link href="/terms" target="_blank" rel="noopener">Terms and Conditions</Link> and have read the{" "}
                    <Link href="/privacy" target="_blank" rel="noopener">Privacy Policy</Link>.
                  </span>
                </label>
                {whatsappHref && (
                  <a
                    className="order-link mt-3 text-sm"
                    href={whatsappHref}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Order via WhatsApp
                  </a>
                )}
              </form>
              <section className="order-box order-trust">
                <h2>
                  <ShieldCheck size={27} color="#d52031" />
                  BVNS
                </h2>
                <p>
                  Payments are processed securely by{" "}
                  {paypal ? "PayPal" : "IntaSend"}. BVNS never stores your card
                  number or PIN.
                </p>
                <Link href="/contact">
                  <LockKeyhole size={15} /> Customer support
                </Link>
              </section>
            </aside>
            {signInOpen && (
              <AccountDialog
                onClose={() => setSignInOpen(false)}
                onVerified={(verified) => {
                  setEmail(verified);
                  setSignInOpen(false);
                  setEditing(true);
                }}
              />
            )}
          </div>
        )}
      </div>
    </div>
  );
}
