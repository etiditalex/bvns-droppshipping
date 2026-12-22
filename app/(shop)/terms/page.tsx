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
        <p>Last updated <time dateTime="2026-12-22">22 December 2026</time> · Kenya</p>
        <p>
          When you order at bvns.co.ke, you buy from {SITE_NAME} (BVNS).
          We arrange supply and delivery, including direct shipping from overseas sellers.
          Contact <a href="mailto:info@bvns.co.ke">info@bvns.co.ke</a> for help with a purchase.
          You can save or print this page and your order summary before you pay.
        </p>

        <h2>Who can order</h2>
        <p>
          You must be at least 18 and authorised to use the account, delivery details and payment method you provide.
          Use a verified email you can access. Keep sign-in codes private and tell us promptly about unauthorised activity.
          We may pause a suspicious order to verify it. We will explain what information we need where we can do so safely.
        </p>

        <h2 id="orders" className="scroll-mt-40">How a purchase works</h2>
        <ol className="list-decimal pl-5">
          <li>Choose the exact item, condition, size, colour and quantity. A saved cart does not reserve stock or lock a price.</li>
          <li>Check the item details, recipient, address, delivery estimate, fees, currency and total. Edit mistakes in your cart or address, or leave checkout to decline. Ask us about unclear costs before you pay.</li>
          <li>Read these terms, tick the agreement box and select Place order to request the purchase. Complete payment with the provider you selected. Keep the order reference and receipt.</li>
          <li>We verify payment and check supply. A payment receipt confirms payment. It does not confirm dispatch. We place a separate order with the supplier for fulfilment and remain your contact for delivery and problems.</li>
        </ol>
        <p>
          If an item is unavailable, the listing contains a material error, or delivery cannot be arranged, we will contact you.
          You may decline a revised offer. We will not substitute an item or collect an increased price without your agreement.
          If we cannot fulfil the purchase, we will refund the affected items and any associated delivery fees for services not provided.
        </p>

        <h2>Supplier marketplaces and buyer protection</h2>
        <p>
          We may source items from sellers on eBay, AliExpress or other platforms. A BVNS checkout does not create a purchase
          in your personal marketplace account. The supplier purchase has a separate reference, price and dispute process.
          BVNS handles any supplier claim. We do not promise coverage under the eBay Money Back Guarantee or another marketplace programme.
          A supplier refusing a claim does not remove your rights against BVNS.
        </p>
        <p>
          If you leave BVNS and buy directly from another website, check the seller, price and protections on that website.
          A reference to a marketplace or brand does not imply sponsorship or an authorised dealership.
        </p>

        <h2 id="payments" className="scroll-mt-40">Prices, payment and import charges</h2>
        <p>
          We show retail prices in Kenyan shillings (KSh). They include our margin and may differ from the supplier price.
          Compare the selected variant and quantity. A discount or comparison price refers to the indicated offer and may change before checkout.
        </p>
        <p>
          Paystack processes KES payments. Where offered, PayPal processes USD at the conversion rate and total shown before payment.
          Your bank or wallet may apply its own conversion or fees. Check the provider screen before authorising.
          If the amounts differ, stop and contact us. If you were debited but the order is pending, check with us before trying again.
          Report duplicate charges with the amount, date and payment reference. Never send a PIN, password, card security code or sign-in code.
        </p>
        <p>
          Checkout shows the delivery fee charged by BVNS. Unless expressly included, customs duties, import taxes or carrier clearance costs
          may be assessed separately and requested from the recipient. A zero delivery fee does not mean duty-free delivery.
          Ask for an itemised notice and verify the request with the carrier or BVNS before paying.
        </p>

        <h2>Delivery in Kenya</h2>
        <p>
          Estimated delivery is <strong>{DELIVERY_WINDOW}</strong> depending on the order type, starting when we place the supplier order after payment verification.
          Items may arrive separately. Customs checks, transport disruption or an incorrect address can affect delivery.
          Tell us immediately about address errors and contact us if a parcel is late, missing or incorrectly marked delivered.
          We will investigate with the carrier and discuss redelivery, replacement or refund as appropriate.
          See <Link href="/shipping">Shipping information</Link>.
        </p>

        <h2 id="returns" className="scroll-mt-40">Cancellations, returns and refunds</h2>
        <p>
          To cancel, email info@bvns.co.ke with your order reference and the items concerned. We will check whether dispatch can be stopped.
          Once the supplier has processed the order, a voluntary change may require a return. This does not limit statutory cancellation rights,
          including rights that may arise from missing disclosures, a missing agreement copy or errors you had no opportunity to correct.
        </p>
        <p>
          <strong>Faulty, unsafe, wrong or misdescribed goods.</strong> Stop using an unsafe item. Tell us what happened, when it arrived and
          what resolution you prefer. Include photos of the item and packaging if available. Cover address labels and private information.
          If you have no photos or original packaging, contact us anyway. We will review the evidence and arrange an appropriate remedy,
          which may include repair, replacement or refund. We cover necessary reasonable return costs for confirmed faults or fulfilment errors.
        </p>
        <p>
          <strong>Change of mind.</strong> Ask before ordering if a particular item can be returned for preference or fit.
          Where no legal right to return applies, voluntary returns depend on the item and available supplier arrangements.
          Keep the product unused and retain accessories. We will explain any applicable window, condition requirements and return costs
          before you decide whether to proceed. A voluntary return may require you to pay tracked international postage.
        </p>
        <p>
          <strong>Sending goods back.</strong> Request the correct return address and instructions from BVNS.
          The address on the parcel may be a logistics hub. Keep the dispatch receipt and tracking number.
          We will tell you the decision, the reason, the amount and the expected processing time.
          Refunds go to the original payment method where possible. Bank posting times and exchange rates can vary.
          If you believe a refund is overdue, contact us with the return tracking and order reference. We will observe applicable legal deadlines. You do not need to obtain a supplier refund first.
        </p>

        <h2>Product descriptions, safety and warranties</h2>
        <p>
          Check what is included, measurements, voltage, plug type, regional compatibility and warranty coverage.
          Photos can show optional accessories or different variants. An image-search result is a suggestion, not proof of identity,
          authenticity or compatibility. Supplier ratings describe the source listing. They are separate from BVNS customer reviews.
          Tell us about conflicting photos or specifications before buying or as soon as you notice a discrepancy.
        </p>
        <p>
          Manufacturer warranties may be limited by territory. Ask us to confirm local service coverage before purchase.
          Follow safety instructions and do not order prohibited goods. We may stop orders affected by a recall or import restriction.
          Your legal rights to goods of acceptable quality and as described remain in place.
        </p>

        <h2 id="content" className="scroll-mt-40">Photos, descriptions and intellectual property</h2>
        <p>
          BVNS branding and original material belong to their respective owners. Supplier photographs, descriptions, logos and trademarks
          may belong to manufacturers, sellers or other rights holders. Viewing a listing does not grant permission to republish it,
          copy a catalogue, use images in advertising or imply endorsement. Obtain the necessary rights for reuse unless the law permits it.
        </p>
        <p>
          Only submit images or reviews you may lawfully share. Do not upload private documents, misleading reviews or abusive content.
          You retain ownership of your contributions. You allow BVNS to use them to perform your request, investigate a claim or display
          a review you choose to publish. We may remove unlawful or fraudulent content. We do not claim advertising rights over support photos.
        </p>
        <p>
          Report suspected infringement or counterfeit goods to <a href="mailto:info@bvns.co.ke?subject=Listing%20report">info@bvns.co.ke</a>.
          Include the listing URL, the disputed material, your contact details and evidence of ownership or authority where relevant.
          We will investigate and may restrict a listing while we check it. An affected contributor can send evidence for reconsideration.
        </p>

        <h2>Privacy and fair use</h2>
        <p>
          Do not impersonate others, misuse payment details, bypass access controls or disrupt the shop.
          We may restrict access where reasonably necessary for security or legal compliance. You can still contact us about existing orders.
          See the <Link href="/privacy">Privacy Policy</Link> and <Link href="/cookies">Cookie Policy</Link>.
          Marketing and optional analytics are separate choices.
        </p>

        <h2>Complaints and legal rights</h2>
        <p>
          Kenyan law governs these terms. Email info@bvns.co.ke with your reference, the issue and the outcome you seek.
          If the response does not resolve it, request a further review. You may also use your payment provider’s dispute process,
          approach the <a href="https://cak.go.ke/index.php/mandate/Consumer-Protection/Forms-Guidelines">Competition Authority of Kenya</a>
          {" "}or seek a remedy in a competent court. Check any applicable deadlines promptly.
        </p>
        <p>
          Nothing here excludes liability that cannot lawfully be excluded, limits mandatory rights under Kenya’s Consumer Protection Act
          or makes a supplier policy override those rights. Changes to these terms apply to future purchases.
          For a copy of the terms applicable to a previous order, contact BVNS with your order reference.
        </p>
      </article>
    </>
  );
}
