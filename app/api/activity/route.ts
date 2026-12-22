import { NextRequest, NextResponse } from "next/server";
import { randomBytes, createHmac } from "node:crypto";
import { isIP } from "node:net";
import { adminClient } from "@/lib/supabase/admin";
import { getClientIp, checkActivityLimit } from "@/lib/rate-limit";

export async function POST(req: NextRequest) {
  const empty = (status = 204) =>
    new NextResponse(null, {
      status,
      headers: { "Cache-Control": "no-store" },
    });
  if (
    req.headers.get("origin") !== req.nextUrl.origin ||
    req.headers.get("content-type") !== "application/json" ||
    Number(req.headers.get("content-length")) > 512
  )
    return empty(403);
  const ip = getClientIp(req);
  if (!checkActivityLimit(ip).allowed) return empty(429);
  const db = adminClient();
  if (!db) return empty(503);
  const body = await req.json().catch(() => null);
  const path = body?.path;
  if (
    typeof path !== "string" ||
    !/^\/(?:account|cart|contact|cookies|privacy|shipping|terms|product\/\d{1,16}|department\/[a-z0-9-]{1,90})?$/.test(
      path,
    )
  )
    return empty(400);
  const page = path === "/" && body.search === true ? "/search" : path;
  const ua = req.headers.get("user-agent") || "";
  const device = /bot|crawler|spider|headless|preview/i.test(ua)
    ? "Bot"
    : /ipad|tablet|android(?!.*mobile)/i.test(ua)
      ? "Tablet"
      : /mobile|iphone/i.test(ua)
        ? "Phone"
        : "Desktop";
  const cookie = req.cookies.get("bvns_visit")?.value;
  const id =
    cookie && /^[a-f0-9]{48}$/.test(cookie)
      ? cookie
      : randomBytes(24).toString("hex");
  const hash = (v: string) =>
    createHmac("sha256", process.env.SUPABASE_SERVICE_ROLE_KEY!)
      .update("bvns-activity:" + v)
      .digest("hex");
  const allowed = await db.rpc("bvns_allow", {
    p_bucket: "views:" + hash(ip),
    p_cap: 180,
    p_seconds: 60,
  });
  if (allowed.error) return empty(503);
  if (!allowed.data) return empty(429);
  if (body.event !== undefined) {
    if (
      !["click", "cart", "broken"].includes(body.event) ||
      !Number.isSafeInteger(body.productId) ||
      body.productId < 1
    )
      return empty(400);
    if (device === "Bot" || !cookie || cookie !== id) return empty();
    const { error } = await db
      .from("storefront_events")
      .upsert(
        { product_id: body.productId, event: body.event, visit: hash(id) },
        { onConflict: "day,product_id,event,visit", ignoreDuplicates: true },
      );
    return empty(error ? 503 : 204);
  }
  const { error } = await db
    .from("site_views")
    .insert({ visit: hash(id), ip: isIP(ip) ? ip : null, page, device });
  if (error) return empty(503);
  const res = empty();
  res.cookies.set("bvns_visit", id, {
    maxAge: 1800,
    path: "/api/activity",
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "strict",
  });
  return res;
}

export async function DELETE(req: NextRequest) {
  if (req.headers.get("origin") !== req.nextUrl.origin)
    return new NextResponse(null, { status: 403 });
  const response = new NextResponse(null, { status: 204 });
  response.cookies.set("bvns_visit", "", {
    path: "/api/activity",
    maxAge: 0,
    httpOnly: true,
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}
