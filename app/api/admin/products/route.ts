import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { ADMIN_PRODUCT_COLUMNS, parseProductInput } from "@/lib/product-input";
import { refreshShop } from "@/lib/shop-cache";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;

  const params = new URL(req.url).searchParams;
  const page = Number(params.get("page") || 1);
  const q = (params.get("q") || "").trim();
  const source = params.get("source") || "all";
  if (
    !Number.isSafeInteger(page) ||
    page < 1 ||
    page > 10000000 ||
    q.length > 240 ||
    !["all", "aliexpress", "ebay", "catalog", "suppliers"].includes(source)
  )
    return NextResponse.json(
      { error: "Invalid catalog filters." },
      { status: 400 },
    );
  const db = auth.admin;
  const count = () =>
    db.from("products").select("id", { count: "exact", head: true });
  const headers = { "Cache-Control": "private, no-store" };
  if (params.has("summary")) {
    const start = new Date(
      Math.floor((Date.now() + 10800000) / 86400000) * 86400000 - 10800000,
    ).toISOString();
    const results = await Promise.all([
      count(),
      count().eq("source", "aliexpress"),
      count().eq("source", "ebay"),
      count().in("source", ["aliexpress", "ebay"]).gte("created_at", start),
    ]);
    if (results.some((r) => r.error || r.count == null))
      return NextResponse.json(
        { error: "Could not count listings." },
        { status: 500 },
      );
    const [total, aliexpress, ebay, today] = results.map((r) => r.count ?? 0);
    return NextResponse.json({ total, aliexpress, ebay, today }, { headers });
  }
  let rows = db
    .from("products")
    .select(ADMIN_PRODUCT_COLUMNS, { count: "exact" });
  if (source === "suppliers") rows = rows.in("source", ["aliexpress", "ebay"]);
  else if (source !== "all") rows = rows.eq("source", source);
  if (q) {
    // Quote the search pattern as one PostgREST value, including punctuation in supplier URLs.
    const term = JSON.stringify("%" + q.replace(/[\\%_]/g, "\\$&") + "%");
    rows = rows.or(
      ["name", "category", "source_product_id", "source_url"]
        .map((k) => k + ".ilike." + term)
        .join(","),
    );
  }
  const from = (page - 1) * 50;
  const {
    data,
    error,
    count: total,
  } = await rows
    .order("sort_order")
    .order("id", { ascending: false })
    .range(from, from + 49);
  if (error)
    return NextResponse.json(
      { error: "Could not read the catalog." },
      { status: 500 },
    );
  return NextResponse.json(
    { products: data ?? [], total: total ?? 0 },
    { headers },
  );
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const body = (await req.json().catch(() => null)) as {
    confirm?: string;
  } | null;
  if (body?.confirm !== "DELETE") {
    return NextResponse.json(
      { error: "Confirmation missing." },
      { status: 400 },
    );
  }
  let deleted = 0;
  for (;;) {
    const { data, error: readError } = await auth.admin
      .from("products")
      .select("id")
      .order("id")
      .limit(200);
    if (readError)
      return NextResponse.json({ error: readError.message }, { status: 500 });
    const ids = (data ?? [])
      .map((row) => Number(row.id))
      .filter((id) => Number.isInteger(id) && id > 0);
    if ((data?.length ?? 0) > 0 && ids.length === 0) {
      return NextResponse.json(
        { error: "Product ids could not be read." },
        { status: 500 },
      );
    }
    if (ids.length === 0) break;
    const { error } = await auth.admin.from("products").delete().in("id", ids);
    if (error)
      return NextResponse.json({ error: error.message }, { status: 500 });
    deleted += ids.length;
    if (ids.length < 200) break;
  }
  if (deleted > 0) refreshShop();
  return NextResponse.json({ deleted });
}

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;

  const parsed = parseProductInput(await req.json().catch(() => null));
  if (!parsed.ok)
    return NextResponse.json({ error: parsed.error }, { status: 400 });

  const { data, error } = await auth.admin
    .from("products")
    .insert({ ...parsed.value, source: "catalog" })
    .select(ADMIN_PRODUCT_COLUMNS)
    .single();
  if (error)
    return NextResponse.json({ error: error.message }, { status: 500 });
  refreshShop();
  return NextResponse.json({ product: data });
}
