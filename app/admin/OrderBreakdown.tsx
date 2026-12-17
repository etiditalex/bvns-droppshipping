import type { OrderRow } from "./AdminClient";
import { formatKes } from "@/lib/dropship/catalog";

type Line = OrderRow["items"][number];
const money = (n: number | null) => (n === null ? "Unavailable" : formatKes(n));
function supplier(item: Line) {
  return item.source === "ebay"
    ? "eBay"
    : item.source === "aliexpress"
      ? "AliExpress"
      : "Own stock";
}
function totals(items: Line[]) {
  let sales = 0,
    cost = 0,
    known = items.length > 0;
  for (const item of items) {
    sales += item.unit_price_kes * item.quantity;
    const unit = item.supplier_unit_cost_kes;
    if (!unit || unit < 0 || supplier(item) === "Own stock") known = false;
    else cost += unit * item.quantity;
  }
  return {
    sales,
    cost: known ? cost : null,
    profit: known ? sales - cost : null,
  };
}
function active(order: OrderRow) {
  return (
    order.status === "paid" &&
    !["cancelled", "refunded"].includes(order.fulfilment_status)
  );
}
function lines(order: OrderRow) {
  return Array.isArray(order.items) ? order.items : [];
}
export function OrderFigures({ order }: { order: OrderRow }) {
  if (!active(order))
    return (
      <>
        <td>&mdash;</td>
        <td>&mdash;</td>
      </>
    );
  const items = lines(order);
  const { profit } = totals(items);
  const { cost } = totals(items.filter((i) => supplier(i) !== "Own stock"));
  return (
    <>
      <td>{money(cost)}</td>
      <td>{money(profit)}</td>
    </>
  );
}

export function OrderBreakdown({ order }: { order: OrderRow }) {
  const items = lines(order);
  const suppliers = ["AliExpress", "eBay"]
    .map((name) => ({ name, group: items.filter((i) => supplier(i) === name) }))
    .filter((s) => s.group.length);
  const imported = items.filter((i) => supplier(i) !== "Own stock");
  const cell = "px-3 py-3 text-right whitespace-nowrap";
  return (
    <section className="mb-5 rounded-2xl border border-slate-200 bg-white p-5 text-sm">
      <h2 className="text-lg font-semibold">
        Supplier costs and estimated gross profit
      </h2>
      {!active(order) ? (
        <p className="mt-2 text-slate-600">
          Only paid orders that have not been cancelled or refunded show a
          profit breakdown.
        </p>
      ) : (
        <>
          <p className="mt-1 text-slate-600">
            Customer delivery charge of {formatKes(order.shipping_kes ?? 0)} is
            excluded. Confirm the final supplier quote before paying.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left">
              <caption className="pb-2 text-left font-semibold">
                Supplier totals
              </caption>
              <thead className="bg-slate-50">
                <tr>
                  <th className="p-3">Supplier</th>
                  {["Item sales", "Supplier cost", "Gross profit"].map((s) => (
                    <th key={s} className={cell}>
                      {s}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {[...suppliers, { name: "All imports", group: imported }].map(
                  ({ name, group }) => {
                    const t = totals(group);
                    return (
                      <tr
                        key={name}
                        className="border-b border-slate-100 last:font-semibold"
                      >
                        <td className="p-3">{name}</td>
                        <td className={cell}>{money(t.sales)}</td>
                        <td className={cell}>{money(t.cost)}</td>
                        <td className={cell}>{money(t.profit)}</td>
                      </tr>
                    );
                  },
                )}
              </tbody>
            </table>
          </div>
          <div className="mt-5 overflow-x-auto">
            <table className="w-full text-left">
              <caption className="pb-2 text-left font-semibold">
                Products in this order
              </caption>
              <thead className="bg-slate-50">
                <tr>
                  <th className="p-3">Product</th>
                  {[
                    "Qty",
                    "Cost each",
                    "Sold each",
                    "Supplier cost",
                    "Gross profit",
                  ].map((s) => (
                    <th key={s} className={cell}>
                      {s}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {items.map((item, i) => {
                  const t = totals([item]);
                  return (
                    <tr key={i} className="border-b border-slate-100">
                      <td className="min-w-44 p-3">
                        {item.name}
                        <small className="block text-slate-500">
                          {supplier(item)}{" "}
                          {[item.size, item.color].filter(Boolean).join(" / ")}
                        </small>
                      </td>
                      <td className={cell}>{item.quantity}</td>
                      <td className={cell}>
                        {money(
                          t.cost === null
                            ? null
                            : (item.supplier_unit_cost_kes ?? null),
                        )}
                      </td>
                      <td className={cell}>{money(item.unit_price_kes)}</td>
                      <td className={cell}>{money(t.cost)}</td>
                      <td className={cell}>{money(t.profit)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="mt-3 text-xs leading-5 text-slate-600">
            Estimates use costs saved at checkout. They exclude payment fees,
            taxes and delivery costs outside the recorded supplier price.
            Supplier costs do not indicate whether the supplier has already been
            paid. Own stock and older orders without saved costs have no profit
            estimate.
          </p>
        </>
      )}
    </section>
  );
}
