"use client";
import { useState, useEffect, useCallback } from "react";
import { Mail, Upload, Send, RefreshCw } from "lucide-react";
type Api = (
  path: string,
  init?: RequestInit,
) => Promise<Record<string, unknown>>;
type Job = {
  id: string;
  campaign_subject: string;
  created_at: string;
  accepted_count: number;
  recipient_count: number;
  completed_at: string | null;
  lease_until: string;
};
type Preview = {
  id: string;
  count: number;
  duplicates: number;
  excluded: number;
  invalid: number;
  html: string;
  ids: number[];
};
const endpoint = "/api/admin/campaigns";
const card =
  "min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm";
const primary =
  "flex w-full items-center justify-center gap-2 rounded-xl bg-[#604bf3] px-4 py-3 font-semibold text-white disabled:opacity-50";
export default function EmailCampaigns({ api }: { api: Api }) {
  const [categories, setCategories] = useState<string[]>([]),
    [selected, setSelected] = useState<string[]>([]);
  const [subject, setSubject] = useState("BVNS Hot Deals | Picks for you"),
    [file, setFile] = useState<File | null>(null);
  const [jobs, setJobs] = useState<Job[]>([]),
    [preview, setPreview] = useState<Preview | null>(null);
  const [consent, setConsent] = useState(false),
    [busy, setBusy] = useState(false),
    [enabled, setEnabled] = useState<boolean>();
  const [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  const [checkedAt, setCheckedAt] = useState(0);
  const refresh = useCallback(async () => {
    try {
      const data = await api(endpoint);
      setCategories(data.categories as string[]);
      setJobs(data.jobs as Job[]);
      setCheckedAt(Date.now());
      setEnabled(Boolean(data.enabled));
    } catch (e) {
      setError((e as Error).message);
    }
  }, [api]);
  useEffect(() => {
    const timer = setTimeout(refresh, 0);
    return () => clearTimeout(timer);
  }, [refresh]);
  function reset() {
    setPreview(null);
    setConsent(false);
    setError("");
    setNotice("");
  }
  async function submit(send: boolean) {
    if (!file || busy) return;
    setBusy(true);
    setError("");
    setNotice("");
    try {
      if (file.size > 1000000 || !file.name.toLowerCase().endsWith(".csv"))
        throw Error("Choose a .csv file up to 1 MB.");
      const result = await api(endpoint, {
        method: "POST",
        body: JSON.stringify({
          action: send ? "send" : "preview",
          csv: await file.text(),
          subject,
          categories: selected,
          consent,
          id: preview?.id,
          ids: preview?.ids,
        }),
      });
      if (send) {
        reset();
        setNotice(
          "Queued for " +
            result.queued +
            " recipients. Refresh campaign history to check progress.",
        );
        await refresh();
      } else setPreview({ ...result, id: crypto.randomUUID() } as Preview);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="grid min-w-0 gap-5">
      <div>
        <h1 className="text-2xl font-semibold">Email Campaigns</h1>
        <p className="mt-1 text-slate-600">
          CSV campaigns send immediately. Import newsletters to subscribers go out at most once a day.
        </p>
      </div>
      {enabled === false && (
        <p className="rounded-lg bg-amber-50 p-3">
          Preview only. Enable HOT_DEALS_ENABLED and configure RESEND_API_KEY to
          send.
        </p>
      )}
      <div className="grid min-w-0 gap-5 xl:grid-cols-2">
        <section className={card}>
          <fieldset disabled={busy} className="grid min-w-0 gap-4">
            <label className="grid gap-2 font-semibold">
              Subject line
              <input
                className="min-w-0 rounded-lg border border-slate-300 p-3 font-normal"
                value={subject}
                maxLength={120}
                onChange={(e) => {
                  reset();
                  setSubject(e.target.value);
                }}
              />
            </label>
            <div className="flex items-center justify-between">
              <strong>Recipients</strong>
              <a
                className="text-[#604bf3] underline"
                download="bvns-contacts.csv"
                href="data:text/csv;charset=utf-8,email%0A"
              >
                Download CSV template
              </a>
            </div>
            <label className="flex cursor-pointer flex-col items-center gap-2 rounded-xl border border-dashed border-indigo-300 bg-indigo-50/50 p-5 text-center focus-within:ring-2">
              <Upload size={23} color="#604bf3" />
              <strong className="break-all">
                {file?.name || "Choose a CSV file"}
              </strong>
              <span className="text-xs text-slate-600">
                Email column · Up to 5,000 contacts · 1 MB
              </span>
              <input
                className="sr-only"
                type="file"
                accept=".csv,text/csv"
                onChange={(e) => {
                  reset();
                  setFile(e.target.files?.[0] || null);
                }}
              />
            </label>
            <p className="text-xs text-slate-600">
              This list is for this campaign only. Uploading it won’t enrol
              anyone in automatic emails.
            </p>
            <strong>Product categories ({selected.length}/10)</strong>
            <div className="flex max-h-52 flex-wrap gap-2 overflow-auto">
              {categories.map((c) => (
                <button
                  type="button"
                  key={c}
                  aria-pressed={selected.includes(c)}
                  disabled={selected.length >= 10 && !selected.includes(c)}
                  className="rounded-full border border-slate-200 px-3 py-2 text-sm aria-pressed:border-[#604bf3] aria-pressed:bg-indigo-50 aria-pressed:text-indigo-700"
                  onClick={() => {
                    reset();
                    setSelected(
                      selected.includes(c)
                        ? selected.filter((x) => x !== c)
                        : [...selected, c],
                    );
                  }}
                >
                  {c}
                </button>
              ))}
            </div>
            <p className="text-xs text-slate-600">
              Up to 10 recent in-stock products, shared across the selected
              categories.
            </p>
            <button
              className={primary}
              disabled={!file || !subject.trim() || !selected.length}
              onClick={() => submit(false)}
            >
              <Mail size={17} />
              Preview campaign
            </button>
          </fieldset>
          {preview && (
            <div className="mt-5 grid gap-4 border-t border-slate-200 pt-4">
              <strong>
                {preview.count} eligible recipients · {preview.ids.length}{" "}
                products
              </strong>
              <p>
                Excluded {preview.invalid} invalid, {preview.duplicates}{" "}
                duplicate and {preview.excluded} unsubscribed addresses.
              </p>
              <label className="flex items-start gap-2">
                <input
                  className="mt-1"
                  type="checkbox"
                  checked={consent}
                  onChange={(e) => setConsent(e.target.checked)}
                />
                I confirm these contacts agreed to receive BVNS marketing
                emails.
              </label>
              <button
                className={primary}
                disabled={!preview.count || !consent || busy || !enabled}
                onClick={() => submit(true)}
              >
                <Send size={17} />
                Send to {preview.count} recipients
              </button>
            </div>
          )}
          {busy && (
            <p role="status" className="mt-3">
              Processing campaign…
            </p>
          )}
          {error && (
            <p role="alert" className="mt-3 text-red-700">
              {error}
            </p>
          )}
          {notice && (
            <p role="status" className="mt-3 text-green-700">
              {notice}
            </p>
          )}
        </section>
        <section className={card}>
          <h2 className="mb-4 font-semibold">Email preview</h2>
          {preview ? (
            <>
              <p className="mb-3 break-words">{subject}</p>
              <iframe
                title="BVNS campaign preview"
                sandbox=""
                referrerPolicy="no-referrer"
                className="h-[610px] w-full rounded-lg border border-slate-100"
                srcDoc={preview.html}
              />
            </>
          ) : (
            <div className="grid min-h-72 place-content-center justify-items-center gap-3 rounded-xl bg-slate-50 p-6 text-center text-slate-500">
              <Mail size={36} />
              <p>
                Choose your audience and categories to preview the email before
                sending.
              </p>
            </div>
          )}
        </section>
      </div>
      <section className={card}>
        <div className="mb-4 flex justify-between">
          <h2 className="font-semibold">Recent campaigns</h2>
          <button
            className="flex items-center gap-2 text-indigo-700"
            onClick={refresh}
          >
            <RefreshCw size={15} />
            Refresh
          </button>
        </div>
        {!jobs.length ? (
          <p>No campaigns yet.</p>
        ) : (
          <div className="overflow-auto">
            <table className="w-full text-left">
              <thead>
                <tr>
                  {["Subject", "Created", "Accepted by Resend", "Status"].map(
                    (x) => (
                      <th className="p-3" key={x}>
                        {x}
                      </th>
                    ),
                  )}
                </tr>
              </thead>
              <tbody>
                {jobs.map((j) => (
                  <tr className="border-t border-slate-100" key={j.id}>
                    <td className="p-3">{j.campaign_subject}</td>
                    <td className="p-3">
                      {new Date(j.created_at).toLocaleString("en-KE")}
                    </td>
                    <td className="p-3">
                      {j.accepted_count} / {j.recipient_count}
                    </td>
                    <td className="p-3">
                      {j.completed_at
                        ? j.accepted_count === j.recipient_count
                          ? "Complete"
                          : "Finished with skips"
                        : Date.parse(j.lease_until) > checkedAt
                          ? "Processing"
                          : "Queued / awaiting retry"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
