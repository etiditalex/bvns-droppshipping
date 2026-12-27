"use client";

import { useCallback, useEffect, useState } from "react";
import { activeAdminSession, beginAdminSession, idleKey, watchAdminActivity } from "./idle-session";
import Link from "next/link";
import Image from "next/image";
import type { Session } from "@supabase/supabase-js";
import "./desk.css";
import login from "./AdminLogin.module.css";
import { Eye, EyeOff } from "lucide-react";
import { DashboardStats } from "./DashboardStats";
import { OrderFigures, OrderBreakdown } from "./OrderBreakdown";
import {display} from "@/lib/money";
import StorefrontManager from "./StorefrontManager";
import Pricing from "./Pricing";
import EmailCampaigns from "./EmailCampaigns";
import SiteActivity from "./SiteActivity";
import { Mail, Percent, Activity, Globe, Bell, Menu, LogOut, ChevronRight, Store, Truck, Download, ExternalLink, LayoutGrid, Package, Pencil, Plus, RefreshCw, Search, ShoppingBag, Trash2, Upload, X } from "lucide-react";
import { ADMIN_AUTH_STORAGE_KEY, browserClient } from "@/lib/supabase/browser";
import { FULFILMENT_STATUSES } from "@/lib/fulfilment";
import { shopSellingPrice } from "@/lib/dropship/catalog";
import { SHOP_DEPARTMENTS } from "@/lib/dropship/shop-search";

type ProductRow = {
  id: number;
  name: string;
  shop_price: number;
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
  supplier_unit_cost_kes?: number | null;
  quantity: number;
  size: string | null;
  color: string | null;
  image: string;
  source: string;
  source_product_id: string | null;
  source_url: string | null;
};

export type OrderRow = {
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
  shipping_kes: number;
  total_kes: number;
  currency?:string;
  charge_subunit?:number;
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

type View = "storefront" | "campaigns" | "pricing" | "activity" | "ip" | "overview" | "orders" | "fulfilment" | "catalog" | "import";
type Api = (path: string, init?: RequestInit) => Promise<Record<string, unknown>>;

const NAV: { id: Exclude<View, "fulfilment">; label: string; icon: typeof LayoutGrid }[] = [
  { id: "overview", label: "Overview", icon: LayoutGrid },
  { id: "campaigns", label: "Email Campaigns", icon: Mail },
  { id: "activity", label: "Site Activity", icon: Activity },
  { id: "ip", label: "IP", icon: Globe },
  { id: "orders", label: "Orders", icon: ShoppingBag },
  { id: "catalog", label: "Catalog", icon: Package },
  { id:"storefront", label:"Storefront Manager", icon:Store },
  { id: "pricing", label: "Pricing & Profit", icon: Percent },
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
      src="/brand/bvns-logo.webp"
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
  const [hint, setHint] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    let stop: (() => void) | undefined;
    let expiring = false;
    let stored = false;
    try {
      stored = !!localStorage.getItem(ADMIN_AUTH_STORAGE_KEY);
    } catch {
      stored = false;
    }
    if (!stored) setChecking(false);
    // A saved session can take a moment to restore. Don't flash the login form.
    const ready = window.setTimeout(() => setChecking(false), stored ? 8000 : 0);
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
    const { data } = supabase.auth.onAuthStateChange((event, next) => {
      stop?.();
      stop = undefined;
      setChecking(false);
      if (!next) {
        setSession(null);
        setDenied(null);
        return;
      }
      if (!activeAdminSession(next.access_token)) {
        // setSession emits SIGNED_IN; start the idle window instead of treating
        // a just-verified login as already expired.
        if (event === "SIGNED_IN") {
          try {
            beginAdminSession(next.access_token);
          } catch {
            expire();
            return;
          }
        } else {
          expire();
          return;
        }
      }
      setTimedOut(false);
      setHint(null);
      setSession(next);
      stop = watchAdminActivity(next.access_token, expire);
    });
    return () => {
      window.clearTimeout(ready);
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
      const res = await fetch(path, { ...init, headers, cache: "no-store", credentials: "same-origin" });
      const json = (await res.json().catch(() => ({}))) as Record<string, unknown>;
      if (res.status === 401 && json.reauthenticate) {
        setHint("Sign in again to verify your admin session.");
        await supabase.auth.signOut({ scope: "local" });
      }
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

  if (checking && !session) {
    return (
      <main className="grid min-h-dvh place-items-center bg-white px-6">
        <p className="text-sm text-[#56635e]">Loading admin…</p>
      </main>
    );
  }

  if (!session)
    return (
      <SignInScreen
        note={
          timedOut
            ? "Signed out after 5 minutes of inactivity. Sign in again to continue."
            : hint ?? undefined
        }
      />
    );

  return (
    <Desk
      email={session.user.email ?? "Shop admin"}
      api={api}
      denied={denied}
      onSignOut={async () => {
        setDenied(null);
        try {
          localStorage.removeItem(idleKey(session.access_token));
        } catch {
          /* ignore a malformed leftover token */
        }
        await supabase.auth.signOut();
      }}
    />
  );
}

function SignInScreen({ note, busy = false, disabled = false }: { note?: string; busy?: boolean; disabled?: boolean }) {
  const supabase = browserClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [help, setHelp] = useState(false);
  const [resent, setResent] = useState(false);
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
        setPassword("");
        setHelp(false);
        setShowPassword(false);
        setResent(false);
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
      try {
        beginAdminSession(json.access_token);
      } catch {
        /* setSession below stamps the idle key from the live token */
      }
      const { data: started, error: sessionError } = await supabase.auth.setSession({
        access_token: json.access_token,
        refresh_token: json.refresh_token,
      });
      if (started.session) {
        try {
          beginAdminSession(started.session.access_token);
        } catch {
          setError("Session expired. Sign in again.");
          return;
        }
      }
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
      const res = await fetch("/api/admin/sign-in/resend", { headers:{"Content-Type":"application/json"}, method: "POST" });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) {
        setError(json.error ?? "The sign-in email could not be sent.");
        if (res.status === 401) setStep("password");
      } else {
        setCode("");
        setResent(true);
      }
    } catch {
      setError("The sign-in email could not be sent.");
    } finally {
      setWorking(false);
    }
  };

  const verify = step === "code";
  return (
    <main className={login.stage}>
      <div className={login.card}>
        <form onSubmit={submit} className={login.form}>
          <h1>{verify ? "Verify your email" : "Login"}</h1>
          <p className={login.intro} role="status">
            {disabled ? "Admin sign-in is unavailable. Please contact your administrator."
              : verify ? (resent ? "A new code was sent. It expires in 10 minutes." : "Enter the six-digit code sent to your email. It expires in 10 minutes.")
              : note ?? <>Enter your email address and password<br /> to access your BVNS admin account.</>}
          </p>
          <div className={login.field}>
            <div className={login.row}>
              <label htmlFor="admin-email">Email address</label>
              {verify && <button type="button" disabled={working} onClick={() => {
                setStep("password");
                setError(null);
                setCode("");
              }}>Change email</button>}
            </div>
            <input id="admin-email" name="email" type="email" autoComplete="username"
              placeholder="Enter email address" required disabled={disabled}
              readOnly={verify || working} value={email} onChange={event => setEmail(event.target.value)} />
          </div>
          {verify ? (
            <div className={login.field} key="code">
              <div className={login.row}>
                <label htmlFor="admin-code">Verification code</label>
                <button type="button" onClick={() => void resend()} disabled={working}>Send a new code</button>
              </div>
              <input id="admin-code" inputMode="numeric" name="verification-code" autoComplete="one-time-code"
                pattern="[0-9]{6}" placeholder="6-digit code" required autoFocus
                disabled={disabled} readOnly={working} value={code}
                onChange={event => setCode(event.target.value.replace(/\D/g, "").slice(0, 6))} />
            </div>
          ) : (
            <div className={login.field} key="password">
              <div className={login.row}>
                <label htmlFor="admin-password">Password</label>
                <button type="button" aria-expanded={help} aria-controls="admin-help"
                  onClick={() => setHelp(!help)}>Forgot password?</button>
              </div>
              <div className={login.code}>
                <input id="admin-password" name="password" type={showPassword ? "text" : "password"}
                  placeholder="Password" autoComplete="current-password" required
                  disabled={disabled} readOnly={working} value={password} onChange={event => setPassword(event.target.value)} />
                <button className={login.eye} type="button" aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword(!showPassword)}>
                  {showPassword ? <Eye size={18} /> : <EyeOff size={18} />}
                </button>
              </div>
              <p id="admin-help" hidden={!help} className="mt-3 text-sm">
                Contact your BVNS administrator to reset your password. Never share your password or verification code.
              </p>
            </div>
          )}
          {error && <p role="alert" className={login.error}>{error}</p>}
          <button type="submit" className={login.action} disabled={disabled || working || busy}>
            {busy ? "Checking session..." : working ? (verify ? "Checking..." : "Signing in...") : verify ? "Confirm code" : "Login Now"}
          </button>
          <p className={login.switch}><Link href="/">Back to store</Link></p>
          <p className={login.policy}>BVNS Kenya &middot; Admin access only</p>
        </form>
        <div className={login.photo} aria-hidden="true" />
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
  const [asOf, setAsOf] = useState(() => Date.now());
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [totals, setTotals] = useState({total:0,aliexpress:0,ebay:0,today:0});
  const [source,setSource]=useState("all");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [orderFilter, setOrderFilter] = useState("paid");
  const [selectedId, setSelectedId] = useState<number | null>(null);
  const [reloadKey, setReloadKey] = useState(0);
  const [supplierReady, setSupplierReady] = useState<{
    aliexpress: boolean;
    ebay: boolean;
    ebayMode: string;
  } | null>(null);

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
    Promise.all([api("/api/admin/orders"), api("/api/admin/products?summary=1")])
      .then(([orderJson, productJson]) => {
        if (cancelled) return;
        setAsOf(Date.now());
        setOrders((orderJson.orders as OrderRow[]) ?? []);
        setTotals(productJson as typeof totals);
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

  const refresh = () => {
    setLoading(true);
    setReloadKey((key) => key + 1);
  };
  const needle = query.trim().toLowerCase();
  const selected = orders.find((order) => order.id === selectedId) ?? null;
  const activeNav = view === "fulfilment" ? "orders" : view;

  const openOrders = () => {
    setSelectedId(null);
    setView("orders");
  };

  const [collapsed, setCollapsed] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [account, setAccount] = useState(false);
  const [orderSearch, setOrderSearch] = useState("");
  const awaiting = orders.filter(
    (o) => o.status === "paid" && ["new", "ordered"].includes(o.fulfilment_status),
  );
  const review = orders.filter((o) => o.status === "review").length;
  const supplierCount = totals.aliexpress + totals.ebay;
  const initials = email.slice(0, 2).toUpperCase() || "BV";
  function navigate(id: View) {
    setMobile(false);
    setAccount(false);
    if (id === "orders") openOrders();
    else setView(id);
    window.scrollTo(0, 0);
  }
  function queue(filter: string) {
    setQuery("");
    setOrderFilter(filter);
    navigate("orders");
  }
  const open = (id: number) => {
    setSelectedId(id);
    navigate("fulfilment");
  };
  return (
    <div
      className={"desk" + (collapsed ? " narrow" : "") + (mobile ? " expanded" : "")}
      onKeyDown={(e) => {
        if (e.key === "Escape") {
          setMobile(false);
          setAccount(false);
        }
      }}
    >
      {mobile && (
        <button className="desk-shade" aria-label="Close navigation" onClick={() => setMobile(false)} />
      )}
      <aside className="desk-side">
        <div className="desk-brand">
          <Logo />
          <button aria-label="Close menu" onClick={() => setMobile(false)}>
            <X size={20} />
          </button>
        </div>
        <nav aria-label="Management">
          <small>Dashboard</small>
          {NAV.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              aria-current={activeNav === id ? "page" : undefined}
              onClick={() => {
                if (id === "orders" && orderFilter === "awaiting") setOrderFilter("paid");
                if(id==="catalog")setSource("all");
                navigate(id);
              }}
            >
              <Icon size={18} />
              {id === "overview" ? "Ecommerce" : label}
              {id === "orders" && orders.length > 0 && <b>{orders.length}</b>}
            </button>
          ))}
          <small>Order management</small>
          <button onClick={() => queue("awaiting")}>
            <Truck size={18} />
            Fulfilment<b>{awaiting.length}</b>
          </button>
          <button onClick={() => queue("review")}>
            <Bell size={18} />
            Needs review<b>{review}</b>
          </button>
          <a href="/" target="_blank" rel="noreferrer">
            <Store size={18} />
            View store
            <ExternalLink size={14} />
          </a>
        </nav>
        <div className="desk-sources">
          <small>Suppliers</small>
          {supplierReady ? (
            <>
              {[
                ["AliExpress", supplierReady.aliexpress ? "Configured" : "Not configured"],
                ["eBay", supplierReady.ebay ? supplierReady.ebayMode : "Not configured"],
              ].map(([name, state]) => (
                <p key={name}>
                  <i className={state === "Not configured" ? "offline" : ""} />
                  {name}
                  <span>{state}</span>
                </p>
              ))}
            </>
          ) : (
            <p>Checking suppliers...</p>
          )}
          <button onClick={() => {setQuery("");setSource("suppliers");navigate("catalog")}}>
            {supplierCount.toLocaleString("en-KE")} supplier listings <span>+{totals.today} today</span>
          </button>
        </div>
        <div className="desk-user">
          <span className="desk-avatar">{initials}</span>
          <div>
            <strong>Shop admin</strong>
            <p title={email}>{email}</p>
          </div>
          <button aria-label="Sign out" title="Sign out" onClick={() => void onSignOut()}>
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <div className="desk-body">
        <header className="desk-top">
          <button
            aria-label="Toggle navigation"
            onClick={() =>
              window.matchMedia("(max-width: 900px)").matches ? setMobile(!mobile) : setCollapsed(!collapsed)
            }
          >
            <Menu size={22} />
          </button>
          <label className="desk-search">
            <Search size={18} />
            <input
              type="search"
              aria-label="Search current section"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={view === "catalog" ? "Search products or supplier IDs" : "Search orders..."}
              onKeyDown={(e) => {
                if (e.key === "Enter" && view !== "catalog") {
                  setOrderFilter("all");
                  navigate("orders");
                }
              }}
            />
          </label>
          <button title="Refresh dashboard" aria-label="Refresh dashboard" onClick={refresh}>
            <RefreshCw size={17} className={loading ? "animate-spin" : ""} />
          </button>
          <button
            className="desk-bell"
            title="Orders needing review"
            aria-label={"Orders needing review " + review}
            onClick={() => queue("review")}
          >
            <Bell size={19} />
            {review > 0 && <b>{review}</b>}
          </button>
          <span className="desk-region">KE &middot; KSh</span>
          <button
            aria-label="Admin account"
            aria-expanded={account}
            className="desk-avatar"
            onClick={() => setAccount(!account)}
          >
            {initials}
          </button>
          {account && (
            <div className="desk-pop">
              <p>{email}</p>
              <button onClick={() => void onSignOut()}>
                <LogOut size={16} />
                Sign out
              </button>
            </div>
          )}
        </header>
        <main className="desk-main">
          {denied ? (
            <p className="mb-4 rounded-lg border border-[#E10600] bg-[#FDECEC] px-4 py-3 text-sm text-brand">
              {denied} Add this email to BVNS_ADMIN_EMAILS on the server, or sign in with an admin account.
            </p>
          ) : null}
          {error ? (
            <p className="mb-4 rounded-lg border border-[#E10600] bg-[#FDECEC] px-4 py-3 text-sm text-brand">
              {error}
            </p>
          ) : null}
          {view === "campaigns" && !denied && <EmailCampaigns api={api} key={reloadKey} />}
          {view === "storefront" && !denied && <StorefrontManager api={api} key={reloadKey}/>}
          {view === "pricing" && !denied && <Pricing api={api} count={supplierCount} key={reloadKey} />}
          {(view==="activity"||view==="ip")&&!denied&&<SiteActivity key={view+reloadKey} api={api} ip={view==="ip"} />}
          {view === "overview" ? (
            <>
              <h1 className="desk-title">Ecommerce Dashboard</h1>
              {orders.length >= 200 && (
                <p className="mb-4 text-sm text-gray-600">Based on the latest 200 orders.</p>
              )}
              <DashboardStats
                asOf={asOf}
                orders={orders}
                loading={loading}
                awaiting={awaiting}
                onQueue={() => queue("awaiting")}
              />
              <OrderTable
                key={needle}
                orders={orders.filter(
                  (o) => matches(o, needle) && matches(o, orderSearch.trim().toLowerCase()),
                )}
                loading={loading}
                onOpen={open}
                search={orderSearch}
                onSearch={setOrderSearch}
              />
            </>
          ) : null}
          {view === "orders" ? (
            <Orders
              orders={orders}
              loading={loading}
              filter={orderFilter}
              query={needle}
              onFilter={setOrderFilter}
              onRefresh={refresh}
              onOpen={open}
            />
          ) : null}
          {view === "fulfilment" && selected ? (
            <Fulfilment
              key={JSON.stringify([
                selected.id,
                selected.fulfilment_status,
                selected.supplier_order_ref,
                selected.admin_note,
              ])}
              order={selected}
              api={api}
              onSaved={(next) =>
                setOrders((current) =>
                  current.map((order) => (order.id === next.id ? { ...order, ...next } : order)),
                )
              }
            />
          ) : null}
          {view === "fulfilment" && !selected ? (
            <p className="text-sm text-ink-muted">Choose an order from the list.</p>
          ) : null}
          {view === "catalog" ? (
            <Catalog
              totals={totals} source={source} setSource={setSource} revision={reloadKey}
              query={needle}
              api={api}
              onChanged={refresh}
              onImport={() => setView("import")}
            />
          ) : null}
          {view === "import" ? (
            <ImportPanel api={api} onImported={refresh} onOpenCatalog={() => setView("catalog")} />
          ) : null}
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

function matches(o: OrderRow, q: string) {
  return (
    !q ||
    [o.reference, o.customer_name, o.email, o.phone, o.delivery_town, o.supplier_order_ref]
      .join(" ")
      .toLowerCase()
      .includes(q)
  );
}
function OrderTable({
  orders,
  loading,
  onOpen,
  search,
  onSearch,
}: {
  orders: OrderRow[];
  loading: boolean;
  onOpen: (id: number) => void;
  search?: string;
  onSearch?: (s: string) => void;
}) {
  const [index, setIndex] = useState(0);
  const pages = Math.max(1, Math.ceil(orders.length / 10)),
    page = Math.min(index, pages - 1);
  return (
    <section className="desk-card desk-orders">
      {onSearch && (
        <div className="desk-row">
          <h2>
            <ShoppingBag size={20} />
            All Orders
          </h2>
          <label className="desk-search">
            <Search size={16} />
            <input
              type="search"
              placeholder="Search orders..."
              aria-label="Filter orders table"
              value={search}
              onChange={(e) => {
                setIndex(0);
                onSearch(e.target.value);
              }}
            />
          </label>
        </div>
      )}
      <div className="overflow-x-auto">
        <table>
          <thead>
            <tr>
              {["Order ID", "Customer", "Date", "Amount", "Supplier cost (est.)", "Gross profit (est.)", "Payment", "Status", "Actions"].map((h) => (
                <th key={h}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {loading || !orders.length ? (
              <tr>
                <td colSpan={9} className="text-center text-gray-500">
                  {loading ? "Loading orders..." : "No matching orders."}
                </td>
              </tr>
            ) : (
              orders.slice(page * 10, page * 10 + 10).map((o) => (
                <tr key={o.id} onClick={() => onOpen(o.id)}>
                  <td>
                    <button title={o.reference}>#{shortRef(o.reference)}</button>
                  </td>
                  <td>
                    <div className="desk-person">
                      <span>{o.customer_name?.slice(0, 1).toUpperCase()}</span>
                      <div>
                        {o.customer_name}
                        <small>{o.delivery_town}</small>
                      </div>
                    </div>
                  </td>
                  <td>
                    {new Date(o.created_at).toLocaleDateString("en-KE", {
                      timeZone: "Africa/Nairobi",
                      day: "numeric",
                      month: "short",
                      year: "numeric",
                    })}
                  </td>
                  <td>{kes(o.total_kes)}{o.currency==="USD"&&o.charge_subunit&&<small className="block">{display(o.charge_subunit,"USD")}</small>}</td>
                  <OrderFigures order={o} />
                  <td>
                    <span className={"pay " + o.status}>{PAYMENT_LABEL[o.status]}</span>
                  </td>
                  <td>
                    <Pill tone={o.fulfilment_status}>{o.fulfilment_status}</Pill>
                  </td>
                  <td>
                    <button aria-label={"Open order " + shortRef(o.reference)}>
                      <ChevronRight size={18} />
                    </button>
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
      {pages > 1 && (
        <footer>
          <button disabled={!page} onClick={() => setIndex(page - 1)}>
            Previous
          </button>
          {page + 1} / {pages}
          <button disabled={page === pages - 1} onClick={() => setIndex(page + 1)}>
            Next
          </button>
        </footer>
      )}
    </section>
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
    ["awaiting", "Awaiting fulfilment"],
    ["review", "Needs review"],
    ["pending", "Pending"],
    ["failed", "Failed"],
    ["all", "All"],
  ] as const;
  const visible = orders.filter((order) => {
    if (filter === "awaiting")
      return (
        order.status === "paid" &&
        ["new", "ordered"].includes(order.fulfilment_status) &&
        matches(order, query)
      );
    if (filter !== "all" && order.status !== filter) return false;
    if (!query) return true;
    return `${order.reference} ${order.customer_name} ${order.delivery_town} ${order.email} ${order.phone}`
      .toLowerCase()
      .includes(query);
  });

  return (
    <div>
      <PageTitle
        title="Orders"
        lede="Paid orders are ready to buy from suppliers. Check review orders before fulfilment. Pending has not been paid."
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
        <button
          type="button"
          onClick={onRefresh}
          className="inline-flex items-center gap-1 rounded-lg border border-[#E4E7EF] bg-white px-4 py-2.5 text-sm font-semibold"
        >
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>
      <OrderTable key={filter + query} orders={visible} loading={loading} onOpen={onOpen} />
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
      <PageTitle title={shortRef(order.reference)} lede="Check payment and supplier costs before placing the supplier order." />
      <OrderBreakdown order={order} />
      <div className="grid gap-4 xl:grid-cols-[minmax(0,3fr)_minmax(280px,2fr)]">
        <section className="rounded-2xl border border-[#E4E7EF] bg-white p-5 shadow-[0_8px_24px_rgba(20,40,30,0.06)]">
          <div className="flex gap-2">
            <Pill tone={order.status}>{PAYMENT_LABEL[order.status]}</Pill>
            <Pill tone={order.fulfilment_status}>{order.fulfilment_status}</Pill>
          </div>
          <p className="mt-4 text-[28px] font-bold leading-8">{kes(order.total_kes)}</p>
          {order.currency==="USD"&&order.charge_subunit&&<p>{order.reference.startsWith("bvns-pp-")?"PayPal":"Paystack"} checkout {display(order.charge_subunit,"USD")}</p>}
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
              {order.reference.startsWith("bvns-pp-")?"PayPal payment requires verification. Sandbox payments must not be fulfilled.":"Check the Paystack amount."} Check the transaction before fulfilling.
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

function Catalog({ totals, source,setSource,revision,
  query,
  api,
  onChanged,
  onImport,
}: {
  totals:{total:number;aliexpress:number;ebay:number;today:number}; source:string;setSource:(s:string)=>void;revision:number;
  query: string;
  api: Api;
  onChanged: () => void;
  onImport: () => void;
}) {
  const [supplierEdit, setSupplierEdit] = useState(false);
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


  const [cursor,setCursor]=useState({key:"",page:1});
  const [result,setResult]=useState<{key:string;products:ProductRow[];total:number;error?:string}>();
  const key=JSON.stringify([query,source]);
  const page=cursor.key===key?cursor.page:1;
  const request=JSON.stringify([key,page,revision]);
  useEffect(()=>{
   const controller=new AbortController();
   const timer=setTimeout(async()=>{
    try{
     const params=new URLSearchParams({page:String(page),source,q:query});
     const data=await api("/api/admin/products?"+params,{signal:controller.signal});
     if(controller.signal.aborted)return;
     const total=Number(data.total);
     const last=Math.max(1,Math.ceil(total/50));
     if(page>last){setCursor({key,page:last});return}
     setResult({key:request,total,products:data.products as ProductRow[]});
    }catch(e){if(!controller.signal.aborted)setResult({key:request,total:0,products:[],error:e instanceof Error?e.message:"Could not load products."})}
   },query?250:0);
   return ()=>{clearTimeout(timer);controller.abort()};
  },[api,page,source,query,request,key]);
  const loading=result?.key!==request;
  const visible=loading?[]:result.products;
  const matchesCount=loading?0:result.total;
  const pages=Math.max(1,Math.ceil(matchesCount/50));
  const pager=<div className="my-4 flex flex-wrap items-center gap-3 text-sm">
  <span className="mr-auto">{loading?"Loading...":matchesCount.toLocaleString("en-KE")+" listings"}</span>
  <button disabled={loading||page<=1} onClick={()=>setCursor({key,page:page-1})} className="disabled:opacity-40">Previous</button>
  <form key={request+pages} onSubmit={e=>{e.preventDefault();const value=Number(new FormData(e.currentTarget).get("page"));if(value>=1&&value<=pages)setCursor({key,page:value})}}>
  <label>Page <input className="w-20 rounded border p-1" aria-label="Catalog page" name="page" type="number" min={1} max={pages} defaultValue={page} disabled={loading}/> of {pages}</label> <button disabled={loading}>Go</button></form>
  <button className="disabled:opacity-40" disabled={loading||page>=pages} onClick={()=>setCursor({key,page:page+1})}>Next</button></div>;
  const resetForm = () => {
    setEditingId(null);
    setForm(emptyForm);
    setImageFile(null);
    setFilePreview(null);
    setShowForm(false);
  };

  const startEdit = (row: ProductRow) => {
    setShowForm(true);
    setSupplierEdit(row.source === "ebay" || row.source === "aliexpress");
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
    if (totals.total === 0 || sorting) return;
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
    if (totals.total === 0 || clearing) return;
    const ok = confirm(`Delete all ${totals.total} products from the shop? Past orders stay. This cannot be undone.`);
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
      <div className="mb-4 flex flex-wrap gap-2">
        {Object.entries({
          all: ["All", totals.total],
          suppliers: ["Suppliers", totals.aliexpress + totals.ebay],
          aliexpress: ["AliExpress", totals.aliexpress],
          ebay: ["eBay", totals.ebay],
          catalog: ["Manual", totals.total - totals.aliexpress - totals.ebay],
        }).map(([id, [label, count]]) => (
          <button
            key={id}
            aria-pressed={source === id}
            onClick={() => setSource(id)}
            className={
              source === id ? "rounded-lg bg-[#604bf3] px-4 py-2 text-white" : "rounded-lg bg-white px-4 py-2"
            }
          >
            {label} · {count.toLocaleString("en-KE")}
          </button>
        ))}
      </div>
      {!loading && result.error && <p role="alert">{result.error}</p>}
      {pager}
      <p className="mb-4 rounded-lg border border-forest bg-[#E7F6EE] px-4 py-3 text-[13px] leading-5 text-forest-dark">
        Live catalog. Import adds listings. Editing a price here does not change the supplier price.
      </p>
      <div className="mb-4 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={onImport}
          className="rounded-lg bg-forest px-4 py-2.5 text-sm font-semibold text-white"
        >
          Import products
        </button>
        <button
          type="button"
          onClick={onChanged}
          className="rounded-lg border border-[#E4E7EF] bg-white px-4 py-2.5 text-sm font-semibold"
        >
          Refresh
        </button>
        <button
          type="button"
          disabled={sorting || totals.total === 0}
          onClick={() => void sortDepartments()}
          className="rounded-lg border border-[#E4E7EF] bg-white px-4 py-2.5 text-sm font-semibold disabled:opacity-50"
        >
          {sorting ? "Sorting…" : "Sort into departments"}
        </button>
        <button
          type="button"
          disabled={clearing || totals.total === 0}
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
      {sortNote ? (
        <p className="mb-4 rounded-lg border border-forest bg-[#E7F6EE] px-4 py-3 text-sm text-forest-dark">
          {sortNote}
        </p>
      ) : null}
      {formError ? (
        <p className="mb-4 whitespace-pre-wrap rounded-lg bg-[#FDECEC] px-4 py-3 text-sm text-brand">
          {formError}
        </p>
      ) : null}
      {showForm ? (
        <form
          onSubmit={save}
          className="mb-4 space-y-4 rounded-2xl border border-[#E4E7EF] bg-white p-5 shadow-[0_8px_24px_rgba(20,40,30,0.06)]"
        >
          <div className="flex items-center justify-between">
            <h2 className="text-base font-semibold">{editingId != null ? "Edit product" : "Add product"}</h2>
            <button type="button" onClick={resetForm} className="text-sm font-semibold text-ink-muted">
              Close
            </button>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-[13px] font-medium sm:col-span-2">
              Product name
              <input
                required
                value={form.name}
                onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                className="mt-1.5 w-full rounded-lg border border-[#E4E7EF] px-3 py-3 text-sm outline-none focus:border-forest"
              />
            </label>
            <label className="block text-[13px] font-medium">
              {editingId && supplierEdit ? "Supplier cost (KSh)" : "Price (KSh)"}
              <input
                required
                type="number"
                min={0}
                value={form.price_kes}
                onChange={(event) => setForm((current) => ({ ...current, price_kes: event.target.value }))}
                className="mt-1.5 w-full rounded-lg border border-[#E4E7EF] px-3 py-3 text-sm outline-none focus:border-forest"
              />
              {editingId && supplierEdit && <small>Pricing &amp; Profit determines the selling price.</small>}
            </label>
            <label className="block text-[13px] font-medium">
              Original price (optional)
              <input
                type="number"
                min={0}
                value={form.original_price_kes}
                onChange={(event) =>
                  setForm((current) => ({ ...current, original_price_kes: event.target.value }))
                }
                className="mt-1.5 w-full rounded-lg border border-[#E4E7EF] px-3 py-3 text-sm outline-none focus:border-forest"
              />
            </label>
            <label className="block text-[13px] font-medium sm:col-span-2">
              Description
              <textarea
                value={form.short_description}
                onChange={(event) =>
                  setForm((current) => ({ ...current, short_description: event.target.value }))
                }
                className="mt-1.5 min-h-20 w-full rounded-lg border border-[#E4E7EF] px-3 py-3 text-sm outline-none focus:border-forest"
              />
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
                          sizes: event.target.checked
                            ? [...current.sizes, size]
                            : current.sizes.filter((item) => item !== size),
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
              <input
                value={form.colors_text}
                onChange={(event) => setForm((current) => ({ ...current, colors_text: event.target.value }))}
                className="mt-1.5 w-full rounded-lg border border-[#E4E7EF] px-3 py-3 text-sm outline-none focus:border-forest"
              />
            </label>
            <div className="sm:col-span-2">
              <p className="text-[13px] font-medium">Image</p>
              {preview ? (
                <div className="relative mt-2 max-w-xs overflow-hidden rounded-lg border border-[#E4E7EF]">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={preview}
                    alt=""
                    className="h-36 w-full object-cover"
                    referrerPolicy="no-referrer"
                  />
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
              <input
                value={form.category}
                onChange={(event) => setForm((current) => ({ ...current, category: event.target.value }))}
                className="mt-1.5 w-full rounded-lg border border-[#E4E7EF] px-3 py-3 text-sm outline-none focus:border-forest"
              />
            </label>
            <label className="block text-[13px] font-medium">
              Sort order
              <input
                type="number"
                value={form.sort_order}
                onChange={(event) => setForm((current) => ({ ...current, sort_order: event.target.value }))}
                className="mt-1.5 w-full rounded-lg border border-[#E4E7EF] px-3 py-3 text-sm outline-none focus:border-forest"
              />
            </label>
            <label className="inline-flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={form.in_stock}
                onChange={(event) => setForm((current) => ({ ...current, in_stock: event.target.checked }))}
              />
              In stock
            </label>
            <label className="inline-flex items-center gap-2 text-sm font-medium">
              <input
                type="checkbox"
                checked={form.is_active}
                onChange={(event) => setForm((current) => ({ ...current, is_active: event.target.checked }))}
              />
              Shown on the shop
            </label>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="inline-flex items-center gap-2 rounded-lg bg-forest px-4 py-3 text-sm font-semibold text-white disabled:opacity-60"
          >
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
                <tr>
                  <td className="px-4 py-8 text-ink-muted" colSpan={6}>
                    Loading the catalog…
                  </td>
                </tr>
              ) : visible.length === 0 ? (
                <tr>
                  <td className="px-4 py-8 text-ink-muted" colSpan={6}>
                    No matching products.
                  </td>
                </tr>
              ) : (
                visible.map((product) => (
                  <tr key={product.id} className="border-t border-[#E4E7EF]">
                    <td className="px-4 py-3">
                      <div className="flex items-center gap-3">
                        {product.image_url ? (
                          // eslint-disable-next-line @next/next/no-img-element
                          <img
                            src={product.image_url}
                            alt=""
                            className="h-10 w-10 rounded-lg bg-[#E7F6EE] object-cover"
                            referrerPolicy="no-referrer"
                          />
                        ) : (
                          <span className="grid h-10 w-10 place-items-center rounded-lg bg-[#E7F6EE] text-xs font-bold text-forest">
                            AE
                          </span>
                        )}
                        <span className="font-semibold">{product.name}</span>
                      </div>
                    </td>
                    <td className="px-4 py-3">
                      {product.source === "ebay"
                        ? "eBay · " + product.source_product_id
                        : product.source === "aliexpress"
                          ? "AliExpress · " + product.source_product_id
                          : "Own stock"}
                    </td>
                    <td className="px-4 py-3">{product.category}</td>
                    <td className="px-4 py-3">{kes(shopSellingPrice(product))}</td>
                    <td className="px-4 py-3">
                      <Pill tone={product.is_active ? "live" : "paused"}>
                        {product.is_active ? "Live" : "Paused"}
                      </Pill>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={() => startEdit(product)}
                          className="font-semibold text-forest"
                        >
                          Edit
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === product.id}
                          onClick={() => void remove(product)}
                          className="inline-flex items-center gap-1 font-semibold text-brand disabled:opacity-50"
                        >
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
      {pages > 1 && pager}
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
    if (supplier === "shatach") return;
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
      const body = await api("/api/admin/import", {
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
        lede="AliExpress and eBay imports use your shop departments. Shatach products stay in a private supplier catalogue."
      />
      <form onSubmit={pull} className="flex flex-col items-stretch gap-3 xl:flex-row xl:items-end">
        <label className="block text-[13px] font-medium">Supplier
          <select disabled={importing} value={supplier} onChange={event=>{setSupplier(event.target.value);setResults([]);setNote(null);setPreview(false);}}
            className="mt-1.5 block w-full rounded-lg border border-[#E4E7EF] bg-white px-3 py-3 text-sm xl:w-52">
            <option value="aliexpress">AliExpress</option>
            <option value="ebay">eBay US</option>
            <option value="shatach">Shatach Investments</option>
          </select>
        </label>
        {supplier !== "shatach" && <>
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
        <label className="block w-full text-[13px] font-medium sm:w-72">
          Department
          <select
            disabled={importing}
            value={department}
            onChange={(event) => setDepartment(event.target.value)}
            className="mt-1.5 w-full rounded-lg border border-[#E4E7EF] bg-white px-3 py-3 text-sm outline-none focus:border-forest"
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
        </>}
      </form>
      {supplier === "shatach" && <ShatachPanel api={api} />}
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

type ShatachItem = PulledProduct & {
  brand: string; subcategory: string; condition: string; partNumber: string;
  availability: string; inStock: boolean;
};

function ShatachPanel({ api }: { api: Api }) {
  const [snapshot, setSnapshot] = useState<{ products: ShatachItem[]; test: boolean; fetchedAt: string }>();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [stock, setStock] = useState("all");
  const [page, setPage] = useState(1);
  const [stale, setStale] = useState(false);

  async function load(action: "pull" | "saved") {
    setBusy(true);
    setError("");
    try {
      const data = await api("/api/admin/import", { method: "POST", body: JSON.stringify({ supplier: "shatach", action }) });
      if (!Array.isArray(data.products) || typeof data.fetchedAt !== "string" || typeof data.test !== "boolean")
        throw new Error("Invalid supplier response.");
      setSnapshot({ products: data.products, test: data.test, fetchedAt: data.fetchedAt });
      setStale(Date.now() - Date.parse(data.fetchedAt) >= 6 * 3600000);
      setPage(1);
      setSearch("");
      setStock("all");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Could not load Shatach products.");
    } finally {
      setBusy(false);
    }
  }

  useEffect(() => {
    if (!snapshot) return;
    const timer = window.setInterval(() => setStale(Date.now() - Date.parse(snapshot.fetchedAt) >= 6 * 3600000), 60000);
    return () => window.clearInterval(timer);
  }, [snapshot]);

  const query = search.trim().toLowerCase();
  const rows = (snapshot?.products ?? []).filter(p =>
    (stock === "all" || (stock === "available" ? p.inStock : !p.inStock)) &&
    [p.id, p.name, p.category, p.subcategory, p.brand, p.partNumber].join(" ").toLowerCase().includes(query));
  const pages = Math.ceil(rows.length / 20);
  const button = "min-h-11 rounded-lg border px-4 text-sm font-semibold disabled:opacity-50";
  const labels: Record<string, string> = {
    to_order: "Confirm before payment", on_request: "Quote required",
    out_of_stock: "Out of stock", expected: "Expected", in_stock: "Check stock",
  };
  return (
    <section className="mt-5 rounded-xl border bg-white p-4 sm:p-6" aria-label="Shatach catalogue">
      <h2 className="text-lg font-semibold">Shatach Investments</h2>
      <p className="mt-1 text-sm text-ink-muted">
        Pull the full supplier list for review. Without a live key, BVNS previews the test catalogue.
        Live pulls replace the private copy. Nothing is published or emailed.
      </p>
      <div className="my-4 flex flex-wrap gap-2">
        <button disabled={busy} onClick={() => load("pull")} className={button + " bg-forest text-white"}>
          {busy ? "Loading…" : "Pull from Shatach"}
        </button>
        <button disabled={busy} onClick={() => load("saved")} className={button}>Open saved catalogue</button>
      </div>
      {error && <p role="alert" className="mb-3 text-sm text-red-700">{error} {snapshot && "Showing previous results."}</p>}
      {snapshot && <>
        <p role="status" className="rounded-lg bg-slate-50 p-3 text-sm">
          <strong>{snapshot.test ? "Test preview · Unsaved" : "Private catalogue"}</strong>
          {" · "}{snapshot.products.length} products · {new Date(snapshot.fetchedAt).toLocaleString("en-KE", { timeZone: "Africa/Nairobi" })} EAT
          {stale && <strong className="block text-amber-800">Over six hours old. Pull again to check prices and stock.</strong>}
        </p>
        <div className="my-4 flex flex-wrap gap-2">
          <input aria-label="Search Shatach" placeholder="Name, brand, category or ID" value={search}
            onChange={e => { setSearch(e.target.value); setPage(1); }}
            className="min-w-0 flex-1 rounded-lg border p-3 text-sm" />
          <select aria-label="Stock filter" value={stock} className="rounded-lg border p-3 text-sm"
            onChange={e => { setStock(e.target.value); setPage(1); }}>
            <option value="all">All statuses</option>
            <option value="available">In stock</option>
            <option value="other">Other statuses</option>
          </select>
        </div>
        <p className="text-sm">{rows.length ? rows.length + " results" : "No matching products"}</p>
        <ul className="divide-y">
          {rows.slice((page - 1) * 20, page * 20).map(p => (
            <li key={p.id} className="flex flex-wrap items-center gap-3 py-4">
              {p.image && (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={p.image} alt="" loading="lazy" referrerPolicy="no-referrer" className="size-14 rounded-lg border object-contain" />
              )}
              <div className="min-w-40 flex-1 text-sm [overflow-wrap:anywhere]">
                <strong>{p.name}</strong>
                <p className="text-xs text-ink-muted">{["#" + p.id, p.brand, p.category, p.condition, p.partNumber].filter(Boolean).join(" · ")}</p>
              </div>
              <div className="text-sm sm:text-right">
                <strong>{kes(p.price)}</strong>
                <p className="text-xs">{stale ? "Refresh required" : p.inStock ? "In stock" : labels[p.availability]}</p>
              </div>
            </li>
          ))}
        </ul>
        {pages > 1 && <nav className="flex items-center justify-end gap-3 text-sm" aria-label="Shatach pages">
          <button className={button} disabled={page <= 1} onClick={() => setPage(page - 1)}>Previous</button>
          {page} / {pages}
          <button className={button} disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
        </nav>}
      </>}
    </section>
  );
}
