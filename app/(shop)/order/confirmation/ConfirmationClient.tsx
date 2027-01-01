"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { AlertCircle, CheckCircle2, Loader2 } from "lucide-react";
import GoogleReviewOptIn from "@/components/GoogleReviewOptIn";
import { useCart } from "@/contexts/CartContext";

type OrderStatus = "pending" | "paid" | "failed" | "review";

const REFERENCE_PATTERN = /^bvns-(?:pp-)?[a-f0-9]{32}$/;

type Confirmation = {
  status?: OrderStatus;
  order_id?: string;
  email?: string;
  estimated_delivery_date?: string;
};

export default function ConfirmationClient() {
  const searchParams = useSearchParams();
  const token = searchParams?.get("token");
  const rawRef = searchParams?.get("ref") ?? null;
  const ref = rawRef && REFERENCE_PATTERN.test(rawRef) ? rawRef : null;
  const { clearCart } = useCart();
  const [order, setOrder] = useState<Confirmation | null>(null);
  const [missing, setMissing] = useState(!ref);

  useEffect(() => {
    if (!ref) return;
    let cancelled = false;
    let attempts = 0;
    let timer: number | undefined;

    const poll = async () => {
      attempts += 1;
      try {
        const statusRes = ref.startsWith("bvns-pp-")
          ? await fetch("/api/paypal", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ reference: ref, token }),
            })
          : await fetch(`/api/checkout/status?ref=${encodeURIComponent(ref)}`, {
              cache: "no-store",
            });
        const statusJson = (await statusRes.json().catch(() => ({}))) as Confirmation;
        const res = await fetch(`/api/checkout/confirmation?ref=${encodeURIComponent(ref)}`, {
          cache: "no-store",
        });
        const json = (await res.json().catch(() => ({}))) as Confirmation;
        if (cancelled) return;
        if (statusRes.status === 404 || res.status === 404) {
          setMissing(true);
          return;
        }
        const next = json.status ? json : statusJson;
        if (next.status) setOrder(next);
        if (next.status === "paid" || next.status === "review") {
          clearCart();
          return;
        }
        if (next.status === "failed") return;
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
    // clearCart is stable enough for this one-shot confirmation.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [ref, token]);

  const status = order?.status ?? null;
  const showOptIn =
    (status === "paid" || status === "review") &&
    Boolean(order?.order_id && order.email && order.estimated_delivery_date);

  return (
    <div className="mx-auto max-w-2xl px-5 py-12">
      {missing ? (
        <div className="rounded-xl border border-gray-200 bg-white p-6">
          <p className="text-lg font-bold text-gray-900">Order confirmation</p>
          <p className="mt-2 text-gray-700">
            We could not find this order. Open My account or return to the cart.
          </p>
          <p className="mt-4">
            <Link href="/account" className="underline">
              My account
            </Link>
            {" · "}
            <Link href="/cart" className="underline">
              Cart
            </Link>
          </p>
        </div>
      ) : status === "paid" || status === "review" ? (
        <div className="flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-5">
          <CheckCircle2 className="mt-0.5 h-6 w-6 shrink-0 text-emerald-700" />
          <div>
            <p className="text-lg font-bold text-gray-900">
              {status === "review" ? "Payment under review" : "Payment received. Thank you!"}
            </p>
            <p className="mt-1 text-gray-700">
              {status === "review"
                ? "Please contact BVNS with your order reference before making another payment."
                : "We will contact you with delivery updates."}
            </p>
            <p className="mt-2 text-sm text-gray-600">
              Order reference:{" "}
              <span className="font-mono">{(order?.order_id ?? ref ?? "").slice(-10).toUpperCase()}</span>
            </p>
          </div>
        </div>
      ) : status === "failed" ? (
        <div className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4">
          <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-600" />
          <div>
            <p className="font-semibold text-gray-900">Payment not completed</p>
            <p className="mt-1 text-sm text-gray-700">
              Your cart is still saved. Try again or contact us if you need help.
            </p>
            <p className="mt-3">
              <Link href="/cart" className="underline">
                Return to cart
              </Link>
            </p>
          </div>
        </div>
      ) : (
        <div className="flex items-start gap-3 rounded-xl border border-gray-200 bg-white p-4">
          <Loader2 className="mt-0.5 h-5 w-5 shrink-0 animate-spin text-forest" />
          <div>
            <p className="font-semibold text-gray-900">Confirming your payment</p>
            <p className="mt-1 text-sm text-gray-700">
              This usually takes a few seconds. If you closed the payment page without paying, your cart is still saved.
            </p>
          </div>
        </div>
      )}

      {showOptIn && order?.order_id && order.email && order.estimated_delivery_date ? (
        <GoogleReviewOptIn
          orderId={order.order_id}
          email={order.email}
          estimatedDeliveryDate={order.estimated_delivery_date}
        />
      ) : null}
    </div>
  );
}
