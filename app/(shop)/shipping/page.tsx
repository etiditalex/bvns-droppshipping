import Link from "next/link";
import { DELIVERY_WINDOW, SHOP_SHIPPING_KES } from "@/lib/dropship/shipping";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "BVNS | Kenya Shipping Information",
  description: `Delivery to Kenya takes an estimated ${DELIVERY_WINDOW}, depending on the type of order. Check shipping costs, address details and where to get help.`,
  path: "/shipping",
});

export default function ShippingPage() {
  return (
    <article className="mx-auto max-w-5xl px-5 pb-20 pt-12 text-[15px] leading-7 text-neutral-600 sm:px-10 sm:pb-28 sm:pt-20 [&_a]:text-[#097a4c] [&_a]:underline [&_a]:underline-offset-4 [&_h2]:mb-2 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-neutral-900">
      <h1 className="mb-10 text-center text-2xl font-semibold leading-tight tracking-tight text-neutral-900 sm:mb-14 sm:text-3xl">
        BVNS | Kenya Shipping Information
      </h1>
      <div className="space-y-9 sm:space-y-11">
        <section>
          <h2>How long does delivery take?</h2>
          <p className="text-base leading-7 text-neutral-800">
            Estimated delivery to Kenya is <strong className="whitespace-nowrap font-semibold text-[#097a4c]">{DELIVERY_WINDOW}</strong>, depending on the type of order.
          </p>
          <p className="mt-2">
            For items shipped by a supplier, the estimate starts when BVNS places your order with the supplier after payment. Customs clearance and your delivery location can affect the arrival date.
          </p>
        </section>
        <section>
          <h2>Shipping costs</h2>
          <p>
            {SHOP_SHIPPING_KES > 0
              ? `A delivery fee of KSh ${SHOP_SHIPPING_KES.toLocaleString("en-KE")} is added at checkout.`
              : "BVNS does not add a delivery fee at checkout."}{" "}
            Check your order total in the <Link href="/cart">shopping cart</Link> before you pay. If you have questions about import charges, <Link href="/contact">contact us</Link> before ordering.
          </p>
        </section>
        <section>
          <h2>Delivery address</h2>
          <p>
            Enter your full name, Kenyan phone number, town and delivery address at checkout. Include your building or estate and a nearby landmark where helpful. If you spot a mistake after paying, contact us as soon as possible so we can check whether the address can still be changed.
          </p>
        </section>
        <section>
          <h2>Check your order status</h2>
          <p>
            Sign in to <Link href="/account">My account</Link> with the email you used at checkout. Under Recent orders, find your order reference and check the payment and delivery status.
          </p>
        </section>
        <section>
          <h2>Late or missing deliveries</h2>
          <p>
            If the estimated delivery window has passed, or if your order shows as delivered but you have not received it, <Link href="/contact">contact BVNS support</Link>. Include your order reference and a brief description of the issue so we can check with the supplier.
          </p>
        </section>
      </div>
    </article>
  );
}
