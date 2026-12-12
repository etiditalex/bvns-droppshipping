/**
 * Public checkout: never surface raw API, DB, or provider errors.
 * Use {@link PaymentClientError} only for simple client-side validation the user can fix.
 */

export const GENERIC_PAYMENT_FAILURE =
  "We couldn't start your payment. Please try again in a moment. If it keeps happening, contact us.";

/** Safe to show — fixed wording only, no server/provider text. */
export class PaymentClientError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PaymentClientError";
  }
}

export function messageForPaymentFailure(err: unknown): string {
  if (err instanceof PaymentClientError) return err.message;
  return GENERIC_PAYMENT_FAILURE;
}
