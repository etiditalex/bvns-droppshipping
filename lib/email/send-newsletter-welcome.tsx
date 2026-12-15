import "server-only";

import { randomUUID } from "node:crypto";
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
    idempotencyKey: `newsletter-${randomUUID()}`,
    logLabel: "Newsletter welcome",
  });
}
