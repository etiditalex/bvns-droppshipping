import { requireAdmin } from "@/lib/admin-auth";
import { refreshShop } from "@/lib/shop-cache";

async function pricing(req: Request) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const table = auth.admin.from("shop_pricing");
  let query;
  if (req.method === "PUT") {
    const body = await req.json().catch(() => null);
    const { mode, rate, minimum } = body ?? {};
    if (
      !["tiers", "margin", "markup"].includes(mode) ||
      !Number.isFinite(rate) ||
      rate < 0 ||
      rate > (mode === "margin" ? 90 : 300) ||
      Number(rate.toFixed(2)) !== rate ||
      !Number.isInteger(minimum) ||
      minimum < 0 ||
      minimum > 1000000
    )
      return Response.json(
        { error: "Check the percentage and minimum amount." },
        { status: 400 },
      );
    query = table
      .update({ mode, rate, minimum })
      .eq("id", 1)
      .select("mode,rate,minimum");
  } else query = table.select("mode,rate,minimum").eq("id", 1);
  const { data, error } = await query.single();
  if (error || !data)
    return Response.json(
      {
        error:
          "Could not access pricing. Check that database/pricing.sql has been applied and retry.",
      },
      { status: 503 },
    );
  if (req.method === "PUT") refreshShop();
  const { data: audit } = await auth.admin
    .from("shop_pricing_audit")
    .select("source,listings,matched,missing_cost");
  return Response.json(
    { ...data, audit },
    {
      headers: { "Cache-Control": "private, no-store" },
    },
  );
}
export { pricing as GET, pricing as PUT };
