import JsonLd from "@/components/JsonLd";
import { pageMetadata } from "@/lib/seo";
import { CONTACT_EMAIL, SITE_NAME, SITE_URL, SOCIAL_LINKS, WHATSAPP_NUMBER } from "@/lib/site";

const title = `Contact ${SITE_NAME}`;
const description = `Contact ${SITE_NAME} about an order, delivery to Kenya, import charges, or returns.`;

export const metadata = pageMetadata({
  title: `Contact us | ${SITE_NAME}`,
  description,
  path: "/contact",
  keywords: ["contact BVNS", "BVNS customer support", "delivery Kenya"],
});

export default function ContactPage() {
  const hasContact = Boolean(CONTACT_EMAIL || WHATSAPP_NUMBER || SOCIAL_LINKS.length);
  const contact = {
    "@context": "https://schema.org",
    "@type": "ContactPage",
    name: title,
    description,
    url: `${SITE_URL}/contact`,
    inLanguage: "en-KE",
    isPartOf: { "@id": `${SITE_URL}/#website` },
    about: { "@id": `${SITE_URL}/#store` },
  };

  return (
    <>
      <JsonLd data={contact} />
      <article className="prose-page container-custom my-6 max-w-3xl rounded-2xl bg-white px-5 py-8 shadow-sm sm:px-8">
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
