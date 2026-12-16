import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { ADMIN_PRODUCT_COLUMNS, parseProductInput } from "@/lib/product-input";
import { refreshShop } from "@/lib/shop-cache";

export const dynamic = "force-dynamic";

export async function GET(req: Request) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;

  const { data, error } = await auth.admin
    .from("products")
    .select(ADMIN_PRODUCT_COLUMNS)
    .order("sort_order", { ascending: true })
    .order("id", { ascending: false })
    .limit(2000);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ products: data ?? [] });
}

export async function DELETE(req: Request) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const body = (await req.json().catch(() => null)) as { confirm?: string } | null;
  if (body?.confirm !== "DELETE") {
    return NextResponse.json({ error: "Confirmation missing." }, { status: 400 });
  }
  let deleted = 0;
  for (;;) {
    const { data, error: readError } = await auth.admin.from("products").select("id").order("id").limit(200);
    if (readError) return NextResponse.json({ error: readError.message }, { status: 500 });
    const ids = (data ?? []).map((row) => Number(row.id)).filter((id) => Number.isInteger(id) && id > 0);
    if ((data?.length ?? 0) > 0 && ids.length === 0) {
      return NextResponse.json({ error: "Product ids could not be read." }, { status: 500 });
    }
    if (ids.length === 0) break;
    const { error } = await auth.admin.from("products").delete().in("id", ids);
    if (error) return NextResponse.json({ error: error.message }, { status: 500 });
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
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const { data, error } = await auth.admin
    .from("products")
    .insert({ ...parsed.value, source: "catalog" })
    .select(ADMIN_PRODUCT_COLUMNS)
    .single();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  refreshShop();
  return NextResponse.json({ product: data });
}
