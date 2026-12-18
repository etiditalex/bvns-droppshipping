import { adminClient } from "@/lib/supabase/admin";
function page(message: string, status = 200) {
  return new Response(
    `<!doctype html><html lang="en"><meta name="viewport" content="width=device-width, initial-scale=1"><title>BVNS newsletter</title><main style="font:17px Arial;text-align:center;margin:15vh auto"><h1>BVNS Hot Deals</h1>${message}</main></html>`,
    {
      status,
      headers: {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        "X-Robots-Tag": "noindex",
      },
    },
  );
}
export function GET() {
  return page(
    '<form method="post"><p>Stop receiving BVNS marketing emails?</p><button style="background:#1674ce;color:white;border:none;padding:14px 28px">Unsubscribe</button></form>',
  );
}
export async function POST(req: Request) {
  const token = new URL(req.url).searchParams.get("token");
  if (!token || !/^([a-f0-9]{8}-)([a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(token))
    return page("Invalid link.", 400);
  const db = adminClient();
  if (db) {
    const { error, data } = await db
      .from("newsletter_subscribers")
      .update({ unsubscribed_at: new Date().toISOString() })
      .eq("unsubscribe_token", token)
      .select("unsubscribe_token");
    if (!error && data.length)
      return page("You have unsubscribed from BVNS marketing emails.");
  }
  return page(
    "We could not update your preferences. Please contact info@bvns.co.ke.",
    503,
  );
}
