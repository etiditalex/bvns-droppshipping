"use client";
import { useEffect, useState } from "react";
import ShopImage from "@/components/ShopImage";
import {
  defaults,
  groups,
  prices,
  valid,
  type Settings,
  type Stats,
} from "@/lib/dropship/storefront";
type Product = Partial<Stats> & {
  id: number;
  name: string;
  price: number;
  image: string;
  group: number;
};
type Report = {
  ready: boolean;
  config: Settings;
  total: number;
  preview: Product[];
  matches: number;
  products: Product[];
};
type Api = (
  path: string,
  init?: RequestInit,
) => Promise<Record<string, unknown>>;
const path = "/api/admin/storefront";
const panel = "rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const button =
  "rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm font-medium hover:bg-slate-50 disabled:opacity-50";
export default function StorefrontManager({ api }: { api: Api }) {
  const [report, setReport] = useState<Report>();
  const [draft, setDraft] = useState(defaults);
  const [query, setQuery] = useState("");
  const [submitted, setSubmitted] = useState("");
  const [offset, setOffset] = useState(0);
  const [busy, setBusy] = useState(true);
  const [status, setStatus] = useState("");
  useEffect(() => {
    let live = true;
    api(path)
      .then((data) => {
        if (live) {
          const r = data as unknown as Report;
          setReport(r);
          setDraft(r.config);
        }
      })
      .catch((e) => {
        if (live) setStatus(e.message);
      })
      .finally(() => {
        if (live) setBusy(false);
      });
    return () => {
      live = false;
    };
  }, [api]);
  async function update(method: "POST" | "PUT", q = submitted, start = offset) {
    setStatus("");
    setBusy(true);
    try {
      const r = (await api(
        path + "?q=" + encodeURIComponent(q) + "&offset=" + start,
        {
          method,
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(draft),
        },
      )) as unknown as Report;
      setReport(r);
      setSubmitted(q);
      setOffset(start);
      setStatus(
        method === "PUT"
          ? "Saved. The homepage will refresh on its next visit."
          : "Preview updated. Save to publish changes.",
      );
    } catch (e) {
      setStatus(e instanceof Error ? e.message : "Could not update preview.");
    } finally {
      setBusy(false);
    }
  }
  const ok = valid(draft);
  const toggle = (key: "pins" | "exclude", id: number) => {
    const other = key === "pins" ? "exclude" : "pins";
    setDraft({
      ...draft,
      [key]: draft[key].includes(id)
        ? draft[key].filter((x) => x !== id)
        : [...draft[key], id],
      [other]: draft[other].filter((x) => x !== id),
    });
    setStatus("Preview your changes before saving.");
  };
  return (
    <div className="min-w-0 space-y-5 text-slate-800">
      <h1 className="desk-title">Storefront Manager</h1>
      {report && !report.ready && (
        <p className="rounded-xl bg-amber-50 p-4">
          Preview only. Run database/storefront.sql in Supabase to enable saving
          and product metrics.
        </p>
      )}
      <p role="status" className="text-sm">
        {busy ? "Loading storefront…" : status}
      </p>
      {report && (
        <fieldset disabled={busy} className="min-w-0 space-y-5">
          <div className={panel}>
            <div className="flex flex-wrap items-center justify-between gap-3">
              <h2 className="text-xl font-semibold">Recommended products</h2>
              <div className="flex flex-wrap gap-2">
                <button
                  className={button}
                  onClick={() =>
                    setDraft({
                      ...draft,
                      weights: defaults.weights,
                      bands: defaults.bands,
                    })
                  }
                >
                  Reset targets
                </button>
                <button
                  className={button}
                  disabled={!ok}
                  onClick={() => update("POST")}
                >
                  Preview
                </button>
                <button
                  className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white disabled:opacity-50"
                  disabled={!ok || !report.ready}
                  onClick={() => update("PUT")}
                >
                  Save changes
                </button>
              </div>
            </div>
            <p className="my-3 text-sm text-slate-500">
              Set each mix to 100%. These are targets. Available stock and
              pinned items can change the final mix.
            </p>
            <div className="grid gap-6 lg:grid-cols-2">
              {(["weights", "bands"] as const).map((key) => {
                const total = draft[key].reduce((a, b) => a + b, 0);
                return (
                  <div key={key}>
                    <h3 className="mb-2 font-semibold">
                      {key === "weights" ? "Category mix" : "Price mix (KSh)"}{" "}
                      <span
                        className={
                          total === 100 ? "text-emerald-700" : "text-red-700"
                        }
                      >
                        {total}%
                      </span>
                    </h3>
                    {(key === "weights" ? groups : prices).map((label, i) => (
                      <label
                        key={label}
                        className="flex items-center gap-2 border-b border-slate-100 py-1 text-sm"
                      >
                        <span className="flex-1">{label}</span>
                        <input
                          className="w-20 rounded border border-slate-200 p-1.5 text-right"
                          type="number"
                          min="0"
                          max="100"
                          step="1"
                          value={draft[key][i]}
                          onChange={(e) =>
                            setDraft({
                              ...draft,
                              [key]: draft[key].map((x, j) =>
                                j === i ? Number(e.target.value) : x,
                              ),
                            })
                          }
                        />
                        %
                      </label>
                    ))}
                  </div>
                );
              })}
            </div>
            <div className="mt-5 flex flex-wrap gap-6 text-sm">
              {(["rotate", "behavior"] as const).map((key) => (
                <label key={key}>
                  <input
                    type="checkbox"
                    className="mr-2"
                    checked={draft[key]}
                    onChange={(e) =>
                      setDraft({ ...draft, [key]: e.target.checked })
                    }
                  />
                  {key === "rotate"
                    ? "Rotate daily at midnight in Kenya"
                    : "Use recent shopping activity in recommendations"}
                </label>
              ))}
            </div>
            {!ok && (
              <p role="alert" className="mt-3 text-red-700">
                Use whole percentages totalling 100 in each column.
              </p>
            )}
          </div>
          <div className={panel}>
            <h2 className="text-lg font-semibold">Homepage preview</h2>
            <p className="mb-4 text-sm text-slate-500">
              {report.total.toLocaleString()} eligible products ·{" "}
              {report.preview.filter((p) => p.price <= 3000).length} of the
              first {report.preview.length} cost KSh 3,000 or less
            </p>
            <div className="grid grid-cols-3 gap-3 sm:grid-cols-4 xl:grid-cols-6">
              {report.preview.map((p, i) => (
                <a
                  key={p.id}
                  href={"/product/" + p.id}
                  target="_blank"
                  rel="noopener"
                  className="min-w-0 rounded-xl border border-slate-100 p-2 text-xs"
                >
                  <ShopImage
                    src={p.image}
                    alt={p.name}
                    width={120}
                    height={120}
                    edge={225}
                    className="h-20 w-full object-contain"
                  />
                  <span className="block truncate text-indigo-700">
                    {i + 1}. {groups[p.group]}
                  </span>
                  <span className="line-clamp-2">{p.name}</span>
                  <b>KSh {p.price.toLocaleString()}</b>
                </a>
              ))}
            </div>
          </div>
          <div className={panel}>
            <h2 className="text-lg font-semibold">Product selection</h2>
            <p className="my-2 text-sm">
              Pin up to six in selection order. Hide removes an item from
              managed collections only. Search and checkout stay available.
            </p>
            <form
              className="my-4 flex gap-2"
              onSubmit={(e) => {
                e.preventDefault();
                if (ok) void update("POST", query, 0);
              }}
            >
              <input
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                maxLength={100}
                placeholder="Search by name or product ID"
                aria-label="Find product"
                className="min-w-0 flex-1 rounded-lg border p-2"
              />
              <button className={button} disabled={!ok}>
                Find
              </button>
            </form>
            <p className="text-sm text-slate-500">
              {draft.pins.length}/6 pinned · {draft.exclude.length} hidden ·
              Activity over seven days by visit and paid order. Three separate
              failed image visits today pause a product for the day.
            </p>
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>
                    {[
                      "Product",
                      "Views",
                      "Clicks",
                      "Cart adds",
                      "Paid orders",
                      "Image failures today",
                      "Actions",
                    ].map((h) => (
                      <th className="p-2" key={h}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {report.products.map((p) => (
                    <tr key={p.id} className="border-t border-slate-100">
                      <td className="min-w-48 p-2">
                        <span className="line-clamp-2">{p.name}</span>#{p.id} ·{" "}
                        {groups[p.group]}{" "}
                        {p.broken && p.broken >= 3 ? "· Paused" : ""}
                      </td>
                      {[p.views, p.clicks, p.carts, p.sales, p.broken].map(
                        (n, i) => (
                          <td key={i} className="p-2">
                            {n || 0}
                          </td>
                        ),
                      )}
                      <td className="whitespace-nowrap py-2">
                        <button
                          className={button}
                          disabled={
                            !draft.pins.includes(p.id) &&
                            (draft.pins.length >= 6 ||
                              !p.price ||
                              (p.broken || 0) >= 3)
                          }
                          onClick={() => toggle("pins", p.id)}
                        >
                          {draft.pins.includes(p.id)
                            ? "Unpin " + (draft.pins.indexOf(p.id) + 1)
                            : "Pin"}
                        </button>{" "}
                        <button
                          className={button}
                          disabled={
                            !draft.exclude.includes(p.id) &&
                            draft.exclude.length >= 500
                          }
                          onClick={() => toggle("exclude", p.id)}
                        >
                          {draft.exclude.includes(p.id) ? "Restore" : "Hide"}
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="mt-4 flex items-center justify-between">
              <button
                className={button}
                disabled={!offset || !ok}
                onClick={() => update("POST", submitted, offset - 16)}
              >
                Previous
              </button>
              {report.matches} matches
              <button
                className={button}
                disabled={offset + 16 >= report.matches || !ok}
                onClick={() => update("POST", submitted, offset + 16)}
              >
                Next
              </button>
            </div>
          </div>
        </fieldset>
      )}
    </div>
  );
}
