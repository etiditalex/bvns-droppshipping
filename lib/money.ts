export type Currency = "KES" | "USD";
export const minimumCharge = { KES: 300 };
export function quote(
  lines: { price: number; quantity: number }[],
  delivery: number,
) {
  const subtotal = lines.reduce(
    (sum, line) => sum + line.price * 100 * line.quantity,
    0,
  );
  const shipping = delivery * 100;
  return { subtotal, shipping, total: subtotal + shipping };
}
export function display(amount: number, currency: Currency) {
  return currency === "USD"
    ? "US$" +
        (amount / 100).toLocaleString("en-US", {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        })
    : "KSh " + (amount / 100).toLocaleString("en-KE");
}
export function usdCents(kesMinor: number, rate: number) {
  const scaled = Math.round(rate * 10000);
  if (
    !Number.isSafeInteger(kesMinor * 10000) ||
    !Number.isSafeInteger(scaled) ||
    scaled <= 0
  )
    return 0;
  return Math.round((kesMinor * 10000) / scaled);
}
