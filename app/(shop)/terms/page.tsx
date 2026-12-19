import { DELIVERY_WINDOW } from "@/lib/dropship/shipping";
import Link from "next/link";
import JsonLd from "@/components/JsonLd";
import { pageMetadata } from "@/lib/seo";
import { SITE_NAME, SITE_URL } from "@/lib/site";

const title = `Terms and Conditions | ${SITE_NAME}`;
const description = `Terms for buying from ${SITE_NAME}: Kenya shilling prices, Paystack and PayPal checkout, delivery to Kenya, and returns.`;

export const metadata = pageMetadata({
  title,
  description,
  path: "/terms",
});

export default function TermsPage() {
  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "WebPage",
          name: title,
          description,
          url: `${SITE_URL}/terms`,
          inLanguage: "en-KE",
          isPartOf: { "@id": `${SITE_URL}/#website` },
        }}
      />
      <article className="prose-page container-custom my-6 max-w-3xl rounded-2xl bg-white px-5 py-8 shadow-sm sm:px-8">
        <h1>Terms and Conditions</h1>
        <p>
          These terms apply when you buy from {SITE_NAME}. By placing an order you agree to them. Questions? <Link href="/contact">Contact us</Link>{" "}
          before you order.
        </p>

        <h2>Orders and suppliers</h2>
        <p>
          {SITE_NAME} is a dropshipping store. Most products are sent by third-party suppliers. After your payment is confirmed we
          place your order with the supplier, who ships it to the delivery address you gave at checkout.
        </p>

        <h2 id="payments" className="scroll-mt-40">Prices and payment</h2>
        <ul>
          <li>Prices are in Kenya shillings and are confirmed when you check out.</li>
          <li>Paystack processes KES payments. Where available, PayPal processes USD payments at the exchange rate shown before checkout. We do not see or store your card details.</li>
          <li>Import duties or charges may apply to some shipments. Ask us before ordering if you need them confirmed.</li>
        </ul>

        <h2>Delivery</h2>
        <p>
          Estimated delivery to Kenya is <strong>{DELIVERY_WINDOW}</strong> depending on the type of order.
          For supplier orders, this starts when we place the order with the supplier.{" "}
          <Link className="underline" href="/shipping">View Kenya shipping information</Link>.
        </p>

        <h2 id="returns" className="scroll-mt-40">Cancellations, returns and refunds</h2>
        <p>
          Contact us as soon as possible if you need to cancel. Once an order has been placed with the supplier it may not be
          possible to cancel it. Returns depend on the supplier’s rules for that product; contact us and we will explain the
          next step. Approved refunds are paid back through the original payment method.
        </p>

        <h2>Your information</h2>
        <p>
          We use your name, contact details and address only to process, deliver and support your order. We share them with the
          supplier and delivery partners only as needed to fulfil it. Read our{" "}
          <Link href="/privacy" className="underline">Privacy Policy</Link> for details.
        </p>
      </article>
    </>
  );
}
