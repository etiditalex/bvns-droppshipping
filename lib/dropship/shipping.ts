/** Flat delivery fee in KES added at checkout (0 = free). Shown in the cart, so it is a public env value. */
export const SHOP_SHIPPING_KES = Math.max(0, Math.trunc(Number(process.env.NEXT_PUBLIC_SHOP_SHIPPING_KES ?? 0)) || 0);

export const KENYA_DELIVERY = { min: 14, max: 30 } as const;
export const DELIVERY_WINDOW = `${KENYA_DELIVERY.min}\u2013${KENYA_DELIVERY.max} days`;
