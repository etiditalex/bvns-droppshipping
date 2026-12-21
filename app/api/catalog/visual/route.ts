import sharp from "sharp";
import { unstable_cache } from "next/cache";
import { canOptimizeRemoteImage, displayImage } from "@/lib/image-hosts";
import { publicClient } from "@/lib/supabase/public";
import { storeTitle } from "@/lib/dropship/store-title";

const batch = 24;
const fingerprint = unstable_cache(
  async (src: string) => {
    const preview = displayImage(src, 400);
    const url = new URL(preview);
    if (
      !canOptimizeRemoteImage(preview) ||
      url.port ||
      url.username ||
      url.password ||
      url.protocol !== "https:"
    )
      throw Error("Unsupported host");
    const response = await fetch(url, {
      redirect: "error",
      signal: AbortSignal.timeout(3500),
      cache: "no-store",
    });
    const reader = response.body?.getReader();
    if (
      !response.ok ||
      !reader ||
      !/^image\/(jpeg|png|webp|avif)/i.test(
        response.headers.get("content-type") || "",
      )
    ) {
      await reader?.cancel();
      throw Error("Image unavailable");
    }
    const chunks: Uint8Array[] = [];
    let bytes = 0;
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      bytes += value.length;
      if (bytes > 5000000) {
        await reader.cancel();
        throw Error("Image too large");
      }
      chunks.push(value);
    }
    const source = sharp(Buffer.concat(chunks), {
      limitInputPixels: 16000000,
    })
      .rotate()
      .flatten({ background: "#fff" });
    const thumb = async (image: sharp.Sharp) =>
      image
        .resize(12, 12, { fit: "fill" })
        .toColourspace("srgb")
        .raw()
        .toBuffer();
    try {
      return (await thumb(source.clone().trim({ background: "#ffffff", threshold: 28 }))).toString(
        "base64",
      );
    } catch {
      return (await thumb(source)).toString("base64");
    }
  },
  ["catalog-rgb-v3"],
  { revalidate: 86400 },
);

export async function GET(req: Request) {
  const page = Number(new URL(req.url).searchParams.get("page"));
  if (!Number.isSafeInteger(page) || page < 0 || page > 100000)
    return new Response(null, { status: 400 });
  const db = publicClient();
  if (!db) return new Response(null, { status: 503 });
  const { data, error } = await db
    .from("products")
    .select("id,name,source,image_url,shop_price")
    .eq("is_active", true)
    .eq("in_stock", true)
    .gt("shop_price", 0)
    .like("image_url", "https://%")
    .order("orders_count", { ascending: false })
    .order("id", { ascending: false })
    .range(page * batch, page * batch + batch);
  if (error || !data) return new Response(null, { status: 503 });
  const items = [];
  for (let i = 0; i < Math.min(batch, data.length); i += 8) {
    if (req.signal.aborted) return new Response(null, { status: 499 });
    const group = await Promise.allSettled(
      data.slice(i, i + 8).map(async (row) => ({
        id: row.id,
        name: row.source === "catalog" ? row.name : storeTitle(row.name),
        image: row.image_url,
        price: row.shop_price,
        rgb: await fingerprint(row.image_url),
      })),
    );
    for (const result of group)
      if (result.status === "fulfilled") items.push(result.value);
  }
  return Response.json(
    { items, more: data.length > batch },
    {
      headers: {
        "Cache-Control": items.length
          ? "public, s-maxage=300, stale-while-revalidate=600"
          : "no-store",
      },
    },
  );
}
