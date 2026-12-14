import { Suspense } from "react";
import ShopClient from "./ShopClient";
import JsonLd from "@/components/JsonLd";
import ShopDropshipGuide from "@/components/ShopDropshipGuide";
import { loadActiveProducts, type Product } from "@/lib/dropship/catalog";
import { getShopDepartments } from "@/lib/dropship/departments-server";
import { productPath, shopDepartmentUrl } from "@/lib/dropship/shop-search";
import { publicClient } from "@/lib/supabase/public";
import { pageMetadata, SITE_DESCRIPTION, SITE_TITLE } from "@/lib/seo";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const revalidate = 300;

export const metadata = pageMetadata({
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  path: "/",
});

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
      {
        "@type": "WebPage",
        "@id": `${SITE_URL}/#webpage`,
        url: SITE_URL,
        name: SITE_TITLE,
        description: SITE_DESCRIPTION,
        inLanguage: "en-KE",
        isPartOf: { "@id": `${SITE_URL}/#website` },
        about: { "@id": `${SITE_URL}/#store` },
        speakable: { "@type": "SpeakableSpecification", cssSelector: ["#faq"] },
      },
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
          image: item.image || undefined,
          url: `${SITE_URL}${productPath(item.id)}`,
        })),
      },
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <Suspense fallback={<div className="min-h-[50vh]" aria-busy="true" />}>
        <ShopClient departments={departments} initialProducts={items} />
      </Suspense>
      <ShopDropshipGuide />
    </>
  );
}
