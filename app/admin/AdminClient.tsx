"use client";

import { useCallback, useEffect, useState } from "react";
import { activeAdminSession, beginAdminSession, idleKey, watchAdminActivity } from "./idle-session";
import Link from "next/link";
import Image from "next/image";
import type { Session } from "@supabase/supabase-js";
import { Download, ExternalLink, LayoutGrid, Package, Pencil, Plus, RefreshCw, Search, ShoppingBag, Trash2, Upload, X } from "lucide-react";
import { browserClient } from "@/lib/supabase/browser";
import { FULFILMENT_STATUSES } from "@/lib/fulfilment";
import { dropshipDepartmentMarkup, shopSellingPrice } from "@/lib/dropship/catalog";
import { SHOP_DEPARTMENTS } from "@/lib/dropship/shop-search";

type ProductRow = {
  id: number;
  name: string;
  price_kes: number;
  original_price_kes: number | null;
  short_description: string;
  image_url: string;
  category: string;
  in_stock: boolean;
  is_active: boolean;
  sort_order: number;
  available_sizes: string[] | null;
  available_colors: string[] | null;
  source: string | null;
  source_product_id: string | null;
  source_url: string | null;
  created_at?: string | null;
};

type OrderItem = {
  product_id: number;
  name: string;
  unit_price_kes: number;
  quantity: number;
  size: string | null;
  color: string | null;
  image: string;
  source: string;
  source_product_id: string | null;
  source_url: string | null;
};

type OrderRow = {
  id: number;
  reference: string;
  status: "pending" | "paid" | "failed" | "review";
  fulfilment_status: string;
  customer_name: string;
  email: string;
  phone: string;
  delivery_town: string;
  delivery_address: string;
  customer_notes: string | null;
  items: OrderItem[];
  total_kes: number;
  paid_amount_kes: number | null;
  supplier_order_ref: string | null;
  admin_note: string | null;
  paid_at: string | null;
  created_at: string;
};

type PulledProduct = {
  id: number;
  name: string;
  price: number;
  originalPrice?: number | null;
  image: string;
  category: string;
};

type View = "overview" | "orders" | "fulfilment" | "catalog" | "import";
type Api = (path: string, init?: RequestInit) => Promise<Record<string, unknown>>;

const NAV: { id: Exclude<View, "fulfilment">; label: string; icon: typeof LayoutGrid }[] = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "orders", label: "Orders", icon: ShoppingBag },
  { id: "catalog", label: "Catalog", icon: Package },
  { id: "import", label: "Import", icon: Download },
];

const SIZE_OPTIONS = ["SMALL", "MEDIUM", "LARGE", "XL", "XXL"] as const;

const emptyForm = {
  name: "",
  price_kes: "",
  original_price_kes: "",
  short_description: "",
  image_url: "",
  category: "General",
  in_stock: true,
  is_active: true,
  sort_order: "0",
  sizes: [] as string[],
  colors_text: "",
};

const PAYMENT_LABEL: Record<OrderRow["status"], string> = {
  paid: "Paid",
  review: "Review",
  pending: "Pending",
  failed: "Failed",
};

const PILL: Record<string, string> = {
  paid: "bg-[#E7F6EE] text-[#0A5C2C]",
  ordered: "bg-[#E7F6EE] text-[#0A5C2C]",
  shipped: "bg-[#E7F6EE] text-[#0E7A3B]",
  delivered: "bg-[#E7F6EE] text-[#0A5C2C]",
  live: "bg-[#E7F6EE] text-[#0E7A3B]",
  review: "bg-[#FEF3C7] text-[#92400E]",
  paused: "bg-[#FEF3C7] text-[#92400E]",
  pending: "bg-[#EEF0F4] text-[#6B6B7A]",
  new: "bg-[#EEF0F4] text-[#151321]",
  failed: "bg-[#FDECEC] text-[#E10600]",
  cancelled: "bg-[#FDECEC] text-[#E10600]",
  refunded: "bg-[#FDECEC] text-[#E10600]",
};

function kes(amount: number): string {
  return `KSh ${Math.round(amount).toLocaleString("en-KE")}`;
}

function dropshipMarkupNote(category: string, priceRaw: string) {
  const extra = dropshipDepartmentMarkup(category);
  const stored = Math.trunc(Number(priceRaw));
  if (extra <= 0 || !Number.isFinite(stored)) return null;
  return (
    <p className="mt-1 text-xs text-ink-muted">
      Shop customers see {kes(stored + extra)} in {category}.
    </p>
  );
}

function sameDay(a: Date, b: Date): boolean {
  return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
}

function shortRef(reference: string): string {
  return reference.slice(-10).toUpperCase();
}

function itemsOf(order: OrderRow): OrderItem[] {
  return Array.isArray(order.items) ? order.items : [];
}

function pillClass(tone: string): string {
  return PILL[tone] ?? "bg-[#EEF0F4] text-[#6B6B7A]";
}

function Pill({ tone, children }: { tone: string; children: React.ReactNode }) {
  return <span className={`inline-flex rounded-lg px-2 py-0.5 text-xs font-semibold ${pillClass(tone)}`}>{children}</span>;
}

function Logo({ onDark = false, compact = false }: { onDark?: boolean; compact?: boolean }) {
  const image = (
    <Image
      src="/brand/bvns-logo.jpg"
      alt="BVNS Shop Without Borders"
      width={compact ? 128 : 176}
      height={compact ? 45 : 62}
      className={`${compact ? "h-8" : "h-12"} w-auto mix-blend-multiply`}
      priority
    />
  );
  if (!onDark) return image;
  return <span className="inline-flex rounded-xl bg-white px-3 py-2">{image}</span>;
}

export default function AdminClient() {
  const supabase = browserClient();
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(supabase != null);
  const [denied, setDenied] = useState<string | null>(null);

  const [timedOut, setTimedOut] = useState(false);

  useEffect(() => {
    if (!supabase) return;
    let stop: (() => void) | undefined;
    let expiring = false;
    function expire() {
      if (expiring || !supabase) return;
      expiring = true;
      setSession(null);
      setDenied(null);
      setTimedOut(true);
      // Leave the auth event callback before acquiring Supabase's auth lock.
      queueMicrotask(() => {
        void supabase.auth.signOut({ scope: "local" }).finally(() => { expiring = false; });
      });
    }
    const { data } = supabase.auth.onAuthStateChange((_event, next) => {
      stop?.();
      stop = undefined;
      setChecking(false);
      if (!next) {
        setSession(null);
        setDenied(null);
        return;
      }
      if (!activeAdminSession(next.access_token)) {
        expire();
        return;
      }
      setTimedOut(false);
      setSession(next);
      stop = watchAdminActivity(next.access_token, expire);
    });
    return () => {
      stop?.();
      data.subscription.unsubscribe();
    };
  }, [supabase]);

  const api = useCallback(
    async (path: string, init: RequestInit = {}) => {
      if (!supabase) throw new Error("Supabase is not configured.");
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token || !activeAdminSession(token)) throw new Error("Session expired. Sign in again.");
      const headers = new Headers(init.headers);
      headers.set("Authorization", `Bearer ${token}`);
      if (init.body && !(init.body instanceof FormData)) headers.set("Content-Type", "application/json");
      const res = await fetch(path, { ...init, headers, cache: "no-store" });
      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (res.status === 403) setDenied(String(json.error ?? "This account is not allowed to manage the shop."));
      if (!res.ok) throw new Error(String(json.error ?? `Request failed (${res.status})`));
      return json;
    },
    [supabase]
  );

  if (!supabase) {
    return (
      <SignInScreen
        note="Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY for this site, then reload."
        disabled
      />
    );
  }

  if (checking) {
    return <SignInScreen note="Checking session…" busy />;
  }

  if (!session) return <SignInScreen note={timedOut ? "Signed out after 5 minutes of inactivity. Sign in again to continue." : undefined} />;

  return (
    <Desk
      email={session.user.email ?? "Shop admin"}
      api={api}
      denied={denied}
      onSignOut={async () => {
        setDenied(null);
        localStorage.removeItem(idleKey(session.access_token));
        await supabase.auth.signOut();
      }}
    />
  );
}

function SignInScreen({ note, busy = false, disabled = false }: { note?: string; busy?: boolean; disabled?: boolean }) {
  const supabase = browserClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [code, setCode] = useState("");
  const [step, setStep] = useState<"password" | "code">("password");
  const [working, setWorking] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase || disabled || working) return;
    setWorking(true);
    setError(null);
    try {
      if (step === "password") {
        const res = await fetch("/api/admin/sign-in", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ email: email.trim(), password }),
        });
        const json = (await res.json().catch(() => ({}))) as { error?: string };
        if (!res.ok) {
          setError(json.error ?? "Email or password is incorrect.");
          return;
        }
        setCode("");
        setStep("code");
        return;
      }

      const res = await fetch("/api/admin/sign-in/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: code.trim() }),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string; access_token?: string; refresh_token?: string };
      if (!res.ok || !json.access_token || !json.refresh_token) {
        setError(json.error ?? "That code is incorrect.");
        if (res.status === 401 && (json.error ?? "").toLowerCase().includes("sign in again")) setStep("password");
        return;
      }
      beginAdminSession(json.access_token);
      const { error: sessionError } = await supabase.auth.setSession({
        access_token: json.access_token,
        refresh_token: json.refresh_token,
      });
      if (sessionError) setError("Session expired. Sign in again.");
    } catch {
      setError(step === "password" ? "Email or password is incorrect." : "That code is incorrect.");
    } finally {
      setWorking(false);
    }
  };

  const resend = async () => {
    if (working) return;
    setWorking(true);
    setError(null);
    try {
      const res = await fetch("/api/admin/sign-in/resend", { method: "POST" });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "The sign-in email could not be sent.");
        if (res.status === 401) setStep("password");
      }
    } catch {
      setError("The sign-in email could not be sent.");
    } finally {
      setWorking(false);
    }
  };

  return (
    <main className="grid min-h-dvh place-items-center bg-white px-6 py-10 text-[#202826] sm:px-10">
      <div className="grid w-full max-w-[1180px] items-center gap-10 md:grid-cols-[1.35fr_1fr] lg:gap-24">
        <Image src="/brand/admin-login.svg" unoptimized width={640} height={600} priority alt="" className="hidden w-full md:block" />
        <section className="mx-auto w-full max-w-[360px] md:mx-0">
        <form onSubmit={submit} className="w-full">
          <Image src="/brand/bvns-logo.jpg" alt="BVNS Shop Without Borders" width={190} height={67} priority className="mb-8 h-auto w-44" />
          <h1 className="text-[38px] font-semibold leading-tight tracking-tight">{step === "code" ? "Verify your email" : "Login"}</h1>
          <p role="status" className="mt-3 text-[15px] leading-6 text-[#56635e]">
            {disabled ? "Admin sign-in is unavailable. Please contact your administrator." : note ?? (step === "code" ? "Enter your six-digit verification code." : "Welcome back! Sign in to your BVNS admin account.")}
          </p>
          <label className="mt-5 block text-[13px] font-medium text-ink" htmlFor="admin-email">
            Email
          </label>
          <input
            id="admin-email"
            type="email"
            autoComplete="username"
            required
            disabled={disabled || busy || step === "code"}
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            className="mt-1.5 w-full rounded-md border border-[#cdd6d2] px-3 py-3 text-base outline-none focus:border-[#087549] focus:ring-2 focus:ring-green-100 disabled:bg-[#F3F7F4]"
          />
          <label className="mt-4 block text-[13px] font-medium text-ink" htmlFor="admin-password">
            Password
          </label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            required
            disabled={disabled || busy || step === "code"}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            className="mt-1.5 w-full rounded-md border border-[#cdd6d2] px-3 py-3 text-base outline-none focus:border-[#087549] focus:ring-2 focus:ring-green-100 disabled:bg-[#F3F7F4]"
          />
          {step === "code" ? (
            <>
              <label className="mt-4 block text-[13px] font-medium text-ink" htmlFor="admin-code">
                Verification code
              </label>
              <input
                id="admin-code"
                inputMode="numeric"
                autoComplete="one-time-code"
                pattern="[0-9]{6}"
                maxLength={6}
                required
                disabled={disabled || busy}
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))}
                className="mt-1.5 w-full rounded-lg border border-[#E4E7EF] px-3 py-3 text-sm tracking-[0.3em] outline-none focus:border-forest"
              />
              <p className="mt-2 text-[13px] leading-5 text-ink-muted">Sent to {email}. It expires in 10 minutes.</p>
            </>
          ) : null}
          {error ? <p role="alert" className="mt-3 text-sm text-brand">{error}</p> : null}
          <button
            type="submit"
            disabled={disabled || busy || working}
            className="mt-7 min-h-12 w-full rounded-md bg-[#087549] px-4 py-3 font-semibold text-white hover:bg-[#065f3b] disabled:opacity-60"
          >
            {busy ? "Checking session…" : working ? (step === "code" ? "Checking…" : "Signing in…") : step === "code" ? "Confirm code" : "Sign in"}
          </button>
          {step === "code" ? (
            <button type="button" onClick={() => void resend()} disabled={working} className="mt-3 w-full text-sm font-medium text-forest disabled:opacity-60">
              Send a new code
            </button>
          ) : null}
        </form>
        <Link href="/" className="mt-4 inline-flex min-h-11 items-center text-sm font-medium text-[#087549] hover:underline">Back to store</Link>
        </section>
      </div>
    </main>
  );
}

function Desk({
  email,
  api,
  denied,
  onSignOut,
}: {
  email: string;
  api: Api;
  denied: string | null;
  onSignOut: () => Promise<void>;
}) {
  const [view, setView] = useState<View>("overview");
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [products, setProducts] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [orderFilter, setOrderFilter] = useState("paid");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [supplierReady, setSupplierReady] = useState<{aliexpress:boolean;ebay:boolean;ebayMode:string} | null>(null);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/dropship/search")
      .then((res) => res.json())
      .then((json: { sources?: typeof supplierReady }) => {
        if (!cancelled) setSupplierReady(json.sources ?? null);
      })
      .catch(() => {
        if (!cancelled) setSupplierReady(null);
      });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    Promise.all([api("/api/admin/orders"), api("/api/admin/products")])
      .then(([orderJson, productJson]) => {
        if (cancelled) return;
        setOrders((orderJson.orders as OrderRow[]) ?? []);
        setProducts((productJson.products as ProductRow[]) ?? []);
        setError(null);
      })
      .catch((cause: unknown) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : "Could not load the desk");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [api, reloadKey]);

  const refresh = () => { setLoading(true); setReloadKey((key) => key + 1); };
  const needle = query.trim().toLowerCase();
  const selected = orders.find((order) => order.id === selectedId) ?? null;
  const activeNav = view === "fulfilment" ? "orders" : view;

  const openOrders = () => {
    setSelectedId(null);
    setView("orders");
  };

  return (
    <div className="flex min-h-screen bg-[#F3F7F4] text-ink">
      <aside className="hidden w-[248px] shrink-0 flex-col border-r border-[#E4E7EF] bg-white px-4 py-6 md:flex">
        <div className="px-2">
          <Logo />
          <p className="mt-1 text-xs font-medium text-ink-muted">Admin</p>
        </div>
        <nav className="mt-6 space-y-1">
          {NAV.map((item) => {
            const Icon = item.icon;
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => {
                  if (item.id === "orders") openOrders();
                  else setView(item.id);
                }}
                className={`flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-sm ${
                  active ? "bg-[#E7F6EE] font-semibold text-forest" : "font-medium text-ink-muted hover:bg-[#F3F7F4]"
                }`}
              >
                <Icon className="h-[18px] w-[18px]" />
                {item.label}
              </button>
            );
          })}
        </nav>
        <div className="mt-6 rounded-lg bg-[#E7F6EE] p-3">
          <p className="text-[13px] font-semibold text-forest-dark">Supplier settings</p>
          <p className="mt-1 text-xs leading-4 text-forest">
            {supplierReady ? <>AliExpress · {supplierReady.aliexpress ? "Configured" : "Not configured"}<br/>eBay · {supplierReady.ebay ? supplierReady.ebayMode : "Not configured"}</> : "Checking suppliers…"}
          </p>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="flex items-center gap-4 border-b border-[#E4E7EF] bg-white px-4 py-3.5 md:px-6">
          <span className="md:hidden">
            <Logo compact />
          </span>
          <label className="flex min-w-0 flex-1 items-center gap-2 rounded-lg bg-[#F3F7F4] px-3 py-2 text-ink-muted">
            <Search className="h-4 w-4 shrink-0" />
            <input
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Search orders, products, supplier IDs"
              className="w-full bg-transparent text-[13px] text-ink outline-none placeholder:text-ink-muted"
            />
          </label>
          <div className="flex items-center gap-2">
            <span className="grid h-8 w-8 place-items-center rounded-full bg-forest text-[11px] font-semibold text-white">BV</span>
            <div className="hidden leading-tight sm:block">
              <p className="text-[13px] font-medium">Shop admin</p>
              <button type="button" onClick={() => void onSignOut()} className="text-xs text-ink-muted" title={email}>
                Sign out
              </button>
            </div>
          </div>
        </header>
        <nav className="flex gap-2 overflow-auto border-b border-[#E4E7EF] bg-white px-4 py-2 md:hidden">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => (item.id === "orders" ? openOrders() : setView(item.id))}
              className={`shrink-0 rounded-lg px-3 py-1.5 text-sm ${activeNav === item.id ? "bg-[#E7F6EE] font-semibold text-forest" : "text-ink-muted"}`}
            >
              {item.label}
            </button>
          ))}
        </nav>
        <main className="flex-1 px-4 py-6 md:px-6 md:py-6">
          {denied ? (
            <p className="mb-4 rounded-lg border border-[#E10600] bg-[#FDECEC] px-4 py-3 text-sm text-brand">
              {denied} Add this email to BVNS_ADMIN_EMAILS on the server, or sign in with an admin account.
            </p>
          ) : null}
          {error ? <p className="mb-4 rounded-lg border border-[#E10600] bg-[#FDECEC] px-4 py-3 text-sm text-brand">{error}</p> : null}
          {view === "overview" ? (
            <Overview orders={orders} products={products} loading={loading} query={needle} onOpen={(id) => { setSelectedId(id); setView("fulfilment"); }} />
          ) : null}
          {view === "orders" ? (
            <Orders
              orders={orders}
              loading={loading}
              filter={orderFilter}
              query={needle}
              onFilter={setOrderFilter}
              onRefresh={refresh}
              onOpen={(id) => { setSelectedId(id); setView("fulfilment"); }}
            />
          ) : null}
          {view === "fulfilment" && selected ? (
            <Fulfilment
              key={JSON.stringify([selected.id,selected.fulfilment_status,selected.supplier_order_ref,selected.admin_note])}
              order={selected}
              api={api}
              onSaved={(next) => setOrders((current) => current.map((order) => (order.id === next.id ? { ...order, ...next } : order)))}
            />
          ) : null}
          {view === "fulfilment" && !selected ? (
            <p className="text-sm text-ink-muted">Choose an order from the list.</p>
          ) : null}
          {view === "catalog" ? (
            <Catalog products={products} loading={loading} query={needle} api={api} onChanged={refresh} onImport={() => setView("import")} />
          ) : null}
          {view === "import" ? <ImportPanel api={api} onImported={refresh} onOpenCatalog={() => setView("catalog")} /> : null}
        </main>
      </div>
    </div>
  );
}

function PageTitle({ title, lede }: { title: string; lede: string }) {
  return (
    <div className="mb-4">
      <h1 className="text-[28px] font-semibold leading-9 tracking-tight">{title}</h1>
      <p className="mt-1 max-w-3xl text-sm leading-5 text-ink-muted">{lede}</p>
    </div>
  );
}

function Stat({ label, value, delta }: { label: string; value: string; delta: string }) {
  return (
    <article className="rounded-2xl border border-[#E4E7EF] bg-white p-4 shadow-[0_8px_24px_rgba(20,40,30,0.06)]">
      <p className="text-[13px] font-medium text-ink-muted">{label}</p>
      <p className="mt-2 text-[26px] font-bold leading-8">{value}</p>
      <p className="mt-2 text-xs font-medium text-forest">{delta}</p>
    </article>
  );
}

function Overview({
  orders,
  products,
  loading,
  query,
  onOpen,
}: {
  orders: OrderRow[];
  products: ProductRow[];
  loading: boolean;
  query: string;
  onOpen: (id: number) => void;
}) {
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const paidToday = orders.filter((order) => order.status === "paid" && sameDay(new Date(order.paid_at || order.created_at), now));
  const paidYesterday = orders.filter((order) => order.status === "paid" && sameDay(new Date(order.paid_at || order.created_at), yesterday));
  const revenueToday = paidToday.reduce((sum, order) => sum + order.total_kes, 0);
  const revenueYesterday = paidYesterday.reduce((sum, order) => sum + order.total_kes, 0);
  const createdToday = orders.filter((order) => sameDay(new Date(order.created_at), now));
  const createdYesterday = orders.filter((order) => sameDay(new Date(order.created_at), yesterday));
  const awaiting = orders.filter((order) => order.status === "paid" && (order.fulfilment_status === "new" || order.fulfilment_status === "ordered"));
  const supplierProducts = products.filter((product) => product.source === "aliexpress" || product.source === "ebay");
  const pulledToday = supplierProducts.filter((product) => product.created_at && sameDay(new Date(product.created_at), now)).length;
  const recent = orders
    .filter((order) => !query || `${order.reference} ${order.customer_name} ${order.delivery_town}`.toLowerCase().includes(query))
    .slice(0, 5);
  const revenueDelta =
    revenueYesterday === 0
      ? revenueToday === 0
        ? "No paid orders yet"
        : "No paid orders yesterday"
      : `${revenueToday - revenueYesterday >= 0 ? "+" : ""}${Math.round(((revenueToday - revenueYesterday) / revenueYesterday) * 1000) / 10}% vs yesterday`;

  return (
    <div>
      <PageTitle title="Overview" lede="Today in the shop. Revenue is Paystack. The queue is what still needs a supplier order." />
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Stat label="Paid revenue" value={loading ? "—" : kes(revenueToday)} delta={revenueDelta} />
        <Stat label="Orders today" value={loading ? "—" : String(createdToday.length)} delta={`${createdToday.length - createdYesterday.length >= 0 ? "+" : ""}${createdToday.length - createdYesterday.length} vs yesterday`} />
        <Stat
          label="Awaiting fulfilment"
          value={loading ? "—" : String(awaiting.length)}
          delta={`${awaiting.filter((order) => order.fulfilment_status === "ordered").length} ordered · ${awaiting.filter((order) => order.fulfilment_status === "new").length} new`}
        />
        <Stat label="Supplier listings" value={loading ? "—" : String(supplierProducts.length)} delta={pulledToday ? `+${pulledToday} pulled today` : "No new pulls today"} />
      </div>
      <div className="mt-4 grid gap-4 xl:grid-cols-[minmax(0,2fr)_minmax(240px,1fr)]">
        <OrdersChart orders={orders} todayCount={createdToday.length} yesterdayCount={createdYesterday.length} />
        <WeekChart orders={orders} />
      </div>
      <h2 className="mb-3 mt-6 text-base font-semibold">Recent orders</h2>
      <OrderTable orders={recent} loading={loading} onOpen={onOpen} compact />
    </div>
  );
}

const CHART_HOURS = [8, 9, 10, 11, 12, 13, 14, 15];

function hourLabel(hour: number): string {
  if (hour === 12) return "12p";
  return hour < 12 ? `${hour}a` : `${hour - 12}p`;
}

function OrdersChart({ orders, todayCount, yesterdayCount }: { orders: OrderRow[]; todayCount: number; yesterdayCount: number }) {
  const now = new Date();
  const yesterday = new Date(now);
  yesterday.setDate(now.getDate() - 1);
  const counts = (day: Date) => CHART_HOURS.map((hour) => orders.filter((order) => {
    const created = new Date(order.created_at);
    return sameDay(created, day) && created.getHours() === hour;
  }).length);
  const today = counts(now);
  const prior = counts(yesterday);
  const max = Math.max(1, ...today, ...prior);

  return (
    <section className="rounded-2xl border border-[#E4E7EF] bg-white p-5 shadow-[0_8px_24px_rgba(20,40,30,0.06)]">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold">Orders</h2>
          <p className="mt-1 text-[13px] text-ink-muted">Today {todayCount} · Yesterday {yesterdayCount}</p>
        </div>
        <div className="flex items-center gap-3 text-xs font-medium text-ink-muted">
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-forest/35" /> Yesterday</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-sm bg-forest" /> Today</span>
        </div>
      </div>
      <div className="mt-4 flex h-40 items-end justify-between gap-2">
        {CHART_HOURS.map((hour, index) => (
          <div key={hour} className="flex flex-1 flex-col items-center justify-end gap-1.5">
            <div className="flex items-end gap-0.5">
              <div className="w-2.5 rounded-sm bg-forest/35" style={{ height: Math.max(8, Math.round((prior[index] / max) * 110)) }} />
              <div className="w-2.5 rounded-sm bg-forest" style={{ height: Math.max(8, Math.round((today[index] / max) * 110)) }} />
            </div>
            <span className="text-[11px] text-ink-muted">{hourLabel(hour)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function WeekChart({ orders }: { orders: OrderRow[] }) {
  const days = Array.from({ length: 7 }, (_, index) => {
    const day = new Date();
    day.setHours(0, 0, 0, 0);
    day.setDate(day.getDate() - (6 - index));
    return day;
  });
  const amounts = days.map((day) =>
    orders
      .filter((order) => order.status === "paid" && sameDay(new Date(order.paid_at || order.created_at), day))
      .reduce((sum, order) => sum + order.total_kes, 0)
  );
  const max = Math.max(1, ...amounts);
  const total = amounts.reduce((sum, amount) => sum + amount, 0);

  return (
    <section className="rounded-2xl border border-[#E4E7EF] bg-white p-5 shadow-[0_8px_24px_rgba(20,40,30,0.06)]">
      <h2 className="text-base font-semibold">Last 7 days</h2>
      <p className="mt-2 text-[22px] font-bold leading-7 text-forest">{kes(total)} paid</p>
      <div className="mt-4 flex h-[140px] items-end justify-between gap-2">
        {days.map((day, index) => (
          <div key={day.toISOString()} className="flex flex-1 flex-col items-center justify-end gap-1.5">
            <div
              className="w-3.5 rounded-sm bg-forest"
              style={{ height: amounts[index] === 0 ? 4 : Math.max(12, Math.round((amounts[index] / max) * 100)) }}
            />
            <span className="text-[11px] text-ink-muted">{day.toLocaleDateString("en-KE", { weekday: "short" }).slice(0, 3)}</span>
          </div>
        ))}
      </div>
    </section>
  );
}

function OrderTable({
  orders,
  loading,
  onOpen,
  compact = false,
}: {
  orders: OrderRow[];
  loading: boolean;
  onOpen: (id: number) => void;
  compact?: boolean;
}) {
  return (
    <div className="overflow-hidden rounded-2xl border border-[#E4E7EF] bg-white shadow-[0_8px_24px_rgba(20,40,30,0.06)]">
      <div className="overflow-x-auto">
        <table className="min-w-full text-left text-[13px]">
          <thead className="bg-[#F3F7F4] text-ink-muted">
            <tr>
              <th className="px-4 py-3 font-medium">Reference</th>
              <th className="px-4 py-3 font-medium">Customer</th>
              {compact ? null : <th className="px-4 py-3 font-medium">Town</th>}
              <th className="px-4 py-3 font-medium">Total</th>
              {compact ? null : <th className="px-4 py-3 font-medium">Payment</th>}
              <th className="px-4 py-3 font-medium">Fulfilment</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td className="px-4 py-8 text-ink-muted" colSpan={compact ? 4 : 6}>Loading orders…</td>
              </tr>
            ) : orders.length === 0 ? (
              <tr>
                <td className="px-4 py-8 text-ink-muted" colSpan={compact ? 4 : 6}>No orders here yet.</td>
              </tr>
            ) : (
              orders.map((order) => (
                <tr key={order.id} onClick={() => onOpen(order.id)} className="cursor-pointer border-t border-[#E4E7EF] hover:bg-[#F3F7F4]">
                  <td className="px-4 py-3 font-semibold">{shortRef(order.reference)}</td>
                  <td className="px-4 py-3">{order.customer_name}</td>
                  {compact ? null : <td className="px-4 py-3">{order.delivery_town}</td>}
                  <td className="px-4 py-3">{kes(order.total_kes)}</td>
                  {compact ? null : (
                    <td className="px-4 py-3">
                      <Pill tone={order.status}>{PAYMENT_LABEL[order.status]}</Pill>
                    </td>
                  )}
                  <td className="px-4 py-3">
                    <Pill tone={order.fulfilment_status}>{order.fulfilment_status}</Pill>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}

function Orders({
  orders,
  loading,
  filter,
  query,
  onFilter,
  onRefresh,
  onOpen,
}: {
  orders: OrderRow[];
  loading: boolean;
  filter: string;
  query: string;
  onFilter: (value: string) => void;
  onRefresh: () => void;
  onOpen: (id: number) => void;
}) {
  const filters = [
    ["paid", "Paid"],
    ["review", "Needs review"],
    ["pending", "Pending"],
    ["failed", "Failed"],
    ["all", "All"],
  ] as const;
  const visible = orders.filter((order) => {
    if (filter !== "all" && order.status !== filter) return false;
    if (!query) return true;
    return `${order.reference} ${order.customer_name} ${order.delivery_town} ${order.email} ${order.phone}`.toLowerCase().includes(query);
  });

  return (
    <div>
      <PageTitle
        title="Orders"
        lede="Paid orders are ready to buy from suppliers. Review means Paystack settled a different amount. Pending has not been paid."
      />
      <div className="mb-4 flex flex-wrap items-center gap-2">
        {filters.map(([value, label]) => (
          <button
            key={value}
            type="button"
            onClick={() => onFilter(value)}
            className={`rounded-lg px-4 py-2.5 text-sm font-semibold ${
              filter === value ? "bg-forest text-white" : "border border-[#E4E7EF] bg-white text-ink"
            }`}
          >
            {label}
          </button>
        ))}
        <button type="button" onClick={onRefresh} className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EF] bg-white px-4 py-2.5 text-sm font-semibold">
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>
      <OrderTable orders={visible} loading={loading} onOpen={onOpen} />
    </div>
  );
}

function Fulfilment({ order, api, onSaved }: { order: OrderRow; api: Api; onSaved: (next: Partial<OrderRow> & { id: number }) => void }) {
  const [fulfilment, setFulfilment] = useState(order.fulfilment_status);
  const [supplierRef, setSupplierRef] = useState(order.supplier_order_ref ?? "");
  const [note, setNote] = useState(order.admin_note ?? "");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<string | null>(null);



  const save = async () => {
    setSaving(true);
    setMessage(null);
    try {
      await api(`/api/admin/orders/${order.id}`, {
        method: "PATCH",
        body: JSON.stringify({ fulfilment_status: fulfilment, supplier_order_ref: supplierRef, admin_note: note }),
      });
      onSaved({ id: order.id, fulfilment_status: fulfilment, supplier_order_ref: supplierRef, admin_note: note });
      setMessage("Saved");
    } catch (cause: unknown) {
      setMessage(cause instanceof Error ? cause.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div>
      <PageTitle title={shortRef(order.reference)} lede="Under process. Paystack has the money when the order is paid. The supplier order still needs a supplier reference." />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(280px,2fr)]">
        <section className="rounded-2xl border border-[#E4E7EF] bg-white p-5 shadow-[0_8px_24px_rgba(20,40,30,0.06)]">
          <div className="flex gap-2">
            <Pill tone={order.status}>{PAYMENT_LABEL[order.status]}</Pill>
            <Pill tone={order.fulfilment_status}>{order.fulfilment_status}</Pill>
          </div>
          <p className="mt-4 text-[28px] font-bold leading-8">{kes(order.total_kes)}</p>
          <p className="mt-3 text-base font-semibold">{order.customer_name}</p>
          <p className="mt-1 text-[13px] text-ink-muted">
            <a className="underline" href={`tel:+${order.phone}`}>+{order.phone}</a>
            {" · "}
            <a className="underline" href={`mailto:${order.email}`}>{order.email}</a>
          </p>
          <p className="mt-3 whitespace-pre-line text-sm">
            {order.delivery_address}
            {"\n"}
            {order.delivery_town}
          </p>
          {order.status === "review" ? (
            <p className="mt-3 rounded-lg bg-[#FEF3C7] px-3 py-2 text-xs text-[#92400E]">
              Paystack reported {order.paid_amount_kes != null ? kes(order.paid_amount_kes) : "a different amount"}. Check the transaction before fulfilling.
            </p>
          ) : (
            <p className="mt-3 text-[13px] text-forest">
              {order.status === "paid" ? "Paid on Paystack. Amount matches the order." : `Payment is ${order.status}.`}
            </p>
          )}
          {order.customer_notes ? <p className="mt-2 text-sm text-ink-muted">Note: {order.customer_notes}</p> : null}
          <ul className="mt-4 space-y-3">
            {itemsOf(order).map((item, index) => (
              <li key={`${item.product_id}-${index}`} className="flex items-center gap-3">
                {item.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={item.image} alt="" className="h-12 w-12 rounded-lg bg-[#E7F6EE] object-cover" referrerPolicy="no-referrer" />
                ) : (
                  <span className="grid h-12 w-12 place-items-center rounded-lg bg-[#E7F6EE] text-xs font-bold text-forest">AE</span>
                )}
                <div>
                  <p className="text-sm font-semibold">{item.name}</p>
                  <p className="text-xs text-ink-muted">
                    {item.quantity} × {kes(item.unit_price_kes)}
                    {item.size ? ` · ${item.size}` : ""}
                    {item.color ? ` · ${item.color}` : ""}
                    {item.source_product_id ? ` · ${item.source === "ebay" ? "eBay" : "AliExpress"} ${item.source_product_id}` : ""}
                  </p>
                  {item.source_url ? (
                    <a href={item.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-forest">
                      Open supplier listing <ExternalLink className="h-3 w-3" />
                    </a>
                  ) : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
        <section className="rounded-2xl border border-[#E4E7EF] bg-white p-5 shadow-[0_8px_24px_rgba(20,40,30,0.06)]">
          <h2 className="text-base font-semibold">Fulfilment</h2>
          <p className="mt-1 text-[13px] leading-5 text-ink-muted">Same steps as the shop desk: new, ordered, shipped, delivered, cancelled, refunded.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {FULFILMENT_STATUSES.map((status) => (
              <button
                key={status}
                type="button"
                onClick={() => setFulfilment(status)}
                className={`rounded-lg px-3 py-2 text-sm font-semibold capitalize ${
                  fulfilment === status ? "bg-forest text-white" : "border border-[#E4E7EF] bg-white text-ink"
                }`}
              >
                {status}
              </button>
            ))}
          </div>
          <label className="mt-4 block text-[13px] font-medium" htmlFor="supplier-ref">Supplier order number</label>
          <input
            id="supplier-ref"
            value={supplierRef}
            onChange={(event) => setSupplierRef(event.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#E4E7EF] px-3 py-3 text-sm outline-none focus:border-forest"
          />
          <label className="mt-4 block text-[13px] font-medium" htmlFor="admin-note">Internal note</label>
          <textarea
            id="admin-note"
            value={note}
            onChange={(event) => setNote(event.target.value)}
            className="mt-1.5 min-h-24 w-full rounded-lg border border-[#E4E7EF] px-3 py-3 text-sm outline-none focus:border-forest"
          />
          <button type="button" onClick={() => void save()} disabled={saving} className="mt-4 w-full rounded-lg bg-forest px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">
            {saving ? "Saving…" : "Save fulfilment"}
          </button>
          {message ? <p className="mt-2 text-sm text-ink-muted">{message}</p> : null}
        </section>
      </div>
    </div>
  );
}

function Catalog({
  products,
  loading,
  query,
  api,
  onChanged,
  onImport,
}: {
  products: ProductRow[];
  loading: boolean;
  query: string;
  api: Api;
  onChanged: () => void;
  onImport: () => void;
}) {
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [clearing, setClearing] = useState(false);
  const [sorting, setSorting] = useState(false);
  const [sortNote, setSortNote] = useState<string | null>(null);

  const visible = products.filter((product) => {
    if (!query) return true;
    return `${product.name} ${product.category} ${product.source_product_id ?? ""} ${product.source_url ?? ""}`.toLowerCase().includes(query);
  });

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyForm);
    setImageFile(null);
    setFilePreview(null);
    setShowForm(false);
  };

  const startEdit = (row: ProductRow) => {
    setShowForm(true);
    setEditingId(row.id);
    setImageFile(null);
    setFilePreview(null);
    setForm({
      name: row.name,
      price_kes: String(row.price_kes),
      original_price_kes: row.original_price_kes != null ? String(row.original_price_kes) : "",
      short_description: row.short_description,
      image_url: row.image_url,
      category: row.category || "General",
      in_stock: row.in_stock,
      is_active: row.is_active,
      sort_order: String(row.sort_order ?? 0),
      sizes: (row.available_sizes ?? []).filter(Boolean),
      colors_text: (row.available_colors ?? []).filter(Boolean).join(", "),
    });
  };

  const save = async (event: React.FormEvent) => {
    event.preventDefault();
    setFormError(null);
    setSaving(true);
    try {
      let imageUrl = form.image_url.trim();
      if (imageFile) {
        const data = new FormData();
        data.append("file", imageFile);
        const uploaded = await api("/api/admin/upload", { method: "POST", body: data });
        imageUrl = String(uploaded.url ?? "");
      }
      await api(editingId != null ? `/api/admin/products/${editingId}` : "/api/admin/products", {
        method: editingId != null ? "PATCH" : "POST",
        body: JSON.stringify({
          name: form.name,
          price_kes: form.price_kes,
          original_price_kes: form.original_price_kes.trim() === "" ? null : form.original_price_kes,
          short_description: form.short_description,
          image_url: imageUrl,
          category: form.category,
          in_stock: form.in_stock,
          is_active: form.is_active,
          sort_order: form.sort_order,
          available_sizes: form.sizes,
          available_colors: form.colors_text.split(",").map((value) => value.trim()).filter(Boolean),
        }),
      });
      resetForm();
      onChanged();
    } catch (cause: unknown) {
      setFormError(cause instanceof Error ? cause.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const sortDepartments = async () => {
    if (products.length === 0 || sorting) return;
    setSorting(true);
    setFormError(null);
    setSortNote(null);
    try {
      const result = (await api("/api/admin/products/refile", { method: "POST" })) as { updated?: number; kept?: number };
      const updated = Number(result.updated ?? 0);
      const kept = Number(result.kept ?? 0);
      setSortNote(
        updated > 0
          ? `Moved ${updated} product${updated === 1 ? "" : "s"} into a matching department. ${kept} stayed as they were.`
          : "Every product is already in a matching department, or its label could not be matched."
      );
      onChanged();
    } catch (cause: unknown) {
      setFormError(cause instanceof Error ? cause.message : "Could not sort the products");
    } finally {
      setSorting(false);
    }
  };

  const clearCatalog = async () => {
    if (products.length === 0 || clearing) return;
    const ok = confirm(`Delete all ${products.length} products from the shop? Past orders stay. This cannot be undone.`);
    if (!ok) return;
    if (prompt("Type DELETE to remove every product.") !== "DELETE") return;
    setClearing(true);
    setFormError(null);
    try {
      const result = (await api("/api/admin/products", { method: "DELETE", body: JSON.stringify({ confirm: "DELETE" }) })) as {
        deleted?: number;
      };
      if (!result.deleted) throw new Error("No products were removed.");
      resetForm();
      onChanged();
    } catch (cause: unknown) {
      setFormError(cause instanceof Error ? cause.message : "Could not delete the catalog");
    } finally {
      setClearing(false);
    }
  };

  const remove = async (row: ProductRow) => {
    if (!confirm(`Delete “${row.name}”? This removes it from the storefront.`)) return;
    setDeletingId(row.id);
    setFormError(null);
    try {
      await api(`/api/admin/products/${row.id}`, { method: "DELETE" });
      if (editingId === row.id) resetForm();
      onChanged();
    } catch (cause: unknown) {
      setFormError(cause instanceof Error ? cause.message : "Delete failed");
    } finally {
      setDeletingId(null);
    }
  };

  const preview = imageFile ? filePreview : form.image_url.startsWith("https://") ? form.image_url : null;

  return (
    <div>
      <PageTitle
        title="Catalog"
        lede="Every row was pulled through a supplier API, or added by the shop. Price, department, and whether it shows on the shop are yours. "
      />
      <p className="mb-4 rounded-lg border border-forest bg-[#E7F6EE] px-4 py-3 text-[13px] leading-5 text-forest-dark">
        Live catalog. Import adds listings. Editing a price here does not change the supplier price.
      </p>
      <div className="mb-4 flex flex-wrap gap-2">
        <button type="button" onClick={onImport} className="rounded-lg bg-forest px-4 py-2.5 text-sm font-semibold text-white">
          Import products
        </button>
        <button type="button" onClick={onChanged} className="rounded-lg border border-[#E4E7EF] bg-white px-4 py-2.5 text-sm font-semibold">
          Refresh
        </button>
        <button
          type="button"
          disabled={sorting || products.length === 0}
          onClick={() => void sortDepartments()}
          className="rounded-lg border border-[#E4E7EF] bg-white px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
        >
          {sorting ? "Sorting…" : "Sort into departments"}
        </button>
        <button
          type="button"
          disabled={clearing || products.length === 0}
          onClick={() => void clearCatalog()}
          className="rounded-lg border border-[#E10600] bg-white px-4 py-2.5 text-sm font-semibold text-brand disabled:opacity-50"
        >
          {clearing ? "Deleting…" : "Delete all products"}
        </button>
        <button
          type="button"
          onClick={() => {
            setEditingId(null);
            setForm(emptyForm);
            setImageFile(null);
            setFilePreview(null);
            setShowForm(true);
          }}
          className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EF] bg-white px-4 py-2.5 text-sm font-semibold"
        >
          <Plus className="h-4 w-4" /> Add product
        </button>
      </div>
      {sortNote ? <p className="mb-4 rounded-lg border border-forest bg-[#E7F6EE] px-4 py-3 text-sm text-forest-dark">{sortNote}</p> : null}
      {formError ? <p className="mb-4 whitespace-pre-wrap rounded-lg bg-[#FDECEC] px-4 py-3 text-sm text-brand">{formError}</p> : null}
      {showForm ? (
        <form onSubmit={save} className="mb-4 space-y-4 rounded-2xl border border-[#E4E7EF] bg-white p-5 shadow-[0_8px_24px_rgba(20,40,30,0.06)]">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{editingId != null ? "Edit product" : "Add product"}</h2>
            <button type="button" onClick={resetForm} className="text-sm font-semibold text-ink-muted">Close</button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-[13px] font-medium sm:col-span-2">
              Product name
              <input required value={form.name} onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))} className="mt-1.5 w-full rounded-lg border border-[#E4E7EF] px-3 py-3 text-sm outline-none focus:border-forest" />
            </label>
            <label className="block text-[13px] font-medium">
              Price (KSh)
              <input required type="number" min={0} value={form.price_kes} onChange={(event) => setForm((current) => ({ ...current, price_kes: event.target.value }))} className="mt-1.5 w-full rounded-lg border border-[#E4E7EF] px-3 py-3 text-sm outline-none focus:border-forest" />
              {dropshipMarkupNote(form.category, form.price_kes)}
            </label>
            <label className="block text-[13px] font-medium">
              Original price (optional)
              <input type="number" min={0} value={form.original_price_kes} onChange={(event) => setForm((current) => ({ ...current, original_price_kes: event.target.value }))} className="mt-1.5 w-full rounded-lg border border-[#E4E7EF] px-3 py-3 text-sm outline-none focus:border-forest" />
            </label>
            <label className="block text-[13px] font-medium sm:col-span-2">
              Description
              <textarea value={form.short_description} onChange={(event) => setForm((current) => ({ ...current, short_description: event.target.value }))} className="mt-1.5 min-h-20 w-full rounded-lg border border-[#E4E7EF] px-3 py-3 text-sm outline-none focus:border-forest" />
            </label>
            <div className="sm:col-span-2">
              <p className="text-[13px] font-medium">Sizes</p>
              <div className="mt-2 flex flex-wrap gap-3">
                {SIZE_OPTIONS.map((size) => (
                  <label key={size} className="inline-flex items-center gap-2 text-sm font-medium">
                    <input
                      type="checkbox"
                      checked={form.sizes.includes(size)}
                      onChange={(event) =>
                        setForm((current) => ({
                          ...current,
                          sizes: event.target.checked ? [...current.sizes, size] : current.sizes.filter((item) => item !== size),
                        }))
                      }
                    />
                    {size}
                  </label>
                ))}
              </div>
            </div>
            <label className="block text-[13px] font-medium sm:col-span-2">
              Colors, comma-separated
              <input value={form.colors_text} onChange={(event) => setForm((current) => ({ ...current, colors_text: event.target.value }))} className="mt-1.5 w-full rounded-lg border border-[#E4E7EF] px-3 py-3 text-sm outline-none focus:border-forest" />
            </label>
            <div className="sm:col-span-2">
              <p className="text-[13px] font-medium">Image</p>
              {preview ? (
                <div className="relative mt-2 max-w-xs overflow-hidden rounded-lg border border-[#E4E7EF]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={preview} alt="" className="h-36 w-full object-cover" referrerPolicy="no-referrer" />
                  <button
                    type="button"
                    aria-label="Remove image"
                    onClick={() => {
                      setImageFile(null);
                      setFilePreview(null);
                      setForm((current) => ({ ...current, image_url: "" }));
                    }}
                    className="absolute right-2 top-2 rounded-full bg-brand p-1.5 text-white"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              ) : (
                <label className="mt-2 block max-w-xs cursor-pointer rounded-lg border border-dashed border-[#E4E7EF] p-6 text-center text-sm text-ink-muted">
                  <Upload className="mx-auto mb-2 h-6 w-6" />
                  Upload JPG, PNG, GIF, or WebP
                  <input
                    type="file"
                    accept="image/jpeg,image/png,image/gif,image/webp"
                    className="hidden"
                    onChange={(event) => {
                      const file = event.target.files?.[0];
                      event.target.value = "";
                      if (!file) return;
                      setImageFile(file);
                      const reader = new FileReader();
                      reader.onload = () => setFilePreview(String(reader.result ?? ""));
                      reader.readAsDataURL(file);
                    }}
                  />
                </label>
              )}
              <input
                value={form.image_url}
                onChange={(event) => setForm((current) => ({ ...current, image_url: event.target.value }))}
                placeholder="Or paste an https:// image link"
                className="mt-2 w-full rounded-lg border border-[#E4E7EF] px-3 py-3 font-mono text-sm outline-none focus:border-forest"
              />
            </div>
            <label className="block text-[13px] font-medium">
              Department
              <input value={form.category} onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))} className="mt-1.5 w-full rounded-lg border border-[#E4E7EF] px-3 py-3 text-sm outline-none focus:border-forest" />
            </label>
            <label className="block text-[13px] font-medium">
              Sort order
              <input type="number" value={form.sort_order} onChange={(event) => setForm((current) => ({ ...current, sort_order: event.target.value }))} className="mt-1.5 w-full rounded-lg border border-[#E4E7EF] px-3 py-3 text-sm outline-none focus:border-forest" />
            </label>
            <label className="inline-flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={form.in_stock} onChange={(event) => setForm((current) => ({ ...current, in_stock: event.target.checked }))} />
              In stock
            </label>
            <label className="inline-flex items-center gap-2 text-sm font-medium">
              <input type="checkbox" checked={form.is_active} onChange={(event) => setForm((current) => ({ ...current, is_active: event.target.checked }))} />
              Shown on the shop
            </label>
          </div>
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-lg bg-forest px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">
            {editingId != null ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {saving ? "Saving…" : editingId != null ? "Update product" : "Add product"}
          </button>
        </form>
      ) : null}
      <div className="overflow-hidden rounded-2xl border border-[#E4E7EF] bg-white shadow-[0_8px_24px_rgba(20,40,30,0.06)]">
        <div className="overflow-x-auto">
          <table className="min-w-full text-left text-[13px]">
            <thead className="bg-[#F3F7F4] text-ink-muted">
              <tr>
                <th className="px-4 py-3 font-medium">Product</th>
                <th className="px-4 py-3 font-medium">Supplier ID</th>
                <th className="px-4 py-3 font-medium">Department</th>
                <th className="px-4 py-3 font-medium">Price</th>
                <th className="px-4 py-3 font-medium">Shop</th>
                <th className="px-4 py-3 font-medium"> </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td className="px-4 py-8 text-ink-muted" colSpan={6}>Loading the catalog…</td></tr>
              ) : visible.length === 0 ? (
                <tr><td className="px-4 py-8 text-ink-muted" colSpan={6}>No products yet. Import products or add one.</td></tr>
              ) : (
                visible.map((product) => (
                  <tr key={product.id} className="border-t border-[#E4E7EF]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {product.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img src={product.image_url} alt="" className="h-10 w-10 rounded-lg bg-[#E7F6EE] object-cover" referrerPolicy="no-referrer" />
                        ) : (
                          <span className="grid h-10 w-10 place-items-center rounded-lg bg-[#E7F6EE] text-xs font-bold text-forest">AE</span>
                        )}
                        <span className="font-semibold">{product.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">{product.source === "ebay" ? "eBay · " + product.source_product_id : product.source === "aliexpress" ? "AliExpress · " + product.source_product_id : "Own stock"}</td>
                    <td className="px-4 py-3">{product.category}</td>
                    <td className="px-4 py-3">{kes(shopSellingPrice(product))}</td>
                    <td className="px-4 py-3"><Pill tone={product.is_active ? "live" : "paused"}>{product.is_active ? "Live" : "Paused"}</Pill></td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button type="button" onClick={() => startEdit(product)} className="font-semibold text-forest">Edit</button>
                        <button type="button" disabled={deletingId === product.id} onClick={() => void remove(product)} className="inline-flex items-center gap-1 font-semibold text-brand disabled:opacity-50">
                          <Trash2 className="h-3.5 w-3.5" /> Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}

const IMPORT_PAGE_SIZE = 20;

function ImportPanel({ api, onImported, onOpenCatalog }: { api: Api; onImported: () => void; onOpenCatalog: () => void }) {
  const [supplier, setSupplier] = useState("aliexpress");
  const [preview, setPreview] = useState(false);
  const [supplierQuery, setSupplierQuery] = useState("");
  const [department, setDepartment] = useState("");
  const [importing, setImporting] = useState(false);
  const [note, setNote] = useState<string | null>(null);
  const [noteTone, setNoteTone] = useState<"ok" | "bad">("ok");
  const [results, setResults] = useState<PulledProduct[]>([]);
  const [page, setPage] = useState(1);
  const pages = Math.ceil(results.length / IMPORT_PAGE_SIZE);
  const offset = (page - 1) * IMPORT_PAGE_SIZE;
  const visible = results.slice(offset, offset + IMPORT_PAGE_SIZE);

  function goToPage(next: number) {
    setPage(next);
    const heading = document.getElementById("import-results");
    heading?.focus({ preventScroll: true });
    heading?.scrollIntoView({ block: "start" });
  }

  const pull = async (event: React.FormEvent) => {
    event.preventDefault();
    const value = supplierQuery.trim();
    if (value.length < 2) {
      setNoteTone("bad");
      setNote("Enter a keyword or a supplier product link.");
      return;
    }
    setPage(1);
    setResults([]);
    setImporting(true);
    setNote(null);
    try {
      const body = await api("/api/dropship/search", {
        method: "POST",
        body: JSON.stringify({ supplier, query: value, category: department || undefined, pageSize: 30 }),
      });
      const pulled = Number(body.pulled ?? 0);
      const products = (Array.isArray(body.products) ? body.products : []) as PulledProduct[];
      setResults(products);
      setPreview(Boolean(body.preview));
      if (body.preview) {
        setNoteTone("ok");
        setNote("eBay sandbox preview. No products were saved.");
      } else if (pulled > 0) {
        const filed = [...new Set(products.map((product) => product.category).filter(Boolean))];
        setNoteTone("ok");
        setNote(
          `Found ${pulled} product${pulled === 1 ? "" : "s"} in ${filed.join(", ") || department || "the catalog"}. Prices are in KSh.`
        );
        onImported();
      } else {
        setNoteTone("bad");
        setNote(String(body.warning || body.error || "No products were imported."));
      }
    } catch (cause: unknown) {
      setNoteTone("bad");
      setResults([]);
      setNote(cause instanceof Error ? cause.message : "Import failed");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div>
      <PageTitle
        title="Import products"
        lede="Search AliExpress or eBay. Pick a department, or leave Match from supplier and the search is matched to a department already used by the shop. The products are saved in that department."
      />
      <form onSubmit={pull} className="flex flex-col items-stretch gap-3 xl:flex-row xl:items-end">
        <label className="block text-[13px] font-medium">Supplier
          <select disabled={importing} value={supplier} onChange={event=>{setSupplier(event.target.value);setResults([]);setNote(null);setPreview(false);}}
            className="mt-1.5 block w-full rounded-lg border border-[#E4E7EF] bg-white px-3 py-3 text-sm xl:w-36">
            <option value="aliexpress">AliExpress</option>
            <option value="ebay">eBay US</option>
          </select>
        </label>
        <label className="block min-w-0 flex-1 text-[13px] font-medium">
          {supplier === "ebay" ? "Keyword, item number or eBay link" : "Keyword or AliExpress link"}
          <input
            disabled={importing}
            value={supplierQuery}
            onChange={(event) => setSupplierQuery(event.target.value)}
            placeholder={supplier === "ebay" ? "TVs, or paste an ebay.com/itm link" : "TVs, phones, or a product link"}
            className="mt-1.5 w-full rounded-lg border border-[#E4E7EF] bg-white px-3 py-3 text-sm outline-none focus:border-forest"
          />
        </label>
        <label className="block w-full text-[13px] font-medium sm:w-80">
          Department
          <select
            disabled={importing}
            size={8}
            value={department}
            onChange={(event) => setDepartment(event.target.value)}
            className="mt-1.5 h-40 w-full overflow-y-auto rounded-lg border border-[#E4E7EF] bg-white px-2 py-1 text-sm outline-none focus:border-forest"
          >
            <option value="">Match from supplier</option>
            {SHOP_DEPARTMENTS.map((item) => (
              <option key={item.id} value={item.id}>
                {item.title}
              </option>
            ))}
          </select>
        </label>
        <button type="submit" disabled={importing} className="rounded-lg bg-forest px-4 py-3 text-sm font-semibold text-white disabled:opacity-60">
          {importing ? "Pulling…" : supplier === "ebay" ? "Pull from eBay" : "Pull from AliExpress"}
        </button>
      </form>
      {note ? (
        <p className={`mt-4 rounded-lg border px-4 py-3 text-[13px] ${noteTone === "ok" ? "border-forest bg-[#E7F6EE] text-forest-dark" : "border-[#E10600] bg-[#FDECEC] text-brand"}`}>
          {note}
        </p>
      ) : null}
      {results.length > 0 ? (
        <section aria-label="Imported products" className="mt-5 overflow-hidden rounded-xl border border-[#E4E7EF] bg-white">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b px-4 py-3">
            <h2 id="import-results" tabIndex={-1} className="scroll-mt-24 text-base font-semibold">{preview ? "Sandbox preview" : "Imported products"}</h2>
            <span aria-live="polite" className="text-sm text-ink-muted">
              Showing {offset + 1}–{offset + visible.length} of {results.length}
            </span>
          </div>
          <ol start={offset + 1} className="divide-y divide-[#E4E7EF]">
            {visible.map((product, index) => (
              <li key={product.id} className="flex items-start gap-3 px-3 py-4 hover:bg-[#F8FBF9] sm:items-center sm:px-4">
                <span className="hidden w-7 shrink-0 text-sm tabular-nums text-ink-muted sm:block">{offset + index + 1}</span>
                {product.image ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={product.image} alt="" loading="lazy" className="size-14 shrink-0 rounded-lg border object-contain" referrerPolicy="no-referrer" />
                ) : (
                  <span className="grid size-14 shrink-0 place-items-center rounded-lg bg-[#E7F6EE] text-sm font-bold text-forest">AE</span>
                )}
                <div className="flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:gap-5">
                  <div className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                    <h3 className="text-sm font-semibold leading-5">{product.name}</h3>
                    <p className="mt-1 text-xs text-ink-muted">{product.category}</p>
                  </div>
                  <div className="flex flex-wrap items-baseline gap-2 sm:block sm:text-right">
                    <p className="text-sm font-bold tabular-nums">{kes(product.price)}</p>
                    {product.originalPrice != null && product.originalPrice > product.price && (
                      <del className="text-xs text-ink-muted">{kes(product.originalPrice)}</del>
                    )}
                  </div>
                  <div className="self-start sm:self-center"><Pill tone="live">{preview ? "Preview" : "In catalog"}</Pill></div>
                </div>
              </li>
            ))}
          </ol>
          {pages > 1 && (
            <nav aria-label="Import results pages" className="flex flex-wrap items-center justify-center gap-2 border-t p-3 text-sm sm:justify-end">
              <button type="button" disabled={page === 1} onClick={() => goToPage(page - 1)} className="min-h-11 rounded-lg border px-3 font-semibold disabled:opacity-40">Previous</button>
              <span className="tabular-nums" aria-live="polite">Page {page} of {pages}</span>
              <button type="button" disabled={page === pages} onClick={() => goToPage(page + 1)} className="min-h-11 rounded-lg bg-forest px-4 font-semibold text-white disabled:opacity-40">Next</button>
            </nav>
          )}
          <button type="button" onClick={onOpenCatalog} className="min-h-11 w-full border-t text-sm font-semibold text-forest hover:bg-mint">
            Open catalog
          </button>
        </section>
      ) : null}
    </div>
  );
}
