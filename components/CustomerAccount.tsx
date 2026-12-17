"use client";
import { useEffect, useState } from "react";
import { Mail, ShieldCheck, KeyRound } from "lucide-react";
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
  const [revision, refresh] = useState(0);
  useEffect(() => {
    const reload = () => refresh((n) => n + 1);
    window.addEventListener("bvns-login", reload);
    return () => window.removeEventListener("bvns-login", reload);
  }, []);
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
  }, [history, revision]);
  return { email, setEmail, orders, error };
}

export function VerifyEmail({
  onVerified,
  checkout = false,
  popup = false,
}: {
  onVerified: (email: string) => void;
  checkout?: boolean;
  popup?: boolean;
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
      } else {
        onVerified(data.email);
        window.dispatchEvent(new Event("bvns-login"));
      }
    } catch {
      setError("Could not connect. Please try again.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className={popup ? "login-card" : "space-y-4"}
      onSubmit={(e) => {
        e.preventDefault();
        void submit(sent ? "verify" : "send");
      }}
    >
      {popup ? (
        <>
          <h2>{sent ? "Check your email" : "Register/Sign in"}</h2>
          <p className="login-protected">
            <ShieldCheck size={19} fill="#00a778" stroke="white" />
            Your information is protected
          </p>
          {sent && (
            <p className="mb-5 break-words text-sm">
              Enter the six-digit code sent to <strong>{email}</strong>. It
              expires in 10 minutes.
            </p>
          )}
        </>
      ) : (
        <>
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
                We’ll email you a code. If you’re new to BVNS, verifying your
                email creates your account.{" "}
                {checkout && "Your cart stays saved."}
              </>
            )}
          </p>
        </>
      )}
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
          <span className={popup ? "sr-only" : ""}>Email address</span>
          <input
            key="email"
            className="field mt-2"
            type="email"
            autoComplete="email"
            autoFocus={popup}
            placeholder={popup ? "Email" : "you@example.com"}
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
        disabled={
          busy ||
          (popup && (sent ? code.length !== 6 : !/^\S+@\S+\.\S+$/.test(email)))
        }
        className="w-full rounded-full bg-[#d52031] px-4 py-3 font-medium text-white disabled:opacity-60"
      >
        {busy
          ? "Please wait…"
          : sent
            ? checkout
              ? "Verify and continue to checkout"
              : "Verify and sign in"
            : popup
              ? "Continue"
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
      {popup && (
        <>
          <Link href="/contact" className="login-help">
            Trouble signing in?
          </Link>
          {!sent && (
            <>
              <div className="login-divider">Or continue with</div>
              <div className="login-methods">
                <button type="button" disabled>
                  <KeyRound size={43} color="#1976ee" aria-hidden />
                  Passkey<small>Coming soon</small>
                </button>
                <button type="button" disabled>
                  <svg
                    viewBox="0 0 24 24"
                    width="40"
                    height="40"
                    aria-hidden="true"
                  >
                    <path
                      fill="#4285F4"
                      d="M23.52 12.27c0-.85-.08-1.67-.22-2.45H12v4.64h6.46a5.53 5.53 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.58-5.17 3.58-8.82Z"
                    />
                    <path
                      fill="#34A853"
                      d="M12 24c3.24 0 5.96-1.08 7.94-2.91l-3.88-3C14.98 18.81 13.6 19.23 12 19.23a7.2 7.2 0 0 1-6.75-4.98H1.24v3.09A12 12 0 0 0 12 24Z"
                    />
                    <path
                      fill="#FBBC05"
                      d="M5.25 14.25a7.3 7.3 0 0 1 0-4.5V6.66H1.24a12.1 12.1 0 0 0 0 10.68Z"
                    />
                    <path
                      fill="#EA4335"
                      d="M12 4.77c1.76 0 3.34.61 4.58 1.79l3.44-3.44A11.5 11.5 0 0 0 12 0 12 12 0 0 0 1.24 6.66l4.01 3.09A7.2 7.2 0 0 1 12 4.77Z"
                    />
                  </svg>
                  Google<small>Coming soon</small>
                </button>
              </div>
              <p className="login-country">
                Location &nbsp; <strong>Kenya</strong>
              </p>
              <p className="login-note">
                We will email you a verification code. New to BVNS? Verifying your
                email creates your account. View our{" "}
                <Link href="/terms">Terms and Conditions</Link> and{" "}
                  <Link href="/privacy">Privacy Policy</Link>.
              </p>
            </>
          )}
        </>
      )}
    </form>
  );
}

export default function Account({ popup = false }: { popup?: boolean }) {
  const { email, orders, error, setEmail } = useCustomer(true);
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
  if (popup && !email)
    return error ? (
      <p role="alert">{error}</p>
    ) : email === null ? (
      <p role="status">Loading account...</p>
    ) : (
      <VerifyEmail popup onVerified={setEmail} />
    );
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
