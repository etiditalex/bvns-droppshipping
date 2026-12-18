import { sitemapPart, temporarilyUnavailable } from "@/lib/sitemaps";
export async function GET(
  _: Request,
  { params }: { params: Promise<{ part: string }> },
) {
  try {
    return await sitemapPart((await params).part);
  } catch {
    return temporarilyUnavailable();
  }
}
