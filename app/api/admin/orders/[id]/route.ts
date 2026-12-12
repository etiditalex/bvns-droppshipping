import { NextResponse } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import { FULFILMENT_STATUSES } from "@/lib/fulfilment";

export const dynamic = "force-dynamic";

export async function PATCH(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const auth = await requireAdmin(req);
  if ("error" in auth) return auth.error;

  const id = Math.trunc(Number((await params).id));
  if (!Number.isFinite(id) || id <= 0) return NextResponse.json({ error: "Unknown order." }, { status: 404 });

  const body = ((await req.json().catch(() => null)) ?? {}) as Record<string, unknown>;
  const update: Record<string, string | null> = {};
  if (typeof body.fulfilment_status === "string") {
    if (!(FULFILMENT_STATUSES as readonly string[]).includes(body.fulfilment_status)) {
      return NextResponse.json({ error: "Unknown fulfilment status." }, { status: 400 });
    }
    update.fulfilment_status = body.fulfilment_status;
  }
  if (typeof body.supplier_order_ref === "string") update.supplier_order_ref = body.supplier_order_ref.trim().slice(0, 120) || null;
  if (typeof body.admin_note === "string") update.admin_note = body.admin_note.trim().slice(0, 1000) || null;
  if (Object.keys(update).length === 0) return NextResponse.json({ error: "Nothing to update." }, { status: 400 });

  const { data, error } = await auth.admin.from("orders").update(update).eq("id", id).select("id").maybeSingle();
  if (error) return NextResponse.json({ error: error.message }, { status: 500 });
  if (!data) return NextResponse.json({ error: "Unknown order." }, { status: 404 });
  return NextResponse.json({ updated: id });
}
