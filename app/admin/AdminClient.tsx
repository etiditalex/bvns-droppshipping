"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import type { Session } from "@supabase/supabase-js";
import { Download, ExternalLink, LogOut, Pencil, Plus, RefreshCw, Trash2, Upload, X } from "lucide-react";
import { browserClient } from "@/lib/supabase/browser";
import { FULFILMENT_STATUSES } from "@/lib/fulfilment";
import { SITE_NAME } from "@/lib/site";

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
  source_url: string | null;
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

const STATUS_STYLES: Record<OrderRow["status"], string> = {
  paid: "bg-emerald-100 text-emerald-800",
  pending: "bg-gray-100 text-gray-700",
  failed: "bg-red-100 text-red-700",
  review: "bg-amber-100 text-amber-800",
};

function kes(amount: number): string {
  return `KSh ${Math.round(amount).toLocaleString("en-KE")}`;
}

export default function AdminClient() {
  const supabase = browserClient();
  const [session, setSession] = useState<Session | null>(null);
  const [checking, setChecking] = useState(supabase != null);
  const [tab, setTab] = useState<"orders" | "products">("orders");
  const [denied, setDenied] = useState<string | null>(null);

  useEffect(() => {
    if (!supabase) return;
    void supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setChecking(false);
    });
    const { data } = supabase.auth.onAuthStateChange((_event, next) => setSession(next));
    return () => data.subscription.unsubscribe();
  }, [supabase]);

  const api = useCallback(
    async (path: string, init: RequestInit = {}) => {
      if (!supabase) throw new Error("Supabase is not configured.");
      const { data } = await supabase.auth.getSession();
      const token = data.session?.access_token;
      if (!token) throw new Error("Session expired. Sign in again.");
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
      <Shell>
        <p className="text-sm text-gray-700">
          Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY for this site, then reload.
        </p>
      </Shell>
    );
  }

  if (checking) {
    return (
      <Shell>
        <p className="text-sm text-gray-600">Checking session…</p>
      </Shell>
    );
  }

  if (!session) {
    return (
      <Shell>
        <SignIn />
      </Shell>
    );
  }

  const signOut = async () => {
    setDenied(null);
    await supabase.auth.signOut();
  };

  return (
    <Shell
      right={
        <div className="flex items-center gap-3 text-sm">
          <span className="hidden text-gray-600 sm:inline">{session.user.email}</span>
          <button type="button" onClick={signOut} className="inline-flex items-center gap-1 rounded-md border border-gray-300 px-3 py-1.5 font-semibold">
            <LogOut className="h-4 w-4" /> Sign out
          </button>
        </div>
      }
    >
      {denied ? (
        <div className="rounded-md border border-red-200 bg-red-50 p-4 text-sm text-red-700">
          {denied} Add this email to BVNS_ADMIN_EMAILS on the server, or sign in with an admin account.
        </div>
      ) : (
        <>
          <div className="mb-6 flex gap-2 border-b border-gray-200">
            {(["orders", "products"] as const).map((key) => (
              <button
                key={key}
                type="button"
                onClick={() => setTab(key)}
                className={`-mb-px border-b-2 px-4 py-2 text-sm font-semibold capitalize ${
                  tab === key ? "border-[#FF4747] text-[#151321]" : "border-transparent text-gray-500"
                }`}
              >
                {key}
              </button>
            ))}
          </div>
          {tab === "orders" ? <OrdersPanel api={api} /> : <ProductsPanel api={api} />}
        </>
      )}
    </Shell>
  );
}

function Shell({ children, right }: { children: React.ReactNode; right?: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-[#F6F7FB]">
      <header className="border-b border-gray-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3">
          <div className="flex items-baseline gap-3">
            <Link href="/" className="text-lg font-bold text-[#151321]">
              {SITE_NAME}
            </Link>
            <span className="text-sm text-gray-500">Admin</span>
          </div>
          {right}
        </div>
      </header>
      <div className="mx-auto max-w-6xl px-4 py-6">{children}</div>
    </div>
  );
}

function SignIn() {
  const supabase = browserClient();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!supabase) return;
    setBusy(true);
    setError(null);
    const { error: signInError } = await supabase.auth.signInWithPassword({ email: email.trim(), password });
    if (signInError) setError("Email or password is incorrect.");
    setBusy(false);
  };

  return (
    <form onSubmit={submit} className="mx-auto mt-10 max-w-sm space-y-4 rounded-xl border border-gray-200 bg-white p-6">
      <h1 className="text-xl font-bold text-[#151321]">Sign in</h1>
      <div>
        <label htmlFor="admin-email" className="mb-1 block text-sm font-semibold text-gray-700">
          Email
        </label>
        <input id="admin-email" type="email" className="field" value={email} onChange={(e) => setEmail(e.target.value)} autoComplete="username" required />
      </div>
      <div>
        <label htmlFor="admin-password" className="mb-1 block text-sm font-semibold text-gray-700">
          Password
        </label>
        <input
          id="admin-password"
          type="password"
          className="field"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          autoComplete="current-password"
          required
        />
      </div>
      {error ? <p className="text-sm text-red-600">{error}</p> : null}
      <button type="submit" disabled={busy} className="btn-primary w-full disabled:opacity-60">
        {busy ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

type Api = (path: string, init?: RequestInit) => Promise<Record<string, unknown>>;

function OrdersPanel({ api }: { api: Api }) {
  const [filter, setFilter] = useState("paid");
  const [orders, setOrders] = useState<OrderRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let cancelled = false;
    api(`/api/admin/orders${filter === "all" ? "" : `?status=${filter}`}`)
      .then((json) => {
        if (cancelled) return;
        setOrders((json.orders as OrderRow[]) ?? []);
        setError(null);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load orders");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [api, filter, reloadKey]);

  const refresh = () => {
    setLoading(true);
    setReloadKey((key) => key + 1);
  };

  return (
    <div>
      <div className="mb-4 flex flex-wrap items-center gap-3">
        <select
          value={filter}
          onChange={(e) => {
            setLoading(true);
            setFilter(e.target.value);
          }}
          className="rounded-md border border-gray-300 bg-white px-3 py-2 text-sm"
        >
          <option value="paid">Paid</option>
          <option value="review">Needs review (amount mismatch)</option>
          <option value="pending">Pending payment</option>
          <option value="failed">Failed</option>
          <option value="all">All</option>
        </select>
        <button type="button" onClick={refresh} className="inline-flex items-center gap-1 rounded-md border border-gray-300 bg-white px-3 py-2 text-sm font-semibold">
          <RefreshCw className="h-4 w-4" /> Refresh
        </button>
      </div>
      {error ? <p className="mb-4 rounded-md border border-red-200 bg-red-50 p-3 text-sm text-red-700">{error}</p> : null}
      {loading ? (
        <p className="text-sm text-gray-600">Loading orders…</p>
      ) : orders.length === 0 ? (
        <p className="rounded-md border border-dashed border-gray-300 bg-white p-8 text-center text-sm text-gray-600">No orders here yet.</p>
      ) : (
        <div className="space-y-4">
          {orders.map((order) => (
            <OrderCard key={order.id} order={order} api={api} />
          ))}
        </div>
      )}
    </div>
  );
}

function OrderCard({ order, api }: { order: OrderRow; api: Api }) {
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
      setMessage("Saved");
    } catch (e: unknown) {
      setMessage(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  return (
    <article className="rounded-xl border border-gray-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-mono text-sm font-semibold text-[#151321]">{order.reference.slice(-10).toUpperCase()}</p>
          <p className="text-xs text-gray-500">
            {new Date(order.created_at).toLocaleString("en-KE")}
            {order.paid_at ? ` · paid ${new Date(order.paid_at).toLocaleString("en-KE")}` : ""}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span className={`rounded px-2 py-0.5 text-xs font-bold uppercase ${STATUS_STYLES[order.status]}`}>{order.status}</span>
          <span className="text-lg font-bold">{kes(order.total_kes)}</span>
        </div>
      </div>
      {order.status === "review" ? (
        <p className="mt-2 rounded bg-amber-50 p-2 text-xs text-amber-800">
          Paystack reported {order.paid_amount_kes != null ? kes(order.paid_amount_kes) : "a different amount"}. Check the
          transaction in Paystack before fulfilling.
        </p>
      ) : null}

      <div className="mt-4 grid gap-4 md:grid-cols-2">
        <div className="text-sm">
          <p className="font-semibold text-[#151321]">{order.customer_name}</p>
          <p>
            <a href={`tel:+${order.phone}`} className="text-[#FF4747] underline">
              +{order.phone}
            </a>{" "}
            ·{" "}
            <a href={`mailto:${order.email}`} className="underline">
              {order.email}
            </a>
          </p>
          <p className="mt-2 whitespace-pre-line text-gray-700">
            {order.delivery_address}
            {"\n"}
            {order.delivery_town}
          </p>
          {order.customer_notes ? <p className="mt-2 text-gray-600">Note: {order.customer_notes}</p> : null}
        </div>
        <ul className="space-y-2">
          {order.items.map((item, index) => (
            <li key={`${item.product_id}-${index}`} className="flex gap-3 text-sm">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {item.image ? <img src={item.image} alt="" className="h-12 w-12 shrink-0 rounded bg-gray-100 object-cover" referrerPolicy="no-referrer" /> : null}
              <div className="min-w-0">
                <p className="line-clamp-2 font-medium">{item.name}</p>
                <p className="text-xs text-gray-600">
                  {item.quantity} × {kes(item.unit_price_kes)}
                  {item.size ? ` · ${item.size}` : ""}
                  {item.color ? ` · ${item.color}` : ""}
                </p>
                {item.source_url ? (
                  <a href={item.source_url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-xs font-semibold text-[#0D3A99] underline">
                    Open supplier listing <ExternalLink className="h-3 w-3" />
                  </a>
                ) : item.source === "catalog" ? (
                  <p className="text-xs text-gray-500">Own stock</p>
                ) : null}
              </div>
            </li>
          ))}
        </ul>
      </div>

      <div className="mt-4 grid gap-3 border-t border-gray-100 pt-4 sm:grid-cols-[180px_1fr]">
        <select value={fulfilment} onChange={(e) => setFulfilment(e.target.value)} className="rounded-md border border-gray-300 px-3 py-2 text-sm capitalize">
          {FULFILMENT_STATUSES.map((status) => (
            <option key={status} value={status}>
              {status}
            </option>
          ))}
        </select>
        <input
          value={supplierRef}
          onChange={(e) => setSupplierRef(e.target.value)}
          placeholder="Supplier order number / tracking"
          className="rounded-md border border-gray-300 px-3 py-2 text-sm"
        />
        <textarea
          value={note}
          onChange={(e) => setNote(e.target.value)}
          placeholder="Internal note"
          className="min-h-[60px] rounded-md border border-gray-300 px-3 py-2 text-sm sm:col-span-2"
        />
        <div className="flex items-center gap-3 sm:col-span-2">
          <button type="button" onClick={save} disabled={saving} className="rounded-md bg-[#151321] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
            {saving ? "Saving…" : "Save"}
          </button>
          {message ? <span className="text-sm text-gray-600">{message}</span> : null}
        </div>
      </div>
    </article>
  );
}

function ProductsPanel({ api }: { api: Api }) {
  const [items, setItems] = useState<ProductRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState<number | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState(emptyForm);
  const [imageFile, setImageFile] = useState<File | null>(null);
  const [filePreview, setFilePreview] = useState<string | null>(null);
  const [supplierQuery, setSupplierQuery] = useState("");
  const [importing, setImporting] = useState(false);
  const [importNote, setImportNote] = useState<string | null>(null);

  const typedImageUrl = form.image_url.trim();
  const imagePreviewUrl = imageFile ? filePreview : typedImageUrl.startsWith("https://") ? typedImageUrl : null;

  const [reloadKey, setReloadKey] = useState(0);
  const load = () => setReloadKey((key) => key + 1);

  useEffect(() => {
    let cancelled = false;
    api("/api/admin/products")
      .then((json) => {
        if (!cancelled) setItems((json.products as ProductRow[]) ?? []);
      })
      .catch((e: unknown) => {
        if (!cancelled) setError(e instanceof Error ? e.message : "Could not load products");
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [api, reloadKey]);

  const importSupplier = async (event: React.FormEvent) => {
    event.preventDefault();
    setImportNote(null);
    const query = supplierQuery.trim();
    if (query.length < 2) {
      setImportNote("Enter a keyword or an AliExpress product link.");
      return;
    }
    setImporting(true);
    try {
      const body = await api("/api/dropship/search", { method: "POST", body: JSON.stringify({ query }) });
      const pulled = Number(body.pulled ?? 0);
      if (pulled > 0) {
        setImportNote(`Imported ${pulled} product${pulled === 1 ? "" : "s"} into the shop.`);
        setSupplierQuery("");
        load();
      } else {
        setImportNote(String(body.warning || body.error || "No products were imported."));
      }
    } catch (e: unknown) {
      setImportNote(e instanceof Error ? e.message : "Import failed");
    } finally {
      setImporting(false);
    }
  };

  const resetForm = () => {
    setEditingId(null);
    setForm(emptyForm);
    setImageFile(null);
    setFilePreview(null);
  };

  const startEdit = (row: ProductRow) => {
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
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setError(null);
    setSaving(true);
    try {
      let imageUrl = form.image_url.trim();
      if (imageFile) {
        const data = new FormData();
        data.append("file", imageFile);
        const uploaded = await api("/api/admin/upload", { method: "POST", body: data });
        imageUrl = String(uploaded.url ?? "");
      }
      const payload = {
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
      };
      await api(editingId != null ? `/api/admin/products/${editingId}` : "/api/admin/products", {
        method: editingId != null ? "PATCH" : "POST",
        body: JSON.stringify(payload),
      });
      resetForm();
      load();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Save failed");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (row: ProductRow) => {
    if (!confirm(`Delete “${row.name}”? This removes it from the storefront.`)) return;
    setDeletingId(row.id);
    setError(null);
    try {
      await api(`/api/admin/products/${row.id}`, { method: "DELETE" });
      setItems((prev) => prev.filter((item) => item.id !== row.id));
      if (editingId === row.id) resetForm();
    } catch (e: unknown) {
      setError(e instanceof Error ? e.message : "Delete failed");
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div>
      {error ? <div className="mb-6 whitespace-pre-wrap rounded-md border border-red-200 bg-red-50 p-4 text-red-700">{error}</div> : null}

      <form onSubmit={importSupplier} className="max-w-3xl rounded-md border border-gray-200 bg-white p-6">
        <h2 className="text-lg font-bold text-gray-900">Pull from AliExpress</h2>
        <p className="mt-1 text-sm text-gray-600">
          Search a keyword or paste a product link. Matching products are saved into this catalog with a Kenya shilling price
          (USD converted, then your markup). Customers pay here. You place the supplier order after payment.
        </p>
        <div className="mt-4 flex flex-col gap-3 sm:flex-row">
          <input
            className="w-full rounded-md border border-gray-300 px-3 py-2"
            value={supplierQuery}
            onChange={(e) => setSupplierQuery(e.target.value)}
            placeholder="e.g. linen shirt, or an AliExpress item link"
          />
          <button
            type="submit"
            disabled={importing}
            className="inline-flex shrink-0 items-center justify-center gap-2 rounded-md bg-[#151321] px-4 py-2 font-semibold text-white disabled:opacity-60"
          >
            <Download className="h-4 w-4" />
            {importing ? "Importing…" : "Import"}
          </button>
        </div>
        {importNote ? <p className="mt-3 text-sm text-gray-700">{importNote}</p> : null}
      </form>

      <form onSubmit={handleSubmit} className="mt-8 max-w-3xl space-y-4 rounded-md border border-gray-200 bg-white p-6">
        <h2 className="text-lg font-bold text-gray-900">{editingId != null ? "Edit product" : "Add product"}</h2>
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-semibold text-gray-700">Product name</label>
            <input className="w-full rounded-md border border-gray-300 px-3 py-2" value={form.name} onChange={(e) => setForm((f) => ({ ...f, name: e.target.value }))} required />
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold text-gray-700">Base price (KSh)</label>
            <input
              type="number"
              min={0}
              className="w-full rounded-md border border-gray-300 px-3 py-2"
              value={form.price_kes}
              onChange={(e) => setForm((f) => ({ ...f, price_kes: e.target.value }))}
              required
            />
            <p className="mt-1 text-xs text-gray-500">Supplier products also get the department markup on the storefront.</p>
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold text-gray-700">Original price (KSh, optional)</label>
            <input
              type="number"
              min={0}
              className="w-full rounded-md border border-gray-300 px-3 py-2"
              value={form.original_price_kes}
              onChange={(e) => setForm((f) => ({ ...f, original_price_kes: e.target.value }))}
              placeholder="Leave empty if not on sale"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-semibold text-gray-700">Description</label>
            <textarea
              className="min-h-[88px] w-full rounded-md border border-gray-300 px-3 py-2"
              value={form.short_description}
              onChange={(e) => setForm((f) => ({ ...f, short_description: e.target.value }))}
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-semibold text-gray-700">Available sizes</label>
            <div className="flex flex-wrap gap-3">
              {SIZE_OPTIONS.map((size) => (
                <label key={size} className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.sizes.includes(size)}
                    onChange={(e) =>
                      setForm((f) => ({ ...f, sizes: e.target.checked ? [...f.sizes, size] : f.sizes.filter((s) => s !== size) }))
                    }
                  />
                  <span className="text-sm font-semibold text-gray-800">{size}</span>
                </label>
              ))}
            </div>
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-semibold text-gray-700">Available colors (comma-separated)</label>
            <input
              className="w-full rounded-md border border-gray-300 px-3 py-2"
              value={form.colors_text}
              onChange={(e) => setForm((f) => ({ ...f, colors_text: e.target.value }))}
              placeholder="Black, White, Navy"
            />
          </div>
          <div className="sm:col-span-2">
            <label className="mb-1 block text-sm font-semibold text-gray-700">Product image</label>
            {imagePreviewUrl ? (
              <div className="relative mb-3 w-full max-w-md overflow-hidden rounded-lg border border-gray-200">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={imagePreviewUrl} alt="Product preview" className="h-44 w-full bg-gray-100 object-cover" referrerPolicy="no-referrer" />
                <button
                  type="button"
                  onClick={() => {
                    setImageFile(null);
                    setFilePreview(null);
                    setForm((f) => ({ ...f, image_url: "" }));
                  }}
                  className="absolute right-2 top-2 rounded-full bg-red-600 p-2 text-white"
                  aria-label="Remove image"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : (
              <label className="mb-3 block cursor-pointer">
                <div className="max-w-md rounded-lg border-2 border-dashed border-gray-300 p-6 text-center">
                  <Upload className="mx-auto mb-2 h-8 w-8 text-gray-400" />
                  <p className="text-sm text-gray-600">Click to upload (JPG, PNG, GIF, WebP — max 5MB)</p>
                </div>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    e.target.value = "";
                    if (!file) return;
                    setImageFile(file);
                    const reader = new FileReader();
                    reader.onload = () => setFilePreview(reader.result as string);
                    reader.readAsDataURL(file);
                  }}
                />
              </label>
            )}
            <input
              className="w-full rounded-md border border-gray-300 px-3 py-2 font-mono text-sm"
              value={form.image_url}
              onChange={(e) => setForm((f) => ({ ...f, image_url: e.target.value }))}
              placeholder="Or paste an https:// image link"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold text-gray-700">Category</label>
            <input className="w-full rounded-md border border-gray-300 px-3 py-2" value={form.category} onChange={(e) => setForm((f) => ({ ...f, category: e.target.value }))} />
          </div>
          <div>
            <label className="mb-1 block text-sm font-semibold text-gray-700">Sort order</label>
            <input
              type="number"
              className="w-full rounded-md border border-gray-300 px-3 py-2"
              value={form.sort_order}
              onChange={(e) => setForm((f) => ({ ...f, sort_order: e.target.value }))}
            />
          </div>
          <div className="flex flex-wrap gap-6 sm:col-span-2">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={form.in_stock} onChange={(e) => setForm((f) => ({ ...f, in_stock: e.target.checked }))} />
              <span className="text-sm font-semibold text-gray-800">In stock</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input type="checkbox" checked={form.is_active} onChange={(e) => setForm((f) => ({ ...f, is_active: e.target.checked }))} />
              <span className="text-sm font-semibold text-gray-800">Active on storefront</span>
            </label>
          </div>
        </div>
        <div className="flex flex-wrap gap-3 pt-2">
          <button type="submit" disabled={saving} className="inline-flex items-center gap-2 rounded-md bg-[#FF4747] px-4 py-2 font-semibold text-white disabled:opacity-60">
            {editingId != null ? <Pencil className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
            {saving ? "Saving…" : editingId != null ? "Update product" : "Add product"}
          </button>
          {editingId != null ? (
            <button type="button" onClick={resetForm} className="rounded-md border border-gray-300 px-4 py-2 font-semibold text-gray-800">
              Cancel edit
            </button>
          ) : null}
        </div>
      </form>

      <div className="mt-10 overflow-hidden border border-gray-200 bg-white">
        <div className="overflow-auto">
          <table className="min-w-full text-sm">
            <thead className="border-b border-gray-200">
              <tr className="text-left">
                <th className="px-6 py-3 font-bold text-gray-600">Product</th>
                <th className="px-6 py-3 font-bold text-gray-600">Base price</th>
                <th className="px-6 py-3 font-bold text-gray-600">Status</th>
                <th className="px-6 py-3 font-bold text-gray-600">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td className="px-6 py-8 text-gray-600" colSpan={4}>
                    Loading products…
                  </td>
                </tr>
              ) : items.length === 0 ? (
                <tr>
                  <td className="px-6 py-8 text-gray-600" colSpan={4}>
                    No products yet. Import from AliExpress or add one above.
                  </td>
                </tr>
              ) : (
                items.map((row) => (
                  <tr key={row.id} className="border-b border-gray-100">
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-3">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={row.image_url} alt="" className="h-14 w-14 rounded bg-gray-100 object-cover" referrerPolicy="no-referrer" />
                        <div>
                          <div className="font-semibold text-gray-900">{row.name}</div>
                          <div className="mt-1 text-xs text-gray-500">{row.category}</div>
                          {row.source === "aliexpress" ? (
                            <div className="mt-1 text-xs font-semibold text-[#0D3A99]">
                              Supplier
                              {row.source_url ? (
                                <>
                                  {" · "}
                                  <a href={row.source_url} target="_blank" rel="noopener noreferrer" className="underline">
                                    Open listing
                                  </a>
                                </>
                              ) : null}
                            </div>
                          ) : null}
                        </div>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4 font-semibold text-gray-800">
                      {kes(row.price_kes)}
                      {row.original_price_kes != null ? (
                        <span className="ml-2 text-xs font-normal text-gray-400 line-through">{row.original_price_kes.toLocaleString("en-KE")}</span>
                      ) : null}
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-col gap-1">
                        <span className={`inline-flex w-fit rounded px-2 py-0.5 text-xs font-bold ${row.is_active ? "bg-emerald-100 text-emerald-800" : "bg-gray-100 text-gray-600"}`}>
                          {row.is_active ? "Active" : "Hidden"}
                        </span>
                        <span className={`text-xs ${row.in_stock ? "text-gray-600" : "font-semibold text-amber-700"}`}>
                          {row.in_stock ? "In stock" : "Out of stock"}
                        </span>
                      </div>
                    </td>
                    <td className="whitespace-nowrap px-6 py-4">
                      <div className="flex items-center gap-2">
                        <button type="button" onClick={() => startEdit(row)} className="inline-flex items-center gap-1 rounded border border-gray-200 px-2 py-1 text-gray-800">
                          <Pencil className="h-4 w-4" /> Edit
                        </button>
                        <button
                          type="button"
                          disabled={deletingId === row.id}
                          onClick={() => handleDelete(row)}
                          className="inline-flex items-center gap-1 rounded border border-red-200 px-2 py-1 text-red-700 disabled:opacity-50"
                        >
                          <Trash2 className="h-4 w-4" /> Delete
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
