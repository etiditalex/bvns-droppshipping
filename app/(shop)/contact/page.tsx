import type { Metadata } from "next";
import SiteHeader from "@/components/SiteHeader";
import { CONTACT_EMAIL, SITE_NAME, SOCIAL_LINKS, WHATSAPP_NUMBER } from "@/lib/site";

export const metadata: Metadata = {
  title: "Contact us",
  description: `Contact ${SITE_NAME} about orders, delivery and returns.`,
};

export default function ContactPage() {
  const hasContact = Boolean(CONTACT_EMAIL || WHATSAPP_NUMBER || SOCIAL_LINKS.length);
  return (
    <>
      <SiteHeader />
      <article className="prose-page container-custom max-w-3xl py-10">
        <h1>Contact {SITE_NAME}</h1>
        <p>Ask us about an order, delivery times, import charges or returns. Include your order reference if you have one.</p>
        {hasContact ? (
          <ul>
            {WHATSAPP_NUMBER ? (
              <li>
                WhatsApp:{" "}
                <a href={`https://wa.me/${WHATSAPP_NUMBER}`} rel="noopener noreferrer">
                  +{WHATSAPP_NUMBER}
                </a>
              </li>
            ) : null}
            {CONTACT_EMAIL ? (
              <li>
                Email: <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>
              </li>
            ) : null}
            {SOCIAL_LINKS.map((link) => (
              <li key={link.label}>
                {link.label}:{" "}
                <a href={link.href} rel="noopener noreferrer">
                  {link.href.replace(/^https:\/\/(www\.)?/, "")}
                </a>
              </li>
            ))}
          </ul>
        ) : (
          <p>Contact details will be added here soon.</p>
        )}
      </article>
    </>
  );
}
