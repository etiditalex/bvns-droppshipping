import { DELIVERY_WINDOW } from "@/lib/dropship/shipping";
import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import { getShopDepartments } from "@/lib/dropship/departments-server";
import { shopDepartmentPath } from "@/lib/dropship/shop-search";
import { PAYMENT_GUIDE, ORDER_STEPS, orderingGuideGraph, SHOP_FAQS } from "@/lib/seo";
import { SITE_NAME } from "@/lib/site";

export default async function ShopDropshipGuide() {
  const departments = await getShopDepartments();

  return (
    <section id="faq" className="shop-guide" aria-labelledby="shop-guide-title">
      <JsonLd data={orderingGuideGraph()} />
      <div className="shop-guide-card">
        <h2 id="shop-guide-title">How shopping with {SITE_NAME} works</h2>
        <p>BVNS Dropshipping connects shoppers in Kenya with international suppliers. We also sell items from our own stock. For supplier orders, we arrange the purchase after you pay and the supplier ships to your address.</p>
        <p><Link className="underline" href="/account">Check order status</Link> · <Link className="underline" href="/contact">Contact support</Link> · <Link className="underline" href="/terms#returns">Returns and refunds</Link></p>
        <h3>How to order</h3>
        <ol className="shop-steps">
          {ORDER_STEPS.map((step) => (
            <li key={step.name}>
              <strong>{step.name}.</strong> {step.text}
            </li>
          ))}
        </ol>

        <h3 id="payments" className="scroll-mt-40">Prices and payments</h3>
        <p>
          Prices are shown in KSh. {PAYMENT_GUIDE} Import charges may apply separately.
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
              .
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
      </div>
    </section>
  );
}
