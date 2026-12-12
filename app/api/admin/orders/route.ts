import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";

export const dynamic = "force-dynamic";

const ORDER_COLUMNS =
  "id,reference,status,fulfilment_status,customer_name,email,phone,delivery_town,delivery_address,customer_notes,items,subtotal_kes,shipping_kes,total_kes,paid_amount_kes,currency,supplier_order_ref,admin_note,paid_at,created_at";

const STATUS_FILTERS = new Set(["pending", "paid", "failed", "review"]);

export async function GET(req: NextRequest) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;

  const status = req.nextUrl.searchParams.get("status") ?? "";
  let query = auth.admin.from("orders").select(ORDER_COLUMNS).order("created_at", { ascending: false }).limit(200);
  if (STATUS_FILTERS.has(status)) query = query.eq("status", status);

  const { data, error } = await query;
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  return NextResponse.json({ orders: data ?? [] }, { headers: { "Cache-Control": "no-store" } });
}
