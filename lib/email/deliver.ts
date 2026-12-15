import "server-only";

import { readFile } from "node:fs/promises";
import path from "node:path";
import { Resend } from "resend";

export const EMAIL_LOGO_CID = "bvns-logo";

const logoPath = path.join(process.cwd(), "public", "brand", "bvns-logo.jpg");

export function resendFrom(): string {
  return process.env.RESEND_FROM?.trim() || "BVNS <security@mail.bvns.co.ke>";
}

export async function deliverEmail(input: {
  to: string;
  subject: string;
  html: string;
  text: string;
  idempotencyKey: string;
  logLabel: string;
}): Promise<{ id: string | null; error: string | null }> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  if (!apiKey) return { id: null, error: "Email is not configured." };

  const logo = await readFile(logoPath);
  const resend = new Resend(apiKey);
  let waitMs = 400;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      const { data, error, headers } = await resend.emails.send(
        {
          from: resendFrom(),
          to: input.to,
          subject: input.subject,
          html: input.html,
          text: input.text,
          attachments: [
            {
              filename: "bvns-logo.jpg",
              content: logo,
              contentType: "image/jpeg",
              contentId: EMAIL_LOGO_CID,
            },
          ],
        },
        { idempotencyKey: input.idempotencyKey }
      );

      if (!error) {
        console.info(input.logLabel, data?.id);
        return { id: data?.id ?? null, error: null };
      }

      const status = error.statusCode ?? 0;
      console.error(input.logLabel, error.name, status);
      if ((status !== 429 && status < 500) || attempt === 2) return { id: null, error: "The email could not be sent." };
      await delay(retryAfterMs(headers) ?? waitMs);
    } catch (cause) {
      console.error(input.logLabel, cause instanceof Error ? cause.name : "Error");
      if (attempt === 2) return { id: null, error: "The email could not be sent." };
      await delay(waitMs);
    }
    waitMs *= 2;
  }

  return { id: null, error: "The email could not be sent." };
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
