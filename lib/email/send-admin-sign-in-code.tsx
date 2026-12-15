import "server-only";

import { render } from "@react-email/render";
import AdminSignInCodeEmail from "@/emails/admin-sign-in-code";
import { deliverEmail } from "@/lib/email/deliver";

export const ADMIN_SIGN_IN_SUBJECT = "Your BVNS sign-in code";

export async function sendAdminSignInCode(to: string, code: string, idempotencyKey: string) {
  const email = <AdminSignInCodeEmail code={code} />;
  const [html, text] = await Promise.all([render(email), render(<AdminSignInCodeEmail code={code} />, { plainText: true })]);
  const sent = await deliverEmail({
    to,
    subject: ADMIN_SIGN_IN_SUBJECT,
    html,
    text,
    idempotencyKey,
    logLabel: "Admin sign-in email",
  });
  if (sent.error === "The email could not be sent.") return { id: null, error: "The sign-in email could not be sent." };
  return sent;
}
