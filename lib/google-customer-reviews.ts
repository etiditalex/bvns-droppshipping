import { KENYA_DELIVERY } from "@/lib/dropship/shipping";

/** Google Merchant Center ID supplied for Customer Reviews opt-in. */
export const GOOGLE_CUSTOMER_REVIEWS_MERCHANT_ID = 5949522635;

export const GOOGLE_CUSTOMER_REVIEWS_COUNTRY = "KE";

function kenyaDay(date: Date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Nairobi",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

/** Latest Kenya delivery day Google should wait for before sending the survey. */
export function estimatedDeliveryDate(from: string | Date | null | undefined) {
  const start = from ? new Date(from) : new Date();
  const base = Number.isNaN(start.getTime()) ? new Date() : start;
  return kenyaDay(new Date(base.getTime() + KENYA_DELIVERY.max * 24 * 60 * 60 * 1000));
}
