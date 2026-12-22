import { requireAdmin } from "@/lib/admin-auth";
import { refreshShop } from "@/lib/shop-cache";
import { snapshot, dayNumber } from "@/lib/dropship/storefront-server";
import {
  valid,
  rank,
  classify,
  type Settings,
} from "@/lib/dropship/storefront";
async function manager(req: Request) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const input =
    req.method === "GET" ? null : await req.json().catch(() => null);
  if (req.method !== "GET" && !valid(input))
    return Response.json(
      { error: "Check percentages, product IDs and pins." },
      { status: 400 },
    );
  try {
    const { rows, settings, metrics, ready } = await snapshot();
    const config: Settings = input
      ? {
          weights: input.weights,
          bands: input.bands,
          pins: input.pins,
          exclude: input.exclude,
          rotate: input.rotate,
          behavior: input.behavior,
        }
      : settings;
    const ids = rank(rows, config, metrics, dayNumber());
    if (req.method === "PUT") {
      if (!ready)
        return Response.json(
          { error: "Apply database/storefront.sql in Supabase first." },
          { status: 503 },
        );
      const { error } = await auth.admin
        .from("storefront_settings")
        .update({ config })
        .eq("id", 1)
        .select("id")
        .single();
      if (error) throw Error();
      refreshShop();
    }
    const url = new URL(req.url),
      q = url.searchParams.get("q")?.trim().toLowerCase() || "";
    const offset = Math.max(0, Number(url.searchParams.get("offset")) || 0);
    const map = new Map(rows.map((r) => [r.id, r]));
    const describe = (id: number) => {
      const p = map.get(id);
      return {
        id,
        name: p?.name || "Unavailable product",
        price: p?.shop_price || 0,
        image: p?.image_url || "",
        group: p ? classify(p.name, p.category) : 4,
        ...metrics[id],
      };
    };
    const all = [
      ...new Set([...config.pins, ...config.exclude, ...ids, ...map.keys()]),
    ];
    const matches = q
      ? all.filter(
          (id) =>
            String(id) === q || map.get(id)?.name.toLowerCase().includes(q),
        )
      : all;
    return Response.json(
      {
        ready,
        config,
        total: ids.length,
        preview: ids.slice(0, 24).map(describe),
        matches: matches.length,
        products: matches.slice(offset, offset + 16).map(describe),
      },
      { headers: { "Cache-Control": "private, no-store" } },
    );
  } catch {
    return Response.json(
      {
        error:
          "Could not access storefront settings. Check the database connection and migration.",
      },
      { status: 503 },
    );
  }
}
export { manager as GET, manager as PUT, manager as POST };
