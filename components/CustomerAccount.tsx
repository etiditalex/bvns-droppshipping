"use client";
import { useEffect, useState } from "react";
import { Mail, ShieldCheck } from "lucide-react";
import Link from "next/link";

type Order = {
  reference: string;
  created_at: string;
  total_kes: number;
  status: string;
  fulfilment_status: string;
};
export function useCustomer(history = false) {
  const [email, setEmail] = useState<string | null>(null);
  const [orders, setOrders] = useState<Order[]>([]);
  const [error, setError] = useState("");
  useEffect(() => {
    const controller = new AbortController();
    fetch(history ? "/api/account?orders=1" : "/api/account", {
      cache: "no-store",
      signal: controller.signal,
    })
      .then(async (r) => {
        if (!r.ok) throw Error();
        const data = await r.json();
        if (!controller.signal.aborted) {
          setEmail(data.email || "");
          setOrders(data.orders || []);
        }
      })
      .catch(() => {
        if (!controller.signal.aborted)
          setError("Could not load your account. Refresh to try again.");
      });
    return () => controller.abort();
  }, [history]);
  return { email, setEmail, orders, error };
}

export function VerifyEmail({
  onVerified,
  checkout = false,
}: {
  onVerified: (email: string) => void;
  checkout?: boolean;
}) {
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [wait, setWait] = useState(0);
  const [error, setError] = useState("");
  useEffect(() => {
    if (!wait) return;
    const t = setTimeout(() => setWait(wait - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);
  async function submit(action: "send" | "verify") {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, email, code }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Please try again.");
        return;
      }
      if (action === "send") {
        setSent(true);
        setCode("");
        setWait(60);
      } else onVerified(data.email);
    } catch {
      setError("Could not connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className="space-y-4"
      onSubmit={(e) => {
        e.preventDefault();
        void submit(sent ? "verify" : "send");
      }}
    >
      <div className="flex items-center gap-3 text-[#097a4c]">
        {sent ? <ShieldCheck /> : <Mail />}
        <h2 className="text-xl font-semibold">
          {sent ? "Check your email" : "Sign in or create an account"}
        </h2>
      </div>
      <p className="text-sm leading-6 text-gray-600">
        {sent ? (
          <>
            Enter the six-digit code sent to{" "}
            <strong className="break-all">{email}</strong>. It expires in 10
            minutes.
          </>
        ) : (
          <>
            We’ll email you a code. If you’re new to BVNS, verifying your email
            creates your account. {checkout && "Your cart stays saved."}
          </>
        )}
      </p>
      {sent ? (
        <label className="block text-sm">
          Verification code
          <input
            key="code"
            className="field mt-2 text-center text-xl tracking-[0.3em]"
            autoFocus
            value={code}
            onChange={(e) =>
              setCode(e.target.value.replace(/\D/g, "").slice(0, 6))
            }
            inputMode="numeric"
            autoComplete="one-time-code"
            pattern="[0-9]{6}"
            required
          />
        </label>
      ) : (
        <label className="block text-sm">
          Email address
          <input
            key="email"
            className="field mt-2"
            type="email"
            autoComplete="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            maxLength={120}
            required
          />
        </label>
      )}
      {error && (
        <p role="alert" className="text-sm text-red-700">
          {error}
        </p>
      )}
      <button
        disabled={busy}
        className="w-full rounded-full bg-[#d52031] px-4 py-3 font-medium text-white disabled:opacity-60"
      >
        {busy
          ? "Please wait…"
          : sent
            ? checkout
              ? "Verify and continue to checkout"
              : "Verify and sign in"
            : "Send verification code"}
      </button>
      {sent && (
        <div className="flex flex-wrap justify-between gap-3 text-sm text-[#097a4c]">
          <button
            type="button"
            disabled={busy}
            onClick={() => {
              setSent(false);
              setCode("");
              setError("");
            }}
          >
            Change email
          </button>
          <button
            type="button"
            disabled={busy || wait > 0}
            onClick={() => submit("send")}
          >
            {wait ? "Resend in " + wait + "s" : "Resend code"}
          </button>
        </div>
      )}
    </form>
  );
}

export default function Account() {
  const { email, orders, error } = useCustomer(true);
  const [message, setMessage] = useState("");
  async function logout() {
    try {
      const r = await fetch("/api/account", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "logout" }),
      });
      if (r.ok) {
        location.replace("/account");
        return;
      }
    } catch {}
    setMessage("Could not sign out. Please try again.");
  }
  return (
    <section className="mx-auto my-10 max-w-xl px-4">
      <h1 className="mb-5 text-2xl font-semibold">My account</h1>
      <div className="rounded-2xl border p-5 sm:p-8">
        {error ||
          (email === null ? (
            "Loading account…"
          ) : !email ? (
            <VerifyEmail onVerified={() => location.reload()} />
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="break-all text-[#097a4c]">{email}</span>
                <button className="text-sm underline" onClick={logout}>
                  Sign out
                </button>
              </div>
              {message && <p role="alert">{message}</p>}
              <h2 className="mb-3 mt-8 text-lg font-semibold">Recent orders</h2>
              {!orders.length && (
                <p className="text-sm text-gray-600">
                  Your orders will appear here after checkout.
                </p>
              )}
              {orders.map((o) => (
                <div
                  key={o.reference}
                  className="flex flex-wrap justify-between gap-2 border-t py-4 text-sm"
                >
                  <div>
                    #{o.reference.slice(-10).toUpperCase()} ·{" "}
                    {new Date(o.created_at).toLocaleDateString("en-KE")}
                    <p className="mt-1 capitalize text-gray-600">
                      {o.status === "paid"
                        ? "Paid · " + o.fulfilment_status
                        : "Payment " + o.status}
                    </p>
                  </div>
                  <strong>KSh {o.total_kes.toLocaleString("en-KE")}</strong>
                </div>
              ))}
              <Link
                className="mt-6 inline-block rounded-full bg-[#097a4c] px-6 py-3 text-white"
                href="/cart"
              >
                Go to cart
              </Link>
            </>
          ))}
      </div>
    </section>
  );
}
