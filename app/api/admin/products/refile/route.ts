import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { refileStoredProducts } from "@/lib/dropship/import-category";
import { refreshShop } from "@/lib/shop-cache";

export const dynamic = "force-dynamic";

export async function POST(req: Request) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;
  try {
    const result = await refileStoredProducts(auth.admin);
    if (result.updated > 0) refreshShop();
    return NextResponse.json(result);
  } catch (error) {
    const message = error instanceof Error ? error.message : "Could not sort the products.";
    return NextResponse.json({ error: message }, { status: 500 });
  }
}
