import {getShopDepartments} from "@/lib/dropship/departments-server";
import { llmsFullTxt } from "@/lib/seo";

export const revalidate = 3600;

export async function GET() {
  return new Response(llmsFullTxt(await getShopDepartments()), {
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=3600",
      "X-Robots-Tag": "noindex",
    },
  });
}
