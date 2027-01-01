import { catalogPage } from "@/lib/dropship/catalog-page";
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const offset = Number(params.get("offset") || 0);
  const ids = params.get("ids");
  if (
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    offset > Number.MAX_SAFE_INTEGER - 256 ||
    (params.get("q") || "").length > 300 ||
    (params.get("department") || "").length > 160 ||
    (ids !== null &&
      (ids.length > 400 ||
        !/^\d+(,\d+){0,29}$/.test(ids) ||
        ids.split(",").some((id) => !Number.isSafeInteger(Number(id)) || Number(id) <= 0)))
  )
    return Response.json(
      { error: "Invalid catalogue request." },
      { status: 400 },
    );
  try {
    return Response.json(await catalogPage(params), {
      headers: { "Cache-Control": "private, no-store" },
    });
  } catch (error) {
    console.error("Could not load catalog page:", error);
    return Response.json(
      { error: "Could not load products. Please try again." },
      { status: 503 },
    );
  }
}
