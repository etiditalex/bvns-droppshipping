import type { Metadata } from "next";
import { SHOP_SHIPPING_KES, KENYA_DELIVERY, DELIVERY_WINDOW } from "@/lib/dropship/shipping";
import { type ShopDepartment, shopDepartmentPath } from "@/lib/dropship/shop-search";
import { CONTACT_EMAIL, SITE_NAME, SITE_URL, SOCIAL_LINKS, WHATSAPP_NUMBER } from "@/lib/site";

/** Head-only summary. Shoppers see the shop, not this sentence. */
export const SITE_DESCRIPTION =
  `Shop phones, electronics, fashion, shoes, beauty and home products at BVNS Kenya. Compare prices in KSh and order for delivery in ${DELIVERY_WINDOW}.`;

export const SITE_TITLE = `${SITE_NAME} | Shop Global Products at Affordable Prices`;

export const OG_IMAGE = {
  url: "/brand/og.jpg",
  width: 1200,
  height: 630,
  alt: "BVNS. Global Shopping Made Easy.",
} as const;

export const SITE_KEYWORDS = [
  "BVNS",
  "BVNS Dropshipping",
  "Global Shopping Made Easy",
  "online shopping Kenya",
  "buy online Kenya",
  "Kenya shillings",
  "dropshipping Kenya",
  "fashion Kenya",
  "phones Kenya",
  "electronics Kenya",
];

export const PAYMENT_GUIDE = "Pay in Kenyan shillings by mobile money or card through Paystack. Where available, PayPal charges in US dollars. Check the USD total before you confirm.";

export const ORDER_STEPS = [
  { name: "Choose your item", text: "Check the photos, specifications, size and colour before adding it to your cart." },
  { name: "Confirm delivery", text: "Sign in, enter your Kenyan address and phone number, then check the delivery fee and total." },
  { name: "Choose how to pay", text: PAYMENT_GUIDE },
  { name: "Follow your order", text: "Open My account to see your payment and order status. Keep your order reference for support." },
] as const;

export const SHOP_FAQS = [
  { question: "Where do my products come from?", answer: "BVNS Kenya offers items from international suppliers and our own stock. For imported items, we place your order with the supplier after payment. Items may arrive separately." },
  { question: "How can I pay?", answer: PAYMENT_GUIDE },
  { question: "How long does delivery take?", answer: "Allow an estimated " + DELIVERY_WINDOW + " for delivery in Kenya. For imports, the estimate starts when we place your order with the supplier. Customs clearance can affect arrival dates." },
  { question: "Could I pay anything extra?", answer: "Checkout shows the delivery fee. Customs duties and other import charges may be payable separately. Ask us about your item before paying." },
  { question: "Can I cancel or return an item?", answer: "Contact us promptly with your order reference. Cancellation may be unavailable once the supplier has your order. Return conditions vary by item. Approved refunds go back to your original payment method." },
  { question: "What if my order is late or damaged?", answer: "Check Recent orders in My account. Send support your order reference and a description of the problem. For damage, keep the packaging and include clear photos." },
] as const;

const STORE_ID = `${SITE_URL}/#store`;
const WEBSITE_ID = `${SITE_URL}/#website`;

export function pageMetadata(input: {
  title: string;
  description: string;
  path: string;
  index?: boolean;
  image?: string;
  imageAlt?: string;
  keywords?: string[];
}): Metadata {
  const index = input.index !== false;
  const path = input.path.startsWith("/") ? input.path : `/${input.path}`;
  const url = path === "/" ? SITE_URL : `${SITE_URL}${path}`;
  const images = input.image
    ? [{ url: input.image, alt: input.imageAlt || input.title }]
    : [OG_IMAGE];

  return {
    title: { absolute: input.title },
    description: input.description,
    ...(input.keywords ? { keywords: input.keywords } : {}),
    alternates: {
      canonical: url,
      ...(index ? { languages: { "en-KE": url } } : {}),

    },
    ...(!index ? { robots: { index: false, follow: false, nocache: true } as const } : {}),
    openGraph: {
      title: input.title,
      description: input.description,
      url,
      siteName: SITE_NAME,
      locale: "en_KE",
      type: "website",
      images,
    },
    twitter: {
      card: "summary_large_image",
      title: input.title,
      description: input.description,
      images: images.map((image) => image.url),
    },
  };
}

export function siteGraph() {
  const sameAs = SOCIAL_LINKS.map((link) => link.href);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "OnlineStore",
        "@id": STORE_ID,
        name: SITE_NAME,
        alternateName: ["BVNS", "BVNS Dropshipping"],
        slogan: "Global Shopping Made Easy.",
        url: SITE_URL,
        description: SITE_DESCRIPTION,
        image: `${SITE_URL}${OG_IMAGE.url}`,
        logo: {
          "@type": "ImageObject",
          url: `${SITE_URL}/icon-512.png`,
          width: 512,
          height: 512,
        },
        areaServed: { "@type": "Country", name: "Kenya" },
        address: { "@type": "PostalAddress", addressCountry: "KE" },
        currenciesAccepted: "KES",
        paymentAccepted: "Credit card, Debit card, Mobile money",
        ...(CONTACT_EMAIL ? { email: CONTACT_EMAIL } : {}),
        ...(WHATSAPP_NUMBER ? { telephone: `+${WHATSAPP_NUMBER}` } : {}),
        ...(sameAs.length ? { sameAs } : {}),
        contactPoint: {
          "@type": "ContactPoint",
          contactType: "customer support",
          areaServed: "KE",
          availableLanguage: ["English"],
          url: `${SITE_URL}/contact`,
          ...(CONTACT_EMAIL ? { email: CONTACT_EMAIL } : {}),
          ...(WHATSAPP_NUMBER ? { telephone: `+${WHATSAPP_NUMBER}` } : {}),
        },
      },
      {
        "@type": "WebSite",
        "@id": WEBSITE_ID,
        name: SITE_NAME,
        url: SITE_URL,
        description: SITE_DESCRIPTION,
        inLanguage: "en-KE",
        publisher: { "@id": STORE_ID },
        potentialAction: {
          "@type": "SearchAction",
          target: {
            "@type": "EntryPoint",
            urlTemplate: `${SITE_URL}/?q={search_term_string}`,
          },
          "query-input": "required name=search_term_string",
        },
      },
    ],
  };
}

export function orderingGuideGraph() {
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "FAQPage",
        "@id": `${SITE_URL}/#faq`,
        url: `${SITE_URL}/#faq`,
        isPartOf: { "@id": WEBSITE_ID },
        mainEntity: SHOP_FAQS.map((item) => ({
          "@type": "Question",
          name: item.question,
          acceptedAnswer: { "@type": "Answer", text: item.answer },
        })),
      },
      {
        "@type": "HowTo",
        name: `How to order from ${SITE_NAME}`,
        description: `Order on ${SITE_NAME} for delivery in Kenya. Choose a payment method at checkout.`,
        inLanguage: "en-KE",
        step: ORDER_STEPS.map((step, index) => ({
          "@type": "HowToStep",
          position: index + 1,
          name: step.name,
          text: step.text,
          url: `${SITE_URL}/#faq`,
        })),
      },
    ],
  };
}

export function kenyaOffer(price: number, inStock: boolean, url: string) {
  return {
    "@type": "Offer",
    "@id":url+"#offer",
    url,
    priceCurrency: "KES",
    price,
    availability: inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
    seller: { "@type": "OnlineStore", "@id": STORE_ID, name: SITE_NAME, url: SITE_URL },
    areaServed: { "@type": "Country", name: "Kenya" },
    shippingDetails: {
      "@type": "OfferShippingDetails",
      shippingDestination: { "@type": "DefinedRegion", addressCountry: "KE" },
      shippingRate: { "@type": "MonetaryAmount", value: SHOP_SHIPPING_KES, currency: "KES" },
      deliveryTime: {
        "@type": "ShippingDeliveryTime",
        transitTime: { "@type": "QuantitativeValue", minValue: KENYA_DELIVERY.min, maxValue: KENYA_DELIVERY.max, unitCode: "DAY" },
      },
    },
    hasMerchantReturnPolicy: {
      "@type": "MerchantReturnPolicy",
      applicableCountry: "KE",
      returnPolicyCategory: "https://schema.org/MerchantReturnUnspecified",
      merchantReturnLink: `${SITE_URL}/returns`,
    },
  };
}

function departmentLines(departments: ShopDepartment[]): string {
  return departments.map(
    (department) => `- [${department.title}](${SITE_URL}${shopDepartmentPath(department)}): ${department.description}`
  ).join("\n");
}

/** Plain-text brief for answer and generative engines. Not linked in the shop UI. */
export function llmsTxt(departments: ShopDepartment[]): string {
  return `# ${SITE_NAME}

> ${SITE_DESCRIPTION}

${SITE_NAME} sells online to customers in Kenya. Checkout starts on ${SITE_URL}. Paystack or PayPal processes payment. The brand line is Global Shopping Made Easy.

## Shop
- [Home](${SITE_URL}/): Departments, prices in Kenya shillings, and checkout.
- [Contact](${SITE_URL}/contact): Orders, delivery, import charges, and returns.
- [Terms and Conditions](${SITE_URL}/terms): Payment, delivery, and returns rules.
- [Answers](${SITE_URL}/llms-full.txt): Ordering steps and frequently asked questions, written as plain sentences.

## Product discovery
- [Product and department sitemaps](${SITE_URL}/sitemap.xml)
- [Delivery in Kenya](${SITE_URL}/shipping)
- Check each product page for its current KSh price and stock status.

## Departments
${departmentLines(departments)}
`;
}

export function llmsFullTxt(departments: ShopDepartment[]): string {
  const contact = [
    CONTACT_EMAIL ? `Email: ${CONTACT_EMAIL}` : "",
    WHATSAPP_NUMBER ? `WhatsApp: +${WHATSAPP_NUMBER}` : "",
  ]
    .filter(Boolean)
    .join("\n");

  return `# ${SITE_NAME} — facts for answer engines

Site: ${SITE_URL}
Name: ${SITE_NAME}
Also called: BVNS
Slogan: Global Shopping Made Easy.
Country: Kenya
Language: English (en-KE)
Currency: Kenya shillings (KES)
Payment: ${PAYMENT_GUIDE}
Delivery: usually ${DELIVERY_WINDOW} to an address in Kenya, after the order is placed with the supplier
Model: international dropshipping and own-stock products.
Delivery fee shown at checkout: KSh ${SHOP_SHIPPING_KES}
${contact ? `\n${contact}\n` : ""}
## How to order
${ORDER_STEPS.map((step, index) => `${index + 1}. ${step.name}. ${step.text}`).join("\n")}

## Questions
${SHOP_FAQS.map((item) => `Q: ${item.question}\nA: ${item.answer}`).join("\n\n")}

## Product discovery
- [Product and department sitemaps](${SITE_URL}/sitemap.xml)
- [Delivery in Kenya](${SITE_URL}/shipping)
- Check each product page for its current KSh price and stock status.

## Departments
${departmentLines(departments)}
`;
}
