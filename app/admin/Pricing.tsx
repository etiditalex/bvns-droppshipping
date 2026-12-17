"use client";
import { useEffect, useState } from "react";
import { anchors, retail, type PricingRule } from "@/lib/dropship/pricing";
import { formatKes } from "@/lib/dropship/catalog";
type Api = (
  path: string,
  init?: RequestInit,
) => Promise<Record<string, unknown>>;
const path = "/api/admin/pricing";
const field =
  "mt-2 block w-full rounded-lg border border-slate-200 bg-white p-3 text-base font-normal";
export default function Pricing({ api, count }: { api: Api; count: number }) {
  type Audit = {
    source: string;
    listings: number;
    matched: number;
    missing_cost: number;
  }[];
  const [saved, setSaved] = useState<PricingRule & { audit?: Audit }>();
  const [mode, setMode] = useState<PricingRule["mode"]>("tiers");
  const [rate, setRate] = useState("30");
  const [minimum, setMinimum] = useState("200");
  const [cost, setCost] = useState("2000");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  useEffect(() => {
    let active = true;
    api(path)
      .then((data) => {
        if (!active) return;
        const rule = data as PricingRule;
        setSaved(rule);
        setMode(rule.mode);
        setRate(String(rule.rate));
        setMinimum(String(rule.minimum));
      })
      .catch((e) => {
        if (active) setMessage(e.message);
      });
    return () => {
      active = false;
    };
  }, [api]);
  const rule = { mode, rate: Number(rate), minimum: Number(minimum) };
  const limit = mode === "margin" ? 90 : 300;
  const valid =
    minimum !== "" &&
    Number.isInteger(rule.minimum) &&
    rule.minimum >= 0 &&
    rule.minimum <= 1000000 &&
    rate !== "" &&
    rule.rate >= 0 &&
    rule.rate <= limit &&
    Number(rule.rate.toFixed(2)) === rule.rate;
  const sample = Number(cost);
  const price = retail(sample, rule);
  const changed =
    saved &&
    (saved.mode !== mode ||
      saved.minimum !== rule.minimum ||
      (mode !== "tiers" && saved.rate !== rule.rate));
  async function save(e: React.FormEvent) {
    e.preventDefault();
    if (
      !valid ||
      !changed ||
      busy ||
      !confirm(
        "Apply this rule to all existing and future AliExpress and eBay listings?",
      )
    )
      return;
    setBusy(true);
    setMessage("");
    try {
      const result = await api(path, {
        method: "PUT",
        body: JSON.stringify(rule),
      });
      setSaved(result as PricingRule);
      setMessage("Pricing saved for current listings and future imports.");
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Unable to save pricing.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-semibold">Pricing &amp; Profit</h1>
      <p className="text-sm text-slate-600">
        Applies to {count.toLocaleString("en-KE")} AliExpress and eBay listings
        and all future imports. Own stock and existing orders keep their prices.
      </p>
      {saved && (
        <section className="rounded-2xl bg-white p-5 shadow-sm">
          <h2 className="text-lg font-semibold">
            Saved pricing across all imports
          </h2>
          {saved.audit ? (
            <div className="overflow-x-auto">
              <table className="mt-3 w-full text-left text-sm whitespace-nowrap">
                <thead>
                  <tr>
                    {[
                      "Supplier",
                      "Listings",
                      "Match saved rule",
                      "Need review",
                      "Missing cost",
                    ].map((h) => (
                      <th className="p-2" key={h}>
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {["aliexpress", "ebay", "total"].map((source) => {
                    const rows = saved.audit!.filter(
                      (r) => source === "total" || r.source === source,
                    );
                    const sum = (
                      field: "listings" | "matched" | "missing_cost",
                    ) => rows.reduce((a, r) => a + Number(r[field]), 0);
                    const review = sum("listings") - sum("matched");
                    return (
                      <tr
                        className={
                          "border-t border-slate-100 " +
                          (source === "total" ? "font-semibold" : "")
                        }
                        key={source}
                      >
                        <td className="p-2">
                          {source === "total"
                            ? "Total"
                            : source === "ebay"
                              ? "eBay"
                              : "AliExpress"}
                        </td>
                        {[
                          sum("listings"),
                          sum("matched"),
                          review,
                          sum("missing_cost"),
                        ].map((v, i) => (
                          <td
                            key={i}
                            className={
                              "p-2 " + (i === 2 && v ? "text-amber-800" : "")
                            }
                          >
                            {v.toLocaleString("en-KE")}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
              <p className="mt-2 text-xs text-slate-500">
                Missing costs are included in listings needing review. This
                checks prices against stored costs, not live supplier quotes.
              </p>
            </div>
          ) : (
            <p>
              Pricing check unavailable. Check the latest database/pricing.sql
              migration.
            </p>
          )}
        </section>
      )}
      {message && (
        <p role="status" className="rounded-xl bg-white p-4">
          {message}
        </p>
      )}
      {!saved ? (
        !message && <p>Loading pricing...</p>
      ) : (
        <>
          <div className="grid gap-4 lg:grid-cols-2">
            <form
              onSubmit={save}
              className="rounded-2xl bg-white p-6 shadow-sm"
            >
              <fieldset
                disabled={busy}
                onChange={() => setMessage("")}
                className="space-y-5 text-sm font-medium"
              >
                <label className="block">
                  Pricing method
                  <select
                    className={field}
                    value={mode}
                    onChange={(e) => {
                      setMode(e.target.value as PricingRule["mode"]);
                      if (
                        e.target.value === "tiers" ||
                        !rate ||
                        Number(rate) > 90
                      )
                        setRate("30");
                    }}
                  >
                    <option value="tiers">Recommended tiers</option>
                    <option value="markup">Markup on cost</option>
                    <option value="margin">
                      Gross margin on selling price
                    </option>
                  </select>
                </label>
                {mode === "tiers" ? (
                  <p className="font-normal text-slate-600">
                    Markup ranges from 60% at KSh 500 to 15% at KSh 100,000.
                    Profit increases smoothly between the examples below.
                  </p>
                ) : (
                  <label className="block">
                    {mode === "margin" ? "Gross margin" : "Markup"} (%)
                    <input
                      className={field}
                      type="number"
                      required
                      min="0"
                      max={limit}
                      step="0.01"
                      value={rate}
                      onChange={(e) => setRate(e.target.value)}
                    />
                  </label>
                )}
                <label className="block">
                  Minimum added per item (KSh)
                  <input
                    className={field}
                    type="number"
                    required
                    min="0"
                    max="1000000"
                    value={minimum}
                    onChange={(e) => setMinimum(e.target.value)}
                  />
                </label>
                <button
                  type="submit"
                  disabled={!valid || !changed || busy}
                  className="w-full rounded-lg bg-[#604bf3] p-3 text-white disabled:opacity-50"
                >
                  {busy
                    ? "Updating prices..."
                    : changed
                      ? "Apply to supplier listings"
                      : "Current pricing"}
                </button>
              </fieldset>
            </form>
            <div className="space-y-4 rounded-2xl bg-white p-6 shadow-sm">
              <h2 className="text-lg font-semibold">Price preview</h2>
              <label className="block text-sm">
                Supplier cost (KSh)
                <input
                  className={field}
                  type="number"
                  min="1"
                  max="2147483647"
                  value={cost}
                  onChange={(e) => setCost(e.target.value)}
                />
              </label>
              {valid &&
              sample > 0 &&
              Number.isInteger(sample) &&
              sample <= 2147483647 ? (
                <div aria-live="polite" className="space-y-2">
                  <p className="text-sm">Selling price</p>
                  <strong className="text-3xl text-[#604bf3]">
                    {formatKes(price)}
                  </strong>
                  <p>
                    Added per item <b>{formatKes(price - sample)}</b> (
                    {(((price - sample) * 100) / price).toFixed(1)}% margin)
                  </p>
                  {changed && (
                    <p>
                      Current selling price {formatKes(retail(sample, saved))}
                    </p>
                  )}
                </div>
              ) : (
                <p>Enter a valid cost and pricing rule.</p>
              )}
              <p className="text-sm text-slate-500">
                The minimum takes priority. Prices round up to whole shillings.
                Allow for any delivery, duty, payment and return costs missing
                from the supplier cost.
              </p>
            </div>
          </div>
          {valid && (
            <div className="overflow-auto rounded-2xl bg-white p-5 shadow-sm">
              <table className="w-full text-left text-sm">
                <thead>
                  <tr>
                    {["Cost", "Selling price", "Added", "Markup"].map((h) => (
                      <th key={h} className="p-2">
                        {h}
                      </th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {anchors.slice(1).map(([c]) => {
                    const p = retail(c, rule);
                    return (
                      <tr key={c} className="border-t border-slate-100">
                        {[
                          formatKes(c),
                          formatKes(p),
                          formatKes(p - c),
                          (((p - c) * 100) / c).toFixed(1) + "%",
                        ].map((v, i) => (
                          <td key={i} className="whitespace-nowrap p-2">
                            {v}
                          </td>
                        ))}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </>
      )}
    </div>
  );
}
