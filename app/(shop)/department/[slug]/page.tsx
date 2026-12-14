import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import ProductCard from "@/components/shop/ProductCard";
import { loadActiveProducts, type Product } from "@/lib/dropship/catalog";
import { getShopDepartments } from "@/lib/dropship/departments-server";
import { productPath, shopDepartmentByCategory, shopDepartmentUrl, type ShopDepartment } from "@/lib/dropship/shop-search";
import { publicClient } from "@/lib/supabase/public";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const revalidate = 300;

async function loadDepartmentProducts(department: ShopDepartment): Promise<Product[]> {
  const supabase = publicClient();
  if (!supabase) return [];
  try {
    const items = await loadActiveProducts(supabase, 1000);
    return items.filter((item) => shopDepartmentByCategory(item.category)?.slug === department.slug && item.inStock);
  } catch {
    return [];
  }
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  const department = (await getShopDepartments()).find((entry) => entry.slug === slug);
  if (!department) return { title: "Shop department" };
  const url = shopDepartmentUrl(department);
  const title = `${department.title} | ${SITE_NAME}`;
  return {
    title: { absolute: title },
    description: department.description,
    alternates: { canonical: url },
    openGraph: { title, description: department.description, url, siteName: SITE_NAME, type: "website" },
  };
}

export default async function DepartmentPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const department = (await getShopDepartments()).find((entry) => entry.slug === slug);
  if (!department) notFound();
  const products = await loadDepartmentProducts(department);
  const url = shopDepartmentUrl(department);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: department.title,
    description: department.description,
    url,
    isPartOf: { "@type": "WebSite", name: SITE_NAME, url: SITE_URL },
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
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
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
          {products.length === 0 ? (
            <p className="mt-8 text-sm text-ink-muted">Products in this department will show here as they are added to the shop.</p>
          ) : (
            <ul className="mt-8 grid grid-cols-2 gap-4 lg:grid-cols-4">
              {products.map((item) => (
                <li key={item.id}>
                  <ProductCard product={item} />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </>
  );
}
