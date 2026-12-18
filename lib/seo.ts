import type { Metadata } from "next";
import { SHOP_SHIPPING_KES, KENYA_DELIVERY, DELIVERY_WINDOW } from "@/lib/dropship/shipping";
import { type ShopDepartment, shopDepartmentPath } from "@/lib/dropship/shop-search";
import { CONTACT_EMAIL, SITE_NAME, SITE_URL, SOCIAL_LINKS, WHATSAPP_NUMBER } from "@/lib/site";

/** Head-only summary. Shoppers see the shop, not this sentence. */
export const SITE_DESCRIPTION =
  `Shop phones, electronics, fashion, shoes, beauty and home products at BVNS Kenya. Compare prices in KSh and order for delivery in ${DELIVERY_WINDOW}.`;

export const SITE_TITLE = `${SITE_NAME} | Shop online in Kenya`;

export const OG_IMAGE = {
  url: "/brand/og.jpg",
  width: 1200,
  height: 630,
  alt: "BVNS. Shop Without Borders.",
} as const;

export const SITE_KEYWORDS = [
  "BVNS",
  "BVNS Dropshipping",
  "Shop Without Borders",
  "online shopping Kenya",
  "buy online Kenya",
  "Kenya shillings",
  "dropshipping Kenya",
  "fashion Kenya",
  "phones Kenya",
  "electronics Kenya",
];

export const ORDER_STEPS = [
  {
    name: "Choose a product",
    text: "Search the shop or open a department and pick the item you want.",
  },
  {
    name: "Check out on this site",
    text: `Add it to your cart and enter your delivery details in Kenya. You pay ${SITE_NAME} here. You are not sent to a supplier website to pay.`,
  },
  {
    name: "Pay in Kenya shillings",
    text: "Pay by card or mobile money through Paystack. The price and the charge are in Kenya shillings.",
  },
  {
    name: "Wait for delivery",
    text: `${SITE_NAME} places the order with the supplier, and the supplier ships it to your address. Delivery to Kenya is usually ${DELIVERY_WINDOW}.`,
  },
] as const;

export const SHOP_FAQS = [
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
      `Estimated delivery to Kenya is ${DELIVERY_WINDOW} depending on the type of order.`,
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
        alternateName: ["BVNS", "BVNS Kenya"],
        slogan: "Shop Without Borders.",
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
        description: `Order on ${SITE_NAME} for delivery in Kenya. Pay in Kenya shillings on this website.`,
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
      merchantReturnLink: `${SITE_URL}/terms`,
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

${SITE_NAME} sells online to customers in Kenya. Checkout and payment stay on ${SITE_URL}. The brand line is Shop Without Borders.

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
Slogan: Shop Without Borders.
Country: Kenya
Language: English (en-KE)
Currency: Kenya shillings (KES)
Payment: card or mobile money through Paystack, on ${SITE_URL}
Delivery: usually ${DELIVERY_WINDOW} to an address in Kenya, after the order is placed with the supplier
Model: dropshipping. The supplier ships the product. ${SITE_NAME} takes payment on this website.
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
