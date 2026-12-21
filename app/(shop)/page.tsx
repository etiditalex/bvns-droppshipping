import { Suspense } from "react";
import ProductCard from "@/components/shop/ProductCard";
import ShopClient from "./ShopClient";
import JsonLd from "@/components/JsonLd";
import ShopDropshipGuide from "@/components/ShopDropshipGuide";
import { catalogPage } from "@/lib/dropship/catalog-page";
import { getShopDepartments } from "@/lib/dropship/departments-server";
import { productPath, shopDepartmentUrl } from "@/lib/dropship/shop-search";

import { pageMetadata, SITE_DESCRIPTION, SITE_TITLE } from "@/lib/seo";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const revalidate = 300;

export const metadata = pageMetadata({
  title: SITE_TITLE,
  description: SITE_DESCRIPTION,
  path: "/",
});

export default async function HomePage() {
  const [initial, departments, tvs, shoes, deals] = await Promise.all([
    catalogPage(new URLSearchParams("home=1")),
    getShopDepartments(),
    ...["q=tv", "q=shoes", "sort=discount"].map((filter) =>
      catalogPage(new URLSearchParams("home=1&" + filter), 4),
    ),
  ]);
  const promotions = [
    ...new Map(
      [
        ...tvs.products,
        ...shoes.products,
        ...deals.products,
        ...initial.products,
      ].map((p) => [p.id, p]),
    ).values(),
  ];
  const items = initial.products;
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
        mainEntity: { "@id": SITE_URL + "/#products" },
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
        "@id": SITE_URL + "/#products",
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
      <Suspense
        fallback={
          <div className="shop-market" aria-busy="true">
            <div className="market-wrap">
              <div className="market-grid">
                {items.map((product, index) => (
                  <ProductCard
                    key={product.id}
                    product={product}
                    priority={index < 4}
                  />
                ))}
              </div>
            </div>
          </div>
        }
      >
        <ShopClient
          promotions={promotions}
          departments={departments}
          initial={initial}
        />
      </Suspense>
      <ShopDropshipGuide />
    </>
  );
}
