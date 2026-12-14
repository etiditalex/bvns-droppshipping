import Link from "next/link";
import { getShopDepartments } from "@/lib/dropship/departments-server";
import { shopDepartmentPath } from "@/lib/dropship/shop-search";
import { SITE_NAME } from "@/lib/site";

const FAQS = [
  {
    question: "How can I place an order?",
    answer: `Browse the shop, open a product, and add it to your cart. Check out on this site and pay by card or mobile money. ${SITE_NAME} then places the order with the supplier.`,
  },
  {
    question: "What payment methods do you accept?",
    answer: "Card and mobile money through Paystack. The price and the charge are in Kenya shillings.",
  },
  {
    question: "How long does delivery take?",
    answer:
      "Supplier products are sent to Kenya after we place the order. Delivery is usually 7-20 days, and it can vary with the supplier and your address.",
  },
  {
    question: "Do you offer refunds or returns?",
    answer:
      "Ask us before you order if you need the return rules for a product. Supplier items are not held in our own storeroom, so what can be returned depends on the supplier. Contact us and we will tell you the next step.",
  },
  {
    question: "Is my payment handled on this site?",
    answer: `Yes. You pay ${SITE_NAME} in Kenya shillings through Paystack. You are not sent to the supplier's website to pay.`,
  },
] as const;

export default async function ShopDropshipGuide() {
  const departments = await getShopDepartments();
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: FAQS.map((item) => ({
      "@type": "Question",
      name: item.question,
      acceptedAnswer: { "@type": "Answer", text: item.answer },
    })),
  };

  return (
    <section id="faq" className="shop-guide" aria-labelledby="shop-guide-title">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd).replace(/</g, "\\u003c") }} />
      <details className="shop-guide-card"><summary className="cursor-pointer font-bold">Shopping guide and FAQs</summary>
        <h2 id="shop-guide-title">{SITE_NAME} - dropshipping to Kenya</h2>
        <p>
          This shop is a <strong>dropshipping</strong> store. You choose a product, pay in <strong>Kenya shillings</strong>, and we
          place the order with the supplier. The supplier then ships it to you in Kenya.
        </p>

        <h3>How an order moves</h3>
        <p>
          Search or open a department, add the item to your cart, and check out here with your delivery details. After payment,
          we send the order to the supplier and keep you updated by email or phone.
        </p>

        <h3>Prices and what you pay</h3>
        <p>
          Prices are shown in Kenya shillings. Pay by <strong>card</strong> or <strong>mobile money</strong>. Import charges can
          still apply on supplier shipments, so ask us before you order if you need that confirmed.
        </p>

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

        <h3>Delivery</h3>
        <p>
          Estimated delivery to Kenya is usually <strong>7-20 days</strong> after we place the order. The time depends on the
          supplier and your address.
        </p>

        <h3>FAQs</h3>
        <ol>
          {FAQS.map((item) => (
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
