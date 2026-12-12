import { cache } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import ProductClient from "./ProductClient";
import SiteHeader from "@/components/SiteHeader";
import { formatKes, loadProductById } from "@/lib/dropship/catalog";
import { productPath, shopDepartmentByCategory, shopDepartmentUrl } from "@/lib/dropship/shop-search";
import { publicClient } from "@/lib/supabase/public";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const revalidate = 300;

function asNumberId(raw: string | undefined): number | null {
  const n = Math.trunc(Number(raw));
  if (!Number.isFinite(n) || n <= 0) return null;
  return n;
}

const fetchProductById = cache(async (id: number) => {
  const supabase = publicClient();
  if (!supabase) return null;
  try {
    return await loadProductById(supabase, id);
  } catch {
    return null;
  }
});

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id: idRaw } = await params;
  const id = asNumberId(idRaw);
  if (!id) return { title: "Product" };

  const product = await fetchProductById(id);
  if (!product) return { title: "Product" };

  const department = shopDepartmentByCategory(product.category);
  const url = `${SITE_URL}${productPath(product.id)}`;
  const title = `${product.name} in Kenya | ${SITE_NAME}`;
  const description = `${product.name} in Kenya${department ? `. ${department.title}` : ""}. ${formatKes(product.price)}. ${
    product.inStock ? "In stock" : "Out of stock"
  }. ${product.description.trim() || "View product details and delivery options for Kenya."}`.slice(0, 160);

  return {
    title: { absolute: title },
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: SITE_NAME,
      type: "website",
      images: product.image ? [{ url: product.image, alt: product.name }] : undefined,
    },
  };
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id: idRaw } = await params;
  const id = asNumberId(idRaw);
  if (!id) notFound();

  const product = await fetchProductById(id);
  if (!product) notFound();

  const department = shopDepartmentByCategory(product.category);
  const url = `${SITE_URL}${productPath(product.id)}`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Shop", item: SITE_URL },
          ...(department ? [{ "@type": "ListItem", position: 2, name: department.title, item: shopDepartmentUrl(department) }] : []),
          { "@type": "ListItem", position: department ? 3 : 2, name: product.name, item: url },
        ],
      },
      {
        "@type": "Product",
        name: product.name,
        image: product.image ? [product.image] : undefined,
        description: product.description || undefined,
        category: department?.title || product.category || undefined,
        sku: String(product.id),
        url,
        offers: {
          "@type": "Offer",
          seller: { "@type": "Organization", name: SITE_NAME },
          priceCurrency: "KES",
          price: product.price,
          availability: product.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
          url,
        },
      },
    ],
  };

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <SiteHeader />
      <ProductClient product={product} />
    </>
  );
}
