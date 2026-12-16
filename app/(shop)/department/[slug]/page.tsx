import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import JsonLd from "@/components/JsonLd";
import ProductCard from "@/components/shop/ProductCard";
import { mapProductRow, PUBLIC_COLUMNS, type Product } from "@/lib/dropship/catalog";
import { getShopDepartments } from "@/lib/dropship/departments-server";
import { departmentForProduct, productPath, shopDepartmentPath, shopDepartmentUrl, type ShopDepartment } from "@/lib/dropship/shop-search";
import { publicClient } from "@/lib/supabase/public";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME, SITE_URL } from "@/lib/site";

export const revalidate = 300;

async function readDepartmentProducts(department: ShopDepartment): Promise<Product[]> {
  const supabase = publicClient();
  if (!supabase) return [];
  const matched: Product[] = [];
  let lastId = 0;
  try {
    for (let page = 0; page < 30 && matched.length < 48; page += 1) {
      const { data, error } = await supabase
        .from("products")
        .select(PUBLIC_COLUMNS)
        .eq("is_active", true)
        .gt("id", lastId)
        .order("id")
        .limit(200);
      if (error || !data?.length) break;
      for (const row of data) {
        const product = mapProductRow(row as Record<string, unknown>);
        if (product.inStock && departmentForProduct(product.category, product.name)?.slug === department.slug) {
          matched.push(product);
        }
        if (matched.length >= 48) break;
      }
      const nextId = Number(data[data.length - 1].id);
      if (!Number.isInteger(nextId) || nextId <= lastId) break;
      lastId = nextId;
      if (data.length < 200) break;
    }
  } catch {
    return matched;
  }
  return matched;
}

async function loadDepartmentProducts(department: ShopDepartment): Promise<Product[]> {
  return readDepartmentProducts(department);
}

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
  const products = await loadDepartmentProducts(department);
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
