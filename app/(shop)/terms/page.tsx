import type { Metadata } from "next";
import Link from "next/link";
import SiteHeader from "@/components/SiteHeader";
import { SITE_NAME } from "@/lib/site";

export const metadata: Metadata = {
  title: "Terms and Conditions",
  description: `Terms for buying from ${SITE_NAME}.`,
};

export default function TermsPage() {
  return (
    <>
      <SiteHeader />
      <article className="prose-page container-custom max-w-3xl py-10">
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

        <h2>Prices and payment</h2>
        <ul>
          <li>Prices are in Kenya shillings and are confirmed when you check out.</li>
          <li>Payment is processed by Paystack. We do not see or store your card details.</li>
          <li>Import duties or charges may apply to some shipments. Ask us before ordering if you need them confirmed.</li>
        </ul>

        <h2>Delivery</h2>
        <p>
          Supplier delivery to Kenya usually takes 7–20 days after we place the order. Times are estimates and can vary with the
          supplier, customs, and your location. Please make sure your phone number and address are correct.
        </p>

        <h2>Cancellations, returns and refunds</h2>
        <p>
          Contact us as soon as possible if you need to cancel. Once an order has been placed with the supplier it may not be
          possible to cancel it. Returns depend on the supplier’s rules for that product; contact us and we will explain the
          next step. Approved refunds are paid back through the original payment method.
        </p>

        <h2>Your information</h2>
        <p>
          We use your name, contact details and address only to process, deliver and support your order. We share them with the
          supplier and delivery partners only as needed to fulfil it.
        </p>
      </article>
    </>
  );
}
