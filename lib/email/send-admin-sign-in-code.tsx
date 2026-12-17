import "server-only";

import { copyLink } from "./copy-code";
import { render } from "@react-email/render";
import AdminSignInCodeEmail from "@/emails/admin-sign-in-code";
import { deliverEmail } from "@/lib/email/deliver";

export const ADMIN_SIGN_IN_SUBJECT = "Your BVNS sign-in code";

export async function sendAdminSignInCode(
  to: string,
  code: string,
  idempotencyKey: string,
) {
  const html = await renderCodeEmail(code, false);
  const text = `Your BVNS sign-in code is ${code}. It expires in 10 minutes. Never share it.`;
  const sent = await deliverEmail({
    to,
    subject: ADMIN_SIGN_IN_SUBJECT,
    html,
    text,
    idempotencyKey,
    logLabel: "Admin sign-in email",
  });
  if (sent.error === "The email could not be sent.")
    return { id: null, error: "The sign-in email could not be sent." };
  return sent;
}

export function renderCodeEmail(code: string, customer: boolean) {
  return render(
    <AdminSignInCodeEmail
      code={code}
      customer={customer}
      copyUrl={copyLink(code)}
    />,
  );
}
