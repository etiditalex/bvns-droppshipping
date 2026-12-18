import { NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { sendNewsletterWelcome } from "@/lib/email/send-newsletter-welcome";
import { checkNewsletterRateLimit, getClientIp } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export async function POST(req: Request) {
  const limit = checkNewsletterRateLimit(getClientIp(req));
  if (!limit.allowed) {
    return NextResponse.json(
      { error: "Too many sign-ups. Try again in a few minutes." },
      {
        status: 429,
        headers: limit.retryAfter
          ? { "Retry-After": String(limit.retryAfter) }
          : undefined,
      },
    );
  }

  const body = (await req.json().catch(() => null)) as {
    email?: unknown;
  } | null;
  const email =
    typeof body?.email === "string" ? body.email.trim().toLowerCase() : "";
  if (!EMAIL_PATTERN.test(email) || email.length > 200) {
    return NextResponse.json(
      { error: "Enter a valid email address." },
      { status: 400 },
    );
  }

  const admin = adminClient();
  if (!admin)
    return NextResponse.json(
      { error: "Newsletter unavailable." },
      { status: 503 },
    );
  const { data, error } = await admin
    .from("newsletter_subscribers")
    .upsert({ email }, { onConflict: "email", ignoreDuplicates: true })
    .select("email");
  if (error)
    return NextResponse.json(
      { error: "Newsletter unavailable." },
      { status: 503 },
    );
  if (!data.length) return NextResponse.json({ ok: true });
  const sent = await sendNewsletterWelcome(email);
  if (sent.error)
    return NextResponse.json(
      { error: sent.error },
      { status: sent.error === "Email is not configured." ? 500 : 502 },
    );
  return NextResponse.json({ ok: true });
}
