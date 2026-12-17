import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import JsonLd from "@/components/JsonLd";
import {DepartmentFeed} from "@/components/shop/CatalogFeed";
import {catalogPage} from "@/lib/dropship/catalog-page";
import { getShopDepartments } from "@/lib/dropship/departments-server";
import { productPath, shopDepartmentPath, shopDepartmentUrl } from "@/lib/dropship/shop-search";

import { pageMetadata } from "@/lib/seo";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const revalidate = 300;

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const department = (await getShopDepartments()).find((entry) => entry.slug === slug);
  if (!department) return { title: "Shop department" };
  const title = `${department.title} | ${SITE_NAME}`;
  return pageMetadata({
    title,
    description: department.description,
    path: shopDepartmentPath(department),
    keywords: [department.query, department.title, SITE_NAME],
  });
}

export default async function DepartmentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const department = (await getShopDepartments()).find((entry) => entry.slug === slug);
  if (!department) notFound();
  const initial=await catalogPage(new URLSearchParams({department:department.id}));
  const products=initial.products;
  const url = shopDepartmentUrl(department);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: department.title,
    description: department.description,
    url,
    isPartOf: { "@id": `${SITE_URL}/#website` },
    breadcrumb: {
      "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Shop", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: department.title, item: url },
      ],
    },
    mainEntity: {
      "@type": "ItemList",
      name: department.title,
      itemListElement: products.slice(0, 24).map((item, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: item.name,
        url: `${SITE_URL}${productPath(item.id)}`,
        image: item.image || undefined,
      })),
    },
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <div>
        <div className="mx-auto w-full max-w-[1440px] px-4 py-8 md:px-12 lg:px-20">
          <nav className="mb-4 text-sm text-ink-muted">
            <Link href="/" className="font-semibold hover:text-forest">
              Shop
            </Link>
            <span className="px-1.5">/</span>
            <span className="text-ink">{department.title.replace(" in Kenya", "")}</span>
          </nav>
          <h1 className="text-left text-3xl font-bold text-ink">{department.title}</h1>
          <p className="mt-2 max-w-2xl text-left text-base text-ink-muted">{department.description}</p>
          <DepartmentFeed initial={initial} department={department.id}/>
        </div>
      </div>
    </>
  );
}
