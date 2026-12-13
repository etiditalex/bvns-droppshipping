import { Suspense } from "react";
import type { Metadata } from "next";
import ShopClient from "./ShopClient";
import ShopDropshipGuide from "@/components/ShopDropshipGuide";
import { loadActiveProducts, type Product } from "@/lib/dropship/catalog";
import { getShopDepartments } from "@/lib/dropship/departments-server";
import { productPath, shopDepartmentUrl } from "@/lib/dropship/shop-search";
import { publicClient } from "@/lib/supabase/public";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const revalidate = 300;

const SHOP_DESCRIPTION =
  "Shop fashion, phones, electronics, computers, beauty, shoes, bags, and watches in Kenya. Prices in Kenya shillings. Pay by card or mobile money.";

export const metadata: Metadata = {
  title: { absolute: `${SITE_NAME} | Shop online in Kenya` },
  description: SHOP_DESCRIPTION,
  alternates: { canonical: SITE_URL },
};

async function fetchProducts(): Promise<Product[]> {
  const supabase = publicClient();
  if (!supabase) return [];
  try {
    return await loadActiveProducts(supabase);
  } catch {
    return [];
  }
}

export default async function HomePage() {
  const [items, departments] = await Promise.all([fetchProducts(), getShopDepartments()]);
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      { "@type": "WebSite", name: SITE_NAME, url: SITE_URL, description: SHOP_DESCRIPTION },
      {
        "@type": "ItemList",
        name: "Shop departments",
        itemListElement: departments.map((department, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: department.title,
          description: department.description,
          url: shopDepartmentUrl(department),
        })),
      },
      {
        "@type": "ItemList",
        name: SITE_NAME,
        itemListElement: items.slice(0, 50).map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: item.name,
          image: item.image,
          url: `${SITE_URL}${productPath(item.id)}`,
        })),
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <Suspense fallback={<div className="min-h-[50vh]" aria-busy="true" />}>
        <ShopClient departments={departments} initialProducts={items} />
      </Suspense>
      <ShopDropshipGuide />
    </>
  );
}
