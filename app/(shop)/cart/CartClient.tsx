"use client";

import { AccountDialog } from "@/components/AccountTrigger";
import { useCustomer } from "@/components/CustomerAccount";
import { useEffect, useState } from "react";
import {
  ShoppingCart,
  Trash2,
  Plus,
  Minus,
  ArrowLeft,
  AlertCircle,
  CheckCircle2,
  Loader2,
} from "lucide-react";
import Link from "next/link";
import Image from "next/image";
import { useSearchParams } from "next/navigation";
import { formatKes as format } from "@/lib/dropship/catalog";
import { display, quote, minimumCharge, usdCents } from "@/lib/money";
import { useCart } from "@/contexts/CartContext";
import { canOptimizeRemoteImage } from "@/lib/image-hosts";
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
  const [config, setConfig] = useState<{
    rate: number | null;
    sandbox: boolean;
  }>({ rate: null, sandbox: false });
  const [paypal, setPaypal] = useState(false);
  useEffect(() => {
    fetch("/api/paypal", { cache: "no-store" })
      .then((r) => r.json())
      .then(setConfig)
      .catch(() => {});
  }, []);
  const rawRef = searchParams?.get("ref") ?? null;
  const ref = rawRef && REFERENCE_PATTERN.test(rawRef) ? rawRef : null;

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
          provider: paypal ? "paypal" : "paystack",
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
        throw res.status === 400 || res.status === 409 || res.status === 429
          ? new PaymentClientError(json.error || GENERIC_PAYMENT_FAILURE)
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

  return (
    <div className="purchase-body">
      <div className="purchase-wrap">
        <div className="mb-4">
          <Link
            href="/"
            className="mb-4 inline-flex items-center gap-2 font-semibold text-forest hover:text-forest-dark"
          >
            <ArrowLeft className="h-5 w-5" />
            <span>Continue shopping</span>
          </Link>
          <h1 className="text-2xl font-semibold text-[#191919]">
            Shopping cart
          </h1>
          <p className="mt-2 text-gray-600">
            {getTotalItems()} {getTotalItems() === 1 ? "item" : "items"} in your
            cart
          </p>
        </div>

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
          <div className="rounded-xl bg-white p-12 text-center shadow-sm">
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
          <div className="cart-layout">
            <div className="min-w-0 space-y-3">
              {cart.map((item) => (
                <div
                  key={item.key}
                  className="grid grid-cols-[5rem_minmax(0,1fr)] gap-3 purchase-panel sm:grid-cols-[8rem_minmax(0,1fr)] sm:gap-5"
                >
                  <div className="relative aspect-square w-full">
                    {item.image ? (
                      <Image
                        src={item.image}
                        alt={item.name}
                        fill
                        sizes="128px"
                        referrerPolicy="no-referrer"
                        unoptimized={!canOptimizeRemoteImage(item.image)}
                        className="rounded-lg object-scale-down object-center p-1"
                      />
                    ) : null}
                  </div>
                  <div className="flex flex-1 flex-col justify-between">
                    <div>
                      <h3 className="mb-1 text-base font-medium text-gray-900 sm:text-lg">
                        {item.name}
                      </h3>
                      <p className="mb-1 text-sm text-gray-600">
                        {item.category}
                      </p>
                      {item.size || item.color ? (
                        <p className="mb-1 text-xs text-gray-500">
                          {item.size ? `Size: ${item.size}` : ""}
                          {item.size && item.color ? " • " : ""}
                          {item.color ? `Color: ${item.color}` : ""}
                        </p>
                      ) : null}
                      <p className="text-xl font-bold text-ink">
                        {format(item.price)}
                      </p>
                    </div>
                    <div className="mt-3 flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <button
                          type="button"
                          onClick={() =>
                            updateQuantity(item.key, item.quantity - 1)
                          }
                          className="flex h-8 w-8 items-center justify-center rounded bg-red-50 hover:bg-red-100"
                          aria-label="Decrease quantity"
                        >
                          <Minus className="h-4 w-4 text-gray-700" />
                        </button>
                        <span className="w-8 text-center text-lg font-semibold text-gray-900">
                          {item.quantity}
                        </span>
                        <button
                          type="button"
                          disabled={item.quantity >= MAX_LINE_QUANTITY}
                          onClick={() =>
                            updateQuantity(item.key, item.quantity + 1)
                          }
                          className="flex h-8 w-8 items-center justify-center rounded bg-red-50 hover:bg-red-100 disabled:opacity-40"
                          aria-label="Increase quantity"
                        >
                          <Plus className="h-4 w-4 text-gray-700" />
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeFromCart(item.key)}
                        className="rounded-lg p-2 text-red-600 hover:bg-red-50"
                        aria-label="Remove item"
                      >
                        <Trash2 className="h-5 w-5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
              <button
                type="button"
                onClick={clearCart}
                className="font-semibold text-red-600 hover:text-red-700"
              >
                Clear cart
              </button>
              <section className="purchase-panel">
                <h2>Delivery to Kenya</h2>
                <p>
                  Allow <strong>{DELIVERY_WINDOW}</strong> for delivery
                  depending on the type of order.
                </p>
                <div className="mt-3 flex flex-wrap gap-5">
                  <Link href="/shipping">Shipping information</Link>
                  <Link href="/terms">Returns and refunds</Link>
                  <Link href="/contact">Contact support</Link>
                </div>
              </section>
            </div>

            <div className="purchase-panel cart-checkout">
              <h2>Checkout</h2>
              <div className="mb-5 flex flex-wrap justify-between gap-2 border-b pb-4">
                <span>Order total ({getTotalItems()})</span>
                <strong className="text-lg">{totalLabel}</strong>
              </div>
              {accountError ||
                (accountEmail === null ? (
                  "Checking your account..."
                ) : !email ? (
                  <>
                    <button
                      type="button"
                      className="purchase-cta"
                      aria-haspopup="dialog"
                      onClick={() => setSignInOpen(true)}
                    >
                      Register/Sign in to checkout
                    </button>
                    {signInOpen && (
                      <AccountDialog
                        onClose={() => setSignInOpen(false)}
                        onVerified={(verified) => {
                          setEmail(verified);
                          setSignInOpen(false);
                        }}
                      />
                    )}
                  </>
                ) : (
                  <>
                    <form onSubmit={onCheckout} className="space-y-4">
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

                      <fieldset className="grid gap-2" disabled={submitting}>
                        <legend className="mb-2 font-semibold">
                          Payment method
                        </legend>
                        <label className="flex items-center gap-3 rounded-xl border p-3 cursor-pointer">
                          <input
                            type="radio"
                            name="provider"
                            checked={!paypal}
                            onChange={() => setPaypal(false)}
                          />
                          <span>
                            <strong>Paystack · KES</strong>
                            <small className="block">
                              Card or mobile money · {totalLabel}
                            </small>
                          </span>
                        </label>
                        {config.rate && (
                          <label className="flex items-center gap-3 rounded-xl border p-3 cursor-pointer">
                            <input
                              type="radio"
                              name="provider"
                              checked={paypal}
                              onChange={() => setPaypal(true)}
                            />
                            <span>
                              <strong className="text-[#003087]">
                                PayPal · USD{" "}
                                {config.sandbox ? "(Sandbox test)" : ""}
                              </strong>
                              <small className="block">
                                {display(usd, "USD")} · 1 USD = KSh{" "}
                                {config.rate}
                              </small>
                            </span>
                          </label>
                        )}
                      </fieldset>

                      {error ? (
                        <div className="flex items-start gap-2 rounded-lg border border-red-200 bg-red-50 p-3 text-red-700">
                          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                          <span className="text-sm">{error}</span>
                        </div>
                      ) : null}

                      <div className="flex items-start gap-2">
                        <input
                          id="cart-terms"
                          type="checkbox"
                          checked={agreedToTerms}
                          onChange={(e) => setAgreedToTerms(e.target.checked)}
                          className="mt-1 h-4 w-4 rounded border-gray-300"
                        />
                        <label
                          htmlFor="cart-terms"
                          className="text-xs text-gray-700"
                        >
                          I agree to the{" "}
                          <a
                            href="/terms"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-forest underline"
                          >
                            Terms and Conditions
                          </a>
                          .
                        </label>
                      </div>

                      <p className="text-xs text-gray-600">
                        See how we use your order details in our{" "}
                        <Link
                          href="/privacy"
                          target="_blank"
                          rel="noopener noreferrer"
                          className="text-forest underline"
                        >
                          Privacy Policy
                        </Link>
                        .
                      </p>
                      <div className="space-y-3 border-t border-gray-200 pt-4">
                        <div className="flex justify-between text-gray-600">
                          <span>Subtotal ({getTotalItems()} items)</span>
                          <span className="font-semibold">
                            {display(shown.subtotal, currency)}
                          </span>
                        </div>
                        {SHOP_SHIPPING_KES > 0 ? (
                          <div className="flex justify-between text-gray-600">
                            <span>Delivery</span>
                            <span className="font-semibold">
                              {display(shown.shipping, currency)}
                            </span>
                          </div>
                        ) : null}
                        <div className="flex justify-between text-xl font-bold text-gray-900">
                          <span>Total</span>
                          <span>{totalLabel}</span>
                        </div>
                        <p className="text-xs text-gray-500">
                          Prices are confirmed again when you check out.
                        </p>
                      </div>

                      {belowMinimum && (
                        <p role="alert" className="text-sm text-red-700">
                          Minimum payment{" "}
                          {paypal
                            ? "US$0.01"
                            : display(minimumCharge.KES, currency)}
                          . Add items to continue.
                        </p>
                      )}
                      <button
                        type="submit"
                        disabled={
                          submitting || belowMinimum || cart.length === 0
                        }
                        className="btn-primary flex w-full items-center justify-center gap-2 py-3 disabled:opacity-60"
                      >
                        {submitting ? (
                          <>
                            <Loader2 className="h-5 w-5 animate-spin" />
                            Starting payment…
                          </>
                        ) : paypal ? (
                          "Pay " + display(usd, "USD") + " with PayPal"
                        ) : (
                          "Pay " + totalLabel + " with Paystack"
                        )}
                      </button>
                    </form>

                    {whatsappHref ? (
                      <a
                        href={whatsappHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-4 block w-full py-2 text-center text-sm text-gray-600 hover:text-forest"
                      >
                        Or order via WhatsApp
                      </a>
                    ) : null}
                  </>
                ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
