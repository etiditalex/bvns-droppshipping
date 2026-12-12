export const FULFILMENT_STATUSES = ["new", "ordered", "shipped", "delivered", "cancelled", "refunded"] as const;

export type FulfilmentStatus = (typeof FULFILMENT_STATUSES)[number];
