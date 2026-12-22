import styles from "./shipping.module.css";
import Link from "next/link";
import { DELIVERY_WINDOW, SHOP_SHIPPING_KES } from "@/lib/dropship/shipping";
import { pageMetadata } from "@/lib/seo";

export const metadata = pageMetadata({
  title: "Shipping Information | BVNS Kenya",
  description: `Delivery to Kenya takes an estimated ${DELIVERY_WINDOW}, depending on the type of order. Check shipping costs, address details and where to get help.`,
  path: "/shipping",
});

export default function ShippingPage() {
  return (
    <article className={styles.shipping}>
      <h1>BVNS Kenya | Shipping Info</h1>
      <section>
        <h2>Delivery times in Kenya</h2>
        <p>
          Allow <strong>{DELIVERY_WINDOW}</strong> for delivery, depending on
          the type of order. For supplier orders, the estimate starts when BVNS
          places your order with the supplier after payment is confirmed.
        </p>
        <p>
          For example, if BVNS places your order with the supplier on 1 June,
          the estimated arrival window is 15 June to 1 July. Customs clearance
          and the journey to your town can affect the arrival date. If you need
          an item for a specific event, <Link href="/contact">contact us</Link>{" "}
          before you order.
        </p>
      </section>
      <section>
        <h2>What happens after you pay</h2>
        <p>
          Once the payment provider confirms your payment, BVNS places your order with the
          supplier. The supplier prepares the item and sends it to the delivery
          address you provided. A payment receipt confirms that you paid. Your
          order status tells you whether the item has shipped.
        </p>
      </section>
      <section>
        <h2>Your delivery address</h2>
        <p>
          At checkout, enter your full name, a Kenyan phone number you can
          answer, and your town. In the address field, include your estate or
          neighbourhood, road, building and unit number. A nearby landmark is
          especially useful if your building has no street number.
        </p>
        <p>
          For example, if your town is Mombasa, your address might read “Nyali,
          Links Road, Palm Court, Block B, Flat 4, opposite the main gate.” If
          you spot an error after paying,{" "}
          <Link href="/contact">contact us</Link> immediately with your order
          reference and the correction. We’ll check whether the address can
          still be changed.
        </p>
      </section>
      <section>
        <h2>Shipping costs and import charges</h2>
        <p>
          {SHOP_SHIPPING_KES > 0
            ? `A delivery fee of KSh ${SHOP_SHIPPING_KES.toLocaleString("en-KE")} is added at checkout.`
            : "BVNS does not add a delivery fee at checkout."}{" "}
          Review the total in your <Link href="/cart">shopping cart</Link>{" "}
          before paying. Prices are shown in Kenyan shillings (KSh). Paystack charges in KES. If you choose PayPal, check the exchange rate and USD total before you pay.
        </p>
        <p>
          Some shipments may also attract import duties or other charges. If you
          need to confirm the cost before buying, send{" "}
          <Link href="/contact">BVNS support</Link> the product link and your
          delivery town.
        </p>
      </section>
      <section>
        <h2>How to check your order</h2>
        <p>
          Open <Link href="/account">My account</Link> and sign in using the
          email address you used at checkout. Under Recent orders, match the
          order reference to your purchase. You’ll see the payment status and,
          for paid orders, the latest delivery status.
        </p>
        <p>
          “Ordered” means BVNS has placed the order with the supplier. “Shipped”
          means the parcel is on its way. “Delivered” means the parcel has been
          recorded as received. If you need a more detailed update, share your
          order reference with <Link href="/contact">BVNS support</Link>.
        </p>
      </section>
      <section>
        <h2>Late or missing deliveries</h2>
        <p>
          If the delivery window has passed, contact{" "}
          <Link href="/contact">BVNS support</Link> with your order reference,
          the item name and your delivery town. If the order shows as delivered
          but you haven’t received it, check with anyone who might have accepted
          it for you, such as a receptionist or caretaker. Let us know promptly
          if you still cannot locate it.
        </p>
      </section>
      <section>
        <h2>Damaged, incorrect or missing items</h2>
        <p>
          Check the contents of your parcel against your order when it arrives.
          If an item is damaged, different from what you ordered or missing,
          keep the packaging and take clear photos of the parcel and its
          contents. <Link href="/contact">Contact us</Link> with your order
          reference and explain what you expected and what arrived.
        </p>
      </section>
      <section>
        <h2>Cancellations, returns and refunds</h2>
        <p>
          Tell BVNS promptly if you need to cancel or change an order. A supplier may already have dispatched it.
          This can affect voluntary changes but does not remove your legal rights. If you have a problem,
          contact <a href="mailto:info@bvns.co.ke">info@bvns.co.ke</a> with your order reference.
        </p>
        <p>
          Ask us for return instructions before posting goods. The address on the parcel may not accept returns.
          BVNS handles your claim even when a third party supplied the product. If photos or packaging are unavailable,
          tell us what evidence you have. See our <Link href="/terms#returns">cancellation, return and refund terms</Link>
          {" "}for costs, remedies and refund methods.
        </p>
      </section>
    </article>
  );
}
