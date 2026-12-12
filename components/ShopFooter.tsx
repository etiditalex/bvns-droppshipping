import Link from "next/link";
import { getShopDepartments } from "@/lib/dropship/departments-server";
import { shopDepartmentPath } from "@/lib/dropship/shop-search";
import { CONTACT_EMAIL, SITE_NAME, SOCIAL_LINKS, WHATSAPP_NUMBER } from "@/lib/site";

type FooterColumn = { title: string; items: { label: string; href?: string }[] };

export default async function ShopFooter() {
  const departments = await getShopDepartments();
  const contactItems: FooterColumn["items"] = [
    { label: "Order and delivery enquiries", href: "/contact" },
    { label: "Returns enquiries", href: "/contact" },
  ];
  if (WHATSAPP_NUMBER) contactItems.push({ label: "WhatsApp", href: `https://wa.me/${WHATSAPP_NUMBER}` });
  if (CONTACT_EMAIL) contactItems.push({ label: CONTACT_EMAIL, href: `mailto:${CONTACT_EMAIL}` });

  const columns: FooterColumn[] = [
    { title: "Customer service", items: contactItems },
    {
      title: "Shopping with us",
      items: [
        { label: "Browse products", href: "/" },
        { label: "Your cart", href: "/cart" },
      ],
    },
    { title: "Pay with", items: [{ label: "Card" }, { label: "Mobile money" }] },
  ];
  if (SOCIAL_LINKS.length > 0) columns.push({ title: "Stay connected", items: SOCIAL_LINKS });

  return (
    <footer className="shop-footer border-t border-[#E4E7EF] bg-white text-[#151321]">
      <div className="container-custom py-10">
        <h2>Shopping with {SITE_NAME} in Kenya</h2>
        <p>Browse products from our suppliers. Each product page explains how the order is fulfilled. Prices are in Kenya shillings.</p>
        <nav aria-label="Shop departments" className="shop-footer-departments">
          {departments.map((department) => (
            <Link key={department.slug} href={shopDepartmentPath(department)}>
              {department.title.replace(" in Kenya", "")}
            </Link>
          ))}
        </nav>
        <div className="shop-footer-columns">
          {columns.map((column) => (
            <div key={column.title}>
              <h3>{column.title}</h3>
              <ul>
                {column.items.map((item) => (
                  <li key={item.label}>
                    {item.href ? (
                      /^(https?:|mailto:)/.test(item.href) ? (
                        <a href={item.href} rel="noopener noreferrer">
                          {item.label}
                        </a>
                      ) : (
                        <Link href={item.href}>{item.label}</Link>
                      )
                    ) : (
                      <span>{item.label}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="shop-footer-base">
        <nav aria-label="Shop information" className="container-custom">
          <span>
            © {new Date().getFullYear()} {SITE_NAME}
          </span>
          <Link href="/terms">Terms</Link>
          <Link href="/contact">Contact</Link>
        </nav>
      </div>
    </footer>
  );
}
