import { customer } from "@/lib/customer";
import { adminClient } from "@/lib/supabase/admin";
import { getClientIp, checkOrderStatusRateLimit } from "@/lib/rate-limit";

const reply = (data: unknown, status = 200) =>
  Response.json(data, {
    status,
    headers: { "Cache-Control": "private, no-store" },
  });

async function feedback(req: Request) {
  const id = Number(new URL(req.url).searchParams.get("product"));
  if (!Number.isSafeInteger(id) || id < 1) return reply(null, 400);
  const write = req.method === "POST";
  if (
    write &&
    (req.headers.get("sec-fetch-site") !== "same-origin" ||
      !req.headers.get("content-type")?.startsWith("application/json"))
  )
    return reply(null, 403);
  if (write && !checkOrderStatusRateLimit(getClientIp(req)).allowed)
    return reply(null, 429);
  const db = adminClient();
  if (!db) return reply(null, 503);
  const user = await customer();
  if (write && !user) return reply(null, 401);
  const form = write ? await req.json().catch(() => null) : null;
  if (
    write &&
    (!Number.isInteger(form?.stars) ||
      form.stars < 1 ||
      form.stars > 5 ||
      typeof form.matches !== "boolean")
  )
    return reply(null, 400);
  const { data, error } = await db.rpc("bvns_product_feedback", {
    p_product: id,
    p_customer: user?.id ?? null,
    p_stars: form?.stars ?? null,
    p_matches: form?.matches ?? null,
  });
  if (error) return reply(null, error.code === "42501" ? 403 : 503);
  return reply(data, data ? 200 : 404);
}

export { feedback as GET, feedback as POST };
