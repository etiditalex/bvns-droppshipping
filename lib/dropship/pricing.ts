export type PricingRule = {
  mode: "tiers" | "markup" | "margin";
  rate: number;
  minimum: number;
};
export const anchors = [
  [0, 0],
  [500, 300],
  [1000, 500],
  [2000, 800],
  [5000, 1750],
  [10000, 3000],
  [20000, 5000],
  [50000, 10000],
  [100000, 15000],
];
export function retail(cost: number, rule: PricingRule) {
  if (cost <= 0) return 0;
  const rate = Math.round(rule.rate * 100);
  let extra = (cost * rate) / (rule.mode === "margin" ? 10000 - rate : 10000);
  if (rule.mode === "tiers") {
    extra = (cost * 15) / 100;
    for (let i = 1; i < anchors.length; i++) {
      const [x, y] = anchors[i],
        [prev, profit] = anchors[i - 1];
      if (cost <= x) {
        extra = profit + ((cost - prev) * (y - profit)) / (x - prev);
        break;
      }
    }
  }
  return cost + Math.max(rule.minimum, Math.ceil(extra));
}
