import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { ADMIN_PRODUCT_COLUMNS, parseProductInput } from "@/lib/product-input";
import { refreshShop } from "@/lib/shop-cache";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ id: string }> };

function parseId(raw: string): number | null {
  const id = Math.trunc(Number(raw));
  return Number.isFinite(id) && id > 0 ? id : null;
}

export async function PATCH(req: Request, { params }: Params) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "Unknown product." }, { status: 404 });

  const parsed = parseProductInput(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });

  const { data, error } = await auth.admin
    .from("products")
    .update(parsed.value)
    .eq("id", id)
    .select(ADMIN_PRODUCT_COLUMNS)
    .maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Unknown product." }, { status: 404 });
  refreshShop();
  return NextResponse.json({ product: data });
}

export async function DELETE(req: Request, { params }: Params) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  const id = parseId((await params).id);
  if (!id) return NextResponse.json({ error: "Unknown product." }, { status: 404 });

  const { error } = await auth.admin.from("products").delete().eq("id", id);
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  refreshShop();
  return NextResponse.json({ deleted: id });
}
