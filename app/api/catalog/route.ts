import { catalogPage } from "@/lib/dropship/catalog-page";
export async function GET(req: Request) {
  const params = new URL(req.url).searchParams;
  const offset = Number(params.get("offset") || 0);
  if (
    !Number.isSafeInteger(offset) ||
    offset < 0 ||
    offset > Number.MAX_SAFE_INTEGER - 256 ||
    (params.get("q") || "").length > 300 ||
    (params.get("department") || "").length > 160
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
