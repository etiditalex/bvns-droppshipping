export function costInKes(raw: unknown, currency: unknown, rate: number) {
  const amount = String(raw ?? "").trim();
  if (!/^\d+(?:\.\d+)?$/.test(amount)) return null;
  const code = String(currency ?? "")
    .trim()
    .toUpperCase();
  const multiplier =
    code === "KES" ? 1 : code === "USD" && rate >= 50 && rate <= 400 ? rate : 0;
  const cost = Math.ceil(Number(amount) * multiplier);
  return cost > 0 && cost <= 2147483647 ? cost : null;
}

export function canCharge(
  saved: number,
  selling: number,
  quote: number | null,
) {
  return (
    quote !== null &&
    quote > 0 &&
    saved === quote &&
    Number.isSafeInteger(selling) &&
    selling >= quote
  );
}

// The affiliate feed can quote less than the Kenyan retail page. A verified
// floor protects both imports and rechecks. Override with ID=KES pairs.
export function aliCost(id: string, quote: number | null) {
  if (quote === null) return null;
  const floors = process.env.ALIEXPRESS_COST_FLOORS ?? "1005009806803482=653";
  for (const pair of floors.split(",")) {
    const [key, value] = pair.trim().split("=");
    if (key === id) {
      const floor = costInKes(value, "KES", 1);
      return floor === null ? null : Math.max(quote, floor);
    }
  }
  return quote;
}
