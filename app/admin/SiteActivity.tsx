"use client";
import { useEffect, useState } from "react";
import { Activity, Globe, RefreshCw } from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
type Report = {
  visits: number;
  views: number;
  ips: number;
  recent: number;
  bots: number;
  daily: { day: string; views: number; visits: number }[];
  pages: { page: string; hits: number }[];
  devices: { device: string; hits: number }[];
  rows: {
    id: number;
    ip: string | null;
    page: string;
    created_at: string;
    device: string;
  }[];
  total: number;
};
type Props = {
  api: (path: string, init?: RequestInit) => Promise<Record<string, unknown>>;
  ip: boolean;
};
const time = new Intl.DateTimeFormat("en-GB", {
  timeZone: "Africa/Nairobi",
  day: "numeric",
  month: "short",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});
export default function SiteActivity({ api, ip }: Props) {
  const [days, setDays] = useState(7);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("");
  const [revision, refresh] = useState(0);
  const [result, setResult] = useState<{
    url: string;
    asOf?: number;
    data?: Report;
    error?: string;
  }>();
  const url =
    "/api/admin/activity?" +
    (ip
      ? "view=ip&page=" + page + "&ip=" + encodeURIComponent(filter)
      : "days=" + days);
  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const data = await api(url);
        if (active) setResult({ url, asOf: Date.now(), data: data as Report });
      } catch (e) {
        if (active)
          setResult({
            url,
            error: e instanceof Error ? e.message : "Could not load activity.",
          });
      }
    }
    void load();
    const timer = window.setInterval(() => {
      if (!ip && !document.hidden) void load();
    }, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [api, url, revision, ip]);
  const data = result?.url === url ? result.data : undefined;
  const pages = Math.max(1, Math.ceil((data?.total || 0) / 15));
  const daily = Array.from({ length: days }, (_, i) => {
    const day = new Date(
      (result?.asOf ?? 0) + 10800000 - (days - i - 1) * 86400000,
    )
      .toISOString()
      .slice(0, 10);
    const entry = data?.daily?.find((d) => d.day === day);
    return {
      date: day.slice(5).split("-").reverse().join("/"),
      Visits: entry?.visits || 0,
      Views: entry?.views || 0,
    };
  });
  return (
    <div className="space-y-5">
      <div className="desk-row">
        <h1 className="desk-title !mb-0">
          {ip ? "IP activity" : "Site Activity"}
        </h1>
        <div className="flex items-center gap-3">
          {!ip && (
            <select
              aria-label="Reporting period"
              value={days}
              onChange={(e) => setDays(Number(e.target.value))}
            >
              <option value="1">Today</option>
              <option value="7">Last 7 days</option>
              <option value="30">Last 30 days</option>
            </select>
          )}
          <button
            className="flex items-center gap-2 rounded-lg bg-white p-3 text-sm"
            onClick={() => {
              setResult(undefined);
              refresh((n) => n + 1);
            }}
          >
            <RefreshCw size={16} /> Refresh
          </button>
        </div>
      </div>
      <p className="text-sm text-gray-600">
        {ip
          ? "One row per recorded page view over the last 30 days. Times are in Kenya time (EAT). IP addresses can be shared."
          : "A visit ends after 30 minutes of inactivity. Known bots are counted separately. Updates every minute in Kenya time."}
      </p>
      {ip && (
        <form
          className="flex flex-wrap gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            setFilter(search.trim());
            setPage(1);
          }}
        >
          <input
            className="min-w-0 rounded-lg border px-4 py-2"
            aria-label="IP address"
            placeholder="IPv4 or IPv6 address"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
          <button className="rounded-lg bg-[#604bf3] px-4 py-2 text-white">
            Filter
          </button>
          <button
            type="button"
            className="p-2"
            onClick={() => {
              setFilter("");
              setSearch("");
              setPage(1);
            }}
          >
            Clear
          </button>
        </form>
      )}
      {result?.url === url && result.error ? (
        <p role="alert" className="text-red-700">
          {result.error}
        </p>
      ) : !data ? (
        <p role="status">Loading activity...</p>
      ) : ip ? (
        <section className="desk-card desk-orders">
          <div className="desk-row">
            <h2>
              <Globe size={19} /> IP log
            </h2>
            <span>{data.total.toLocaleString()} records</span>
          </div>
          <div className="overflow-x-auto">
            <table>
              <thead>
                <tr>
                  {["Time (EAT)", "IP address", "Page", "Device"].map((v) => (
                    <th key={v}>{v}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {data.rows.map((r) => (
                  <tr key={r.id} style={{ cursor: "default" }}>
                    <td>{time.format(new Date(r.created_at))}</td>
                    <td className="font-mono">{r.ip || "Unavailable"}</td>
                    <td>{r.page}</td>
                    <td>{r.device}</td>
                  </tr>
                ))}
                {!data.rows.length && (
                  <tr>
                    <td colSpan={4}>No visits found.</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
          <footer className="flex-wrap">
            <button disabled={page === 1} onClick={() => setPage(page - 1)}>
              Previous
            </button>
            Page {page} of {pages}
            <button disabled={page >= pages} onClick={() => setPage(page + 1)}>
              Next
            </button>
          </footer>
        </section>
      ) : (
        <>
          <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
            {Object.entries({
              Visits: data.visits,
              "Page views": data.views,
              "Distinct IPs": data.ips,
              "Visits in last 5 min": data.recent,
            }).map(([label, value]) => (
              <section key={label} className="desk-card desk-stat">
                <span className="text-gray-600">{label}</span>
                <strong className="mt-2 block">{value.toLocaleString()}</strong>
              </section>
            ))}
          </div>
          <section className="desk-card">
            <div className="desk-row">
              <h2 className="flex items-center gap-2">
                <Activity size={19} /> Store traffic
              </h2>
              <div className="desk-legend">
                <span>Visits</span>
                <span>Page views</span>
              </div>
            </div>
            <div style={{ height: 245 }}>
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={daily}>
                  <CartesianGrid vertical={false} strokeDasharray="4 4" />
                  <XAxis dataKey="date" tick={{ fontSize: 11 }} />
                  <YAxis allowDecimals={false} width={38} />
                  <Tooltip />
                  <Bar
                    dataKey="Visits"
                    fill="#6854e8"
                    maxBarSize={44}
                    radius={[4, 4, 0, 0]}
                  />
                  <Bar
                    dataKey="Views"
                    fill="#ee9d19"
                    maxBarSize={44}
                    radius={[4, 4, 0, 0]}
                  />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>
          <div className="grid gap-4 md:grid-cols-2">
            <section className="desk-card">
              <h2>Top pages</h2>
              {!data.pages.length && (
                <p className="mt-4">No views recorded yet.</p>
              )}
              {data.pages.map((r) => (
                <p className="mt-4 flex justify-between gap-4" key={r.page}>
                  <span className="break-all">
                    {r.page === "/" ? "Homepage" : r.page}
                  </span>
                  <b>{r.hits}</b>
                </p>
              ))}
            </section>
            <section className="desk-card">
              <h2>Page views by device</h2>
              {data.devices.map((r) => (
                <div className="mt-4" key={r.device}>
                  <div className="flex justify-between">
                    <span>{r.device}</span>
                    <b>{r.hits}</b>
                  </div>
                  <div className="mt-2 h-2 rounded bg-gray-100">
                    <div
                      className="h-full rounded bg-[#6854e8]"
                      style={{ width: (100 * r.hits) / data.views + "%" }}
                    />
                  </div>
                </div>
              ))}
              <p className="mt-6 text-gray-600">
                Excluded bot views &middot; {data.bots}
              </p>
            </section>
          </div>
        </>
      )}
    </div>
  );
}
