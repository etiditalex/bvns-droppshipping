import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import JsonLd from "@/components/JsonLd";
import ProductClient from "./ProductClient";
import {
  formatKes,
  loadProductById,
  mapProductRow,
  PUBLIC_COLUMNS,
} from "@/lib/dropship/catalog";
import {
  departmentForProduct,
  productPath,
  shopDepartmentUrl,
} from "@/lib/dropship/shop-search";
import { publicClient } from "@/lib/supabase/public";
import { kenyaOffer, pageMetadata } from "@/lib/seo";
import { DELIVERY_WINDOW } from "@/lib/dropship/shipping";
import { SITE_URL } from "@/lib/site";

export const revalidate = 300;

function asNumberId(raw: string | undefined): number | null {
  if (!raw || !/^[1-9]\d*$/.test(raw)) return null;
  const n = Number(raw);
  if (!Number.isSafeInteger(n) || n <= 0) return null;
  return n;
}

const fetchProductById = cache(async (id: number) => {
  const supabase = publicClient();
  if (!supabase) return null;
  return loadProductById(supabase, id);
});

export async function generateMetadata({
  params,
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id: idRaw } = await params;
  const id = asNumberId(idRaw);
  if (!id) return { title: "Product" };

  const product = await fetchProductById(id);
  if (!product) return { title: "Product" };

  const name = product.name.replace(/\s+/g, " ").trim();
  const short = (limit: number) =>
    name.length <= limit
      ? name
      : name.slice(0, limit).replace(/\s+\S*$/, "") + "...";
  const title = short(58) + " in Kenya | BVNS";
  const description =
    short(72) +
    " at " +
    formatKes(product.price) +
    ". " +
    (product.inStock
      ? "In stock. Estimated delivery in Kenya takes " + DELIVERY_WINDOW + "."
      : "Out of stock. Check availability at BVNS Kenya.");
  return pageMetadata({
    title,
    description,
    path: productPath(product.id),
    image: product.image || product.gallery[0],
    imageAlt: name,
  });
}

export default async function ProductPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: idRaw } = await params;
  const id = asNumberId(idRaw);
  if (!id) notFound();

  const product = await fetchProductById(id);
  if (!product) notFound();

  const department = departmentForProduct(product.category, product.name);
  const db = publicClient();
  const related =
    db && product.category
      ? await db
          .from("products")
          .select(PUBLIC_COLUMNS)
          .eq("is_active", true)
          .eq("in_stock", true)
          .eq("category", product.category)
          .neq("id", product.id)
          .limit(4)
          .then(({ data }) => (data ?? []).map((row) => mapProductRow(row)))
      : [];
  const url = `${SITE_URL}${productPath(product.id)}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        "@id": url + "#breadcrumbs",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Shop", item: SITE_URL },
          ...(department
            ? [
                {
                  "@type": "ListItem",
                  position: 2,
                  name: department.title,
                  item: shopDepartmentUrl(department),
                },
              ]
            : []),
          {
            "@type": "ListItem",
            position: department ? 3 : 2,
            name: product.name,
            item: url,
          },
        ],
      },
      {
        "@type": "ItemPage",
        "@id": url + "#page",
        url,
        name: product.name,
        inLanguage: "en-KE",
        isPartOf: { "@id": SITE_URL + "/#website" },
        breadcrumb: { "@id": url + "#breadcrumbs" },
        mainEntity: { "@id": url + "#product" },
      },
      {
        "@type": "Product",
        "@id": url + "#product",
        mainEntityOfPage: { "@id": url + "#page" },
        color: product.colors.length ? product.colors : undefined,
        size: product.sizes.length ? product.sizes : undefined,
        name: product.name,
        image: Array.from(
          new Set([product.image, ...product.gallery].filter(Boolean)),
        ),
        description: product.description || product.name,
        category: department?.title || product.category || undefined,
        sku: String(product.id),
        url,
        offers: kenyaOffer(product.price, product.inStock, url),
      },
    ],
  };

  return (
    <>
      <JsonLd data={jsonLd} />
      <ProductClient product={product} related={related} />
    </>
  );
}
