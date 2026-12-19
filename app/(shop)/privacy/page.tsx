import Link from "next/link";
import { pageMetadata } from "@/lib/seo";
import Contents from "./Contents";
import styles from "./privacy.module.css";

export const metadata = pageMetadata({
  title: "BVNS | Kenya | Privacy Policy",
  description:
    "How BVNS handles your account, order, payment and delivery information, cookies and privacy requests in Kenya.",
  path: "/privacy",
});
const sections = [
  [
    "overview",
    "About this policy",
    "BVNS Dropshipping operates bvns.co.ke. This policy explains how we use your information when you browse the shop, sign in, place an order or contact us in Kenya.",
    "You can browse products without an account. To place an order online, you need a verified email address and enough information for us to process payment and arrange delivery.",
  ],
  [
    "collection",
    "Information we collect",
    "Account details. We use your email address to send a verification code. After verification, we associate your email with a customer ID so you can sign in and view your orders.",
    "Google sign-in. When you choose Google, we verify your sign-in and store your Google account identifier and verified email to create or match your BVNS account. We do not receive your Google password.",
    "Passkeys. If you add a passkey, we store its identifier, public key, verification counter and dates of creation and use. Your device handles your fingerprint, face or PIN. BVNS never receives them. You can remove a passkey in My Account.",
    "Shopping and delivery details. We collect the items, sizes, colours and quantities you select, your name, phone number, town, address and any delivery notes you enter. Include only details that will help the courier reach you.",
    "Payments. We record your order reference, amount, payment status and transaction details returned by Paystack or PayPal. The selected provider handles your payment. BVNS does not store your full card number or PIN.",
    "Browsing and support. We process search terms to find products and use IP addresses to limit repeated requests. If you contact us, we receive the details you choose to share, such as a description of a missing item or a photo of a damaged parcel.",
  ],
  [
    "purposes",
    "How we use your information",
    "We use your information to take steps you request before a purchase and to fulfil your order. This includes confirming payment, placing the order with a supplier, arranging delivery and handling returns.",
    "We also use limited technical information to protect the shop against misuse. Our legitimate interest in preventing abuse must be balanced against your privacy rights. We may also need to keep transaction records to meet legal obligations.",
    "Newsletter subscriptions are optional. We use your email for promotional messages when you sign up. You can withdraw your consent without affecting your orders.",
  ],
  [
    "sharing",
    "Who receives your information",
    "Supabase supports account and order storage. Resend delivers verification codes and newsletter emails. Paystack receives your checkout email, payment amount and order reference to process and confirm payment. If you choose PayPal, we share your delivery name, address, order reference and USD total with PayPal.",
    "Suppliers and delivery partners receive the details needed to fulfil your order, such as your selected items, name, phone number and delivery address. A supplier search may also send your search terms to a marketplace such as AliExpress. Avoid entering personal details in the search bar.",
    "If you choose WhatsApp or a social media link, the platform processes information under its own privacy policy. Review the message and any order details before sending.",
  ],
  [
    "transfers",
    "Transfers outside Kenya",
    "An overseas supplier may need delivery information to ship a product to Kenya. Technology providers may also process information in other countries. Kenya\u2019s data protection requirements apply to these transfers. You can ask us which providers were involved in your order and what safeguards apply.",
  ],
  [
    "cookies",
    "Cookies and browser storage",
    "Site activity. With your permission, we use a short-lived cookie called bvns_visit to group page views into visits. It expires after 30 minutes of inactivity. We record the page path, time, device category and available IP address to measure traffic and investigate abuse. Only authorised administrators can access this report. We schedule hourly deletion of entries older than 30 days. This log excludes search text, payment references and form contents.",
    "Sign-in cookie. After you verify your email, BVNS uses a cookie called bvns_customer to recognise your session for up to 30 days. Signing out ends that session. Blocking cookies may prevent you from staying signed in or completing checkout.",
    "Saved cart. Your browser stores cart items locally so they are available when you return on the same device. Signing out does not empty the cart. On a shared device, remove your items or clear site data before leaving.",
    "Clearing site data can remove your saved cart and sign you out. It does not delete orders already placed or your BVNS account.",
  ],
  [
    "retention",
    "Retention and security",
    "Verification codes expire after 10 minutes and stop working after five unsuccessful attempts. Session records expire after 30 days unless you sign out sooner. Expiry limits access and does not mean that every related record is immediately erased.",
    "How long an order record is needed depends on delivery, returns, payment disputes and applicable record-keeping obligations. If you request deletion, some records may still be required for those purposes.",
    "Keep verification codes private. If you receive a code you did not request, do not share it. Contact us if you suspect someone has used your account.",
  ],
  [
    "rights",
    "Your privacy rights",
    "Under Kenya\u2019s Data Protection Act, you can ask how your information is used, request access, object to processing and ask us to correct or delete false or misleading information. Other rights, including erasure or portability, may apply depending on the circumstances.",
    "To stop promotional emails, contact us from the subscribed address and ask to unsubscribe. You can still receive verification codes and messages needed to complete an order.",
  ],
  [
    "requests",
    "Requests and complaints",
    "Contact BVNS with the subject \u201cPrivacy request\u201d. Tell us what you would like to access, correct or remove. Include the email used for your account and an order reference if relevant. We may need to confirm your identity before disclosing or changing personal information.",
    "You can also file a complaint with Kenya\u2019s Office of the Data Protection Commissioner (ODPC).",
  ],
  [
    "updates",
    "Changes to this policy",
    "When our practices change, we will update this page and the date at the top. Check this page for the latest information before sharing personal details.",
  ],
] as const;
export default function PrivacyPage() {
  return (
    <article className={styles.policy}>
      <div className={styles.crumb}>
        <Link href="/">Home</Link> / Privacy Policy
      </div>
      <header>
        <h1>BVNS | Kenya | Privacy Policy</h1>
        <time dateTime="2026-12-17">Last updated 17 December 2026</time>
      </header>
      <Contents items={sections.map(([id, title]) => ({ id, title }))} />
      <div className={styles.copy}>
        {sections.map(([id, title, ...paragraphs], i) => (
          <section id={id} key={id} tabIndex={-1}>
            <h2>
              {i + 1}. {title}
            </h2>
            {paragraphs.map((text) => (
              <p key={text}>{text}</p>
            ))}
            {id === "cookies" && <p className={styles.links}><Link href="/cookies">Cookie Policy and settings</Link></p>}
          {id === "requests" && (
              <p className={styles.links}>
                <a href="mailto:info@bvns.co.ke?subject=Privacy%20request">
                  info@bvns.co.ke
                </a>
                <a href="https://www.odpc.go.ke/file-a-complaint/">
                  File a complaint with the ODPC
                </a>
              </p>
            )}
          </section>
        ))}
      </div>
    </article>
  );
}
