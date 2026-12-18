import { sitemapIndex, temporarilyUnavailable } from "@/lib/sitemaps";
export async function GET() {
  try {
    return await sitemapIndex();
  } catch {
    return temporarilyUnavailable();
  }
}
