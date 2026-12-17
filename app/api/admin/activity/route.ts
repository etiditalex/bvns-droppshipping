import { requireAdmin } from "@/lib/admin-auth";
import { isIP } from "node:net";

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const reply = (body: object, status = 200) =>
    Response.json(body, {
      status,
      headers: { "Cache-Control": "private, no-store" },
    });
  const params = new URL(req.url).searchParams;
  const failed = () =>
    reply(
      {
        error:
          "Activity data is unavailable. Check the site activity migration.",
      },
      503,
    );
  if (params.get("view") === "ip") {
    const page = Number(params.get("page") || 1);
    const ip = params.get("ip")?.trim();
    if (
      !Number.isSafeInteger(page) ||
      page < 1 ||
      page > 10000000 ||
      (ip && !isIP(ip))
    )
      return reply({ error: "Enter a valid page or IP address." }, 400);
    const from = (page - 1) * 15;
    let q = auth.admin
      .from("site_views")
      .select("id,ip,page,created_at,device", { count: "exact" })
      .gte("created_at", new Date(Date.now() - 30 * 86400000).toISOString());
    if (ip) q = q.eq("ip", ip);
    const { data, error, count } = await q
      .order("created_at", { ascending: false })
      .order("id", { ascending: false })
      .range(from, from + 14);
    return error ? failed() : reply({ rows: data, total: count });
  }
  const days = Number(params.get("days") || 7);
  if (![1, 7, 30].includes(days))
    return reply({ error: "Invalid period." }, 400);
  const { data, error } = await auth.admin.rpc("bvns_activity", {
    p_days: days,
  });
  return error ? failed() : reply(data);
}
