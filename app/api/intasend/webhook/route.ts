import { NextRequest, NextResponse } from "next/server";
import { adminClient } from "@/lib/supabase/admin";
import { ORDER_REFERENCE_PATTERN } from "@/lib/orders";
import { settleOrder } from "@/lib/intasend";
import { checkOrderStatusRateLimit, getClientIp } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  if (!checkOrderStatusRateLimit(getClientIp(req)).allowed) return new Response(null,{status:429});
  const event = await req.json().catch(() => null);
  if (typeof event?.api_ref !== "string" || !ORDER_REFERENCE_PATTERN.test(event.api_ref) ||
      typeof event.invoice_id !== "string") return new Response(null,{status:400});
  // Events only trigger a fresh provider lookup. Never trust the supplied amount or state.
  const admin = adminClient();
  if (!admin) return new Response(null,{status:503});
  const result = await settleOrder(admin,event.api_ref,undefined,event.invoice_id).catch(()=>null);
  return NextResponse.json({received:true},{status: !result || (event.state === "COMPLETE" && result === "pending") ? 503 : 200});
}
