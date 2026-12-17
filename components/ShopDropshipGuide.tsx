import { DELIVERY_WINDOW } from "@/lib/dropship/shipping";
import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import { getShopDepartments } from "@/lib/dropship/departments-server";
import { shopDepartmentPath } from "@/lib/dropship/shop-search";
import { ORDER_STEPS, orderingGuideGraph, SHOP_FAQS } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";

export default async function ShopDropshipGuide() {
  const departments = await getShopDepartments();

  return (
    <section id="faq" className="shop-guide" aria-labelledby="shop-guide-title">
      <JsonLd data={orderingGuideGraph()} />
      <details className="shop-guide-card"><summary className="cursor-pointer font-bold">Shopping guide and FAQs</summary>
        <h2 id="shop-guide-title">{SITE_NAME} - dropshipping to Kenya</h2>
        <p>
          This shop is a <strong>dropshipping</strong> store. You choose a product, pay in <strong>Kenya shillings</strong>, and we
          place the order with the supplier. The supplier then ships it to you in Kenya.
        </p>

        <h3>How an order moves</h3>
        <ol className="shop-steps">
          {ORDER_STEPS.map((step) => (
            <li key={step.name}>
              <strong>{step.name}.</strong> {step.text}
            </li>
          ))}
        </ol>

        <h3>Prices and what you pay</h3>
        <p>
          Prices are shown in Kenya shillings. Pay by <strong>card</strong> or <strong>mobile money</strong>. Import charges can
          still apply on supplier shipments, so ask us before you order if you need that confirmed.
        </p>

        {departments.length > 0 ? (
          <>
            <h3>Departments you can shop</h3>
            <p>
              {departments.map((department, index) => (
                <span key={department.slug}>
                  {index > 0 ? ", " : null}
                  <Link href={shopDepartmentPath(department)}>{department.title.replace(" in Kenya", "")}</Link>
                </span>
              ))}
              . Open a department to see the products already saved in that group, with prices in shillings.
            </p>
          </>
        ) : null}

        <h3>Delivery</h3>
        <p>
          Estimated delivery to Kenya is <strong>{DELIVERY_WINDOW}</strong> depending on the type of order.
          For supplier orders, this starts when we place the order with the supplier.{" "}
          <Link className="underline" href="/shipping">View Kenya shipping information</Link>.
        </p>

        <h3>FAQs</h3>
        <ol>
          {SHOP_FAQS.map((item) => (
            <li key={item.question}>
              <details>
                <summary>{item.question}</summary>
                <p>{item.answer}</p>
              </details>
            </li>
          ))}
        </ol>
      </details>
    </section>
  );
}
