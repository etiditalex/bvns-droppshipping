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
