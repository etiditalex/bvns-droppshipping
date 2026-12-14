import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { render } from "@react-email/render";
import { Resend } from "resend";
import AdminSignInCodeEmail, { ADMIN_SIGN_IN_LOGO_CID } from "@/emails/admin-sign-in-code";

export const ADMIN_SIGN_IN_SUBJECT = "Your BVNS sign-in code";

const logoPath = path.join(process.cwd(), "public", "brand", "bvns-logo.jpg");

export async function renderAdminSignInCode(code: string, logoSrc = `cid:${ADMIN_SIGN_IN_LOGO_CID}`) {
  const email = <AdminSignInCodeEmail code={code} logoSrc={logoSrc} />;
  const [html, text] = await Promise.all([render(email), render(email, { plainText: true })]);
  return { html, text };
}

/**
 * Sends the admin sign-in code. The logo is an inline attachment (cid:bvns-logo),
 * so the header image is part of the message rather than a remote URL.
 * Retries network errors, 429, and 5xx. The same idempotency key will not send twice.
 */
export async function sendAdminSignInCode(to: string, code: string, idempotencyKey: string) {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return { id: null, error: "Email is not configured." };

  const from = process.env.RESEND_FROM?.trim() || "BVNS <security@mail.bvns.co.ke>";
  const logo = await readFile(logoPath);
  const { html, text } = await renderAdminSignInCode(code);
  const resend = new Resend(apiKey);

  let waitMs = 400;
  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const { data, error, headers } = await resend.emails.send(
        {
          from,
          to,
          subject: ADMIN_SIGN_IN_SUBJECT,
          html,
          text,
          attachments: [
            {
              filename: "bvns-logo.jpg",
              content: logo,
              contentType: "image/jpeg",
              contentId: ADMIN_SIGN_IN_LOGO_CID,
            },
          ],
        },
        { idempotencyKey }
      );

      if (!error) {
        console.info("Admin sign-in email sent", data?.id);
        return { id: data?.id ?? null, error: null };
      }

      const status = error.statusCode ?? 0;
      const retryable = status === 429 || status >= 500;
      console.error("Admin sign-in email failed", error.name, status);
      if (!retryable || attempt === 2) return { id: null, error: "The sign-in email could not be sent." };
      await delay(retryAfterMs(headers) ?? waitMs);
    } catch (cause) {
      console.error("Admin sign-in email request failed", cause instanceof Error ? cause.name : "Error");
      if (attempt === 2) return { id: null, error: "The sign-in email could not be sent." };
      await delay(waitMs);
    }
    waitMs *= 2;
  }

  return { id: null, error: "The sign-in email could not be sent." };
}

function retryAfterMs(headers: Record<string, string> | null): number | null {
  const raw = headers?.["retry-after"] ?? headers?.["Retry-After"];
  const seconds = Number(raw);
  if (!Number.isFinite(seconds) || seconds < 0) return null;
  return Math.min(seconds * 1000, 8_000);
}

function delay(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}
