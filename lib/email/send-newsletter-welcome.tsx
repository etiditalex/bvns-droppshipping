import "server-only";

import { createHash } from "node:crypto";
import { render } from "@react-email/render";
import NewsletterWelcomeEmail from "@/emails/newsletter-welcome";
import { deliverEmail } from "@/lib/email/deliver";

export const NEWSLETTER_WELCOME_SUBJECT = "You're on the BVNS list";

export async function sendNewsletterWelcome(to: string) {
  const email = <NewsletterWelcomeEmail />;
  const [html, text] = await Promise.all([render(email), render(<NewsletterWelcomeEmail />, { plainText: true })]);
  return deliverEmail({
    to,
    subject: NEWSLETTER_WELCOME_SUBJECT,
    html,
    text,
    // Let Resend deduplicate concurrent submissions and retries for this address.
    idempotencyKey: `newsletter-welcome-v2-${createHash("sha256").update(to).digest("hex")}`,
    logLabel: "Newsletter welcome",
  });
}
