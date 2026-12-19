"use client";
import { useState } from "react";
import {
  Users,
  ChartColumn,
  ShoppingCart,
  ArrowUpRight,
  ArrowDownRight,
  ChevronRight,
} from "lucide-react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from "recharts";
import type { OrderRow } from "./AdminClient";
const purple = "#6854e8",
  orange = "#ee9d19";
const day = 86400000;
const compact = (v: number) =>
  new Intl.NumberFormat("en", {
    notation: "compact",
    maximumFractionDigits: 1,
  }).format(v);
const tick = { fontSize: 11, fill: "#787987" };
const axis = { tick, axisLine: false, tickLine: false };
function summary(orders: OrderRow[], start: number, end: number) {
  const within = (date: string) =>
    Date.parse(date) >= start && Date.parse(date) < end;
  const placed = orders.filter((o) => within(o.created_at));
  const paid = orders.filter(
    (o) => o.status === "paid" && within(o.paid_at || o.created_at),
  );
  return {
    Customers: new Set(
      placed
        .map((o) => o.email?.trim().toLowerCase() || o.phone)
        .filter(Boolean),
    ).size,
    Sales: paid.reduce((s, o) => s + Number(o.total_kes), 0),
    Orders: placed.length,
    Paid: paid.length,
  };
}
export function DashboardStats({
  asOf,
  orders,
  loading,
  awaiting,
  onQueue,
}: {
  asOf: number;
  orders: OrderRow[];
  loading: boolean;
  awaiting: OrderRow[];
  onQueue: () => void;
}) {
  const [days, setDays] = useState(7);
  // Kenya uses UTC+3 throughout the year.
  const end = (Math.floor((asOf + 10800000) / day) + 1) * day - 10800000;
  const start = end - days * day;
  const step = days === 1 ? day / 12 : day;
  const points = Array.from({ length: days === 1 ? 12 : days }, (_, i) => {
    const at = start + i * step;
    return {
      label: new Intl.DateTimeFormat("en-GB", {
        timeZone: "Africa/Nairobi",
        ...(days === 1
          ? { hour: "2-digit", minute: "2-digit" }
          : { month: "short", day: "numeric" }),
      }).format(at),
      ...summary(orders, at, at + step),
    };
  });
  const today = summary(orders, end - day, end),
    yesterday = summary(orders, end - day * 2, end - day);
  const fresh = awaiting.filter((o) => o.fulfilment_status === "new").length;
  const week = Array.from({ length: 7 }, (_, i) => {
    const at = end - (7 - i) * day;
    return {
      label: new Date(at + 10800000).toUTCString().slice(0, 3),
      ...summary(orders, at, at + day),
    };
  });
  return (
    <div className="desk-grid">
      {(["Customers", "Sales", "Orders"] as const).map((key, i) => {
        const Icon = [Users, ChartColumn, ShoppingCart][i],
          change = today[key] - yesterday[key],
          Arrow = change < 0 ? ArrowDownRight : ArrowUpRight;
        return (
          <section key={key} className="desk-card desk-stat">
            <span className={"desk-icon tone" + i}>
              <Icon size={20} />
            </span>
            <div className="desk-spark" aria-hidden title="Last seven days">
              <ResponsiveContainer width="100%" height="100%" minWidth={40} minHeight={40}>
                <LineChart
                  data={week}
                  margin={{ top: 5, right: 2, bottom: 4, left: 2 }}
                >
                  <Line
                    dataKey={key}
                    type="monotone"
                    stroke={change < 0 ? "#ee596a" : purple}
                    strokeWidth={2}
                    dot={false}
                    isAnimationActive={false}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
            <p>{["Customers today", "Paid sales today", "Orders today"][i]}</p>
            <strong title={today[key].toLocaleString("en-KE")}>
              {loading ? "…" : (i === 1 ? "KSh " : "") + compact(today[key])}
            </strong>
            <div className="desk-delta">
              <span className={change < 0 ? "down" : ""}>
                {!!change && <Arrow size={13} />}
                {loading
                  ? "…"
                  : yesterday[key]
                    ? Math.abs(Math.round((100 * change) / yesterday[key])) +
                      "%"
                    : change
                      ? "New"
                      : "0%"}
              </span>
              vs yesterday
            </div>
          </section>
        );
      })}
      <section className="desk-card desk-summary">
        <div className="desk-row">
          <h2>Sales Summary</h2>
          <select
            aria-label="Sales period"
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
          >
            <option value={1}>Today</option>
            <option value={7}>Last 7 days</option>
            <option value={30}>Last 30 days</option>
          </select>
        </div>
        <div className="desk-legend">
          <span>Sales (KSh)</span>
          <span>Orders</span>
        </div>
        <div style={{ height: 205 }}>
          <ResponsiveContainer width="100%" height="100%" minWidth={120} minHeight={160}>
            <LineChart
              data={points}
              margin={{ top: 8, right: 0, bottom: 2, left: 0 }}
            >
              <CartesianGrid
                strokeDasharray="4 5"
                vertical={false}
                stroke="#e5e6ef"
              />
              <XAxis {...axis} dataKey="label" minTickGap={18} dy={8} />
              <YAxis
                {...axis}
                width={40}
                tickFormatter={compact}
                domain={[0, (max: number) => max || 1]}
              />
              <YAxis
                {...axis}
                yAxisId="orders"
                orientation="right"
                width={28}
                allowDecimals={false}
                domain={[0, (max: number) => max || 1]}
              />
              <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
              <Line
                name="Sales (KSh)"
                dataKey="Sales"
                type="monotone"
                stroke={purple}
                strokeWidth={3}
                dot={false}
              />
              <Line
                dataKey="Orders"
                type="monotone"
                yAxisId="orders"
                stroke={orange}
                strokeWidth={3}
                dot={false}
              />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
      <section className="desk-card desk-queue">
        <h2>Awaiting fulfilment</h2>
        <p>Paid orders in progress</p>
        <button onClick={onQueue} aria-label="View awaiting fulfilment">
          {loading ? "…" : awaiting.length}
          <ChevronRight size={19} />
        </button>
        <p>
          {fresh} new &middot; {awaiting.length - fresh} ordered
        </p>
        <div className="desk-area">
          <h3>Paid orders &middot; Last 7 days</h3>
          <div style={{ height: 210 }}>
            <ResponsiveContainer width="100%" height="100%" minWidth={120} minHeight={160}>
              <AreaChart
                data={week}
                margin={{ top: 10, right: 12, left: 0, bottom: 3 }}
              >
                <defs>
                  <linearGradient id="desk-fill" x1="0" x2="0" y1="0" y2="1">
                    <stop stopColor={purple} stopOpacity=".44" />
                    <stop offset="100%" stopColor={purple} stopOpacity=".06" />
                  </linearGradient>
                </defs>
                <CartesianGrid vertical={false} stroke="#efeff5" />
                <XAxis {...axis} dataKey="label" dy={6} />
                <YAxis
                  {...axis}
                  width={26}
                  allowDecimals={false}
                  domain={[0, (max: number) => max || 1]}
                />
                <Tooltip contentStyle={{ borderRadius: 10, fontSize: 12 }} />
                <Area
                  dataKey="Paid"
                  type="monotone"
                  stroke={purple}
                  strokeWidth={2}
                  fill="url(#desk-fill)"
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </section>
    </div>
  );
}
