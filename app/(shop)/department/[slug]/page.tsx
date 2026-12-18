import { cache } from "react";
import { DELIVERY_WINDOW } from "@/lib/dropship/shipping";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import JsonLd from "@/components/JsonLd";
import { DepartmentFeed } from "@/components/shop/CatalogFeed";
import { catalogPage } from "@/lib/dropship/catalog-page";
import { getShopDepartments } from "@/lib/dropship/departments-server";
import {
  productPath,
  shopDepartmentPath,
  shopDepartmentUrl,
} from "@/lib/dropship/shop-search";

import { pageMetadata } from "@/lib/seo";
import { SITE_URL } from "@/lib/site";

export const revalidate = 300;

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<{ page?: string | string[] }>;
};
const load = cache(async (slug: string, raw: string) => {
  if (!/^[1-9]\d{0,7}$/.test(raw)) notFound();
  const page = Number(raw);
  const department = (await getShopDepartments()).find((d) => d.slug === slug);
  if (!department) notFound();
  const initial = await catalogPage(
    new URLSearchParams({
      department: department.id,
      offset: String((page - 1) * 24),
    }),
  );
  if (page > 1 && !initial.products.length) notFound();
  const suffix = page > 1 ? "?page=" + page : "";
  return {
    department,
    initial,
    page,
    path: shopDepartmentPath(department) + suffix,
    url: shopDepartmentUrl(department) + suffix,
  };
});
async function resolvePage({ params, searchParams }: Props) {
  const { page } = await searchParams;
  if (Array.isArray(page)) notFound();
  return load((await params).slug, page ?? "1");
}
export async function generateMetadata(props: Props): Promise<Metadata> {
  const { department, initial, page, path } = await resolvePage(props);
  const suffix = page > 1 ? " | Page " + page : "";
  const name = department.title.replace(/ in Kenya$/i, "");
  return pageMetadata({
    title: name + " in Kenya" + suffix + " | BVNS",
    description:
      "Shop " +
      name +
      " in Kenya at BVNS. Compare prices in KSh, check availability and order online. Estimated delivery takes " +
      DELIVERY_WINDOW +
      "." +
      suffix,
    path,
    index: initial.products.length > 0,
    image: initial.products.find((p) => p.image)?.image,
    imageAlt: department.title,
  });
}
export default async function DepartmentPage(props: Props) {
  const { department, initial, page, url } = await resolvePage(props);
  const products = initial.products;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": url + "#collection",
    inLanguage: "en-KE",
    publisher: { "@id": SITE_URL + "/#store" },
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
        position: (page - 1) * 24 + index + 1,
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
            <span className="text-ink">
              {department.title.replace(" in Kenya", "")}
            </span>
          </nav>
          <h1 className="text-left text-3xl font-bold text-ink">
            {department.title}
          </h1>
          <p className="mt-2 max-w-2xl text-left text-base text-ink-muted">
            {department.description}
          </p>
          <DepartmentFeed
            key={url}
            initial={initial}
            department={department.id}
          />
        </div>
      </div>
    </>
  );
}
