import type { Product } from "./catalog";
import { departmentForProduct } from "./shop-search";

export const HOME_CATEGORIES = [
  { label: "Clothing", slug: "fashion", department: "Fashion", query: "fashion clothes dress shirt jacket hoodie" },
  { label: "Accessories", slug: "accessories", department: "Accessories", query: "sunglasses wallet belt hat fashion accessories" },
  { label: "Home & Living", slug: "home", department: "Home", query: "home decor lamp pillow kitchen" },
  { label: "Beauty", slug: "beauty", department: "Beauty", query: "beauty makeup skincare cream" },
  { label: "Electronics", slug: "electronics", department: "Electronics", query: "electronics headphones camera gadgets" },
] as const;

export const HOME_FILL = [
  ...HOME_CATEGORIES,
  { label: "Phones", slug: "phone", department: "Phone", query: "android smartphone 128GB" },
  { label: "Computers", slug: "computers", department: "Computers", query: "15.6 inch laptop 8GB RAM" },
] as const;

const LOOK: Record<string, { include: RegExp; exclude: RegExp }> = {
  fashion: {
    include:
      /\b(dress|shirt|t-?shirt|tee\b|hoodie|jacket|coat|jean|pant|trouser|skirt|blouse|sweater|knit|apparel|clothing|wear|top\b|suit|short|legging|jumpsuit|romper|gown|pullover|cardigan|sweatshirt)\b/i,
    exclude:
      /\b(phone|smartphone|laptop|watch|bag|backpack|shoe|sneaker|boot|headphone|earbud|camera|charger|case|cover|speaker|mouse|keyboard|tablet|sunglass)\b/i,
  },
  accessories: {
    include: /\b(sunglass|glasses|wallet|belt|hat|cap|scarf|hair|earring|necklace|bracelet|ring|accessor|tie\b|glove)\b/i,
    exclude: /\b(phone|laptop|shirt|dress|hoodie|jacket|shoe|sneaker|headphone|camera|furniture|pillow)\b/i,
  },
  home: {
    include:
      /\b(lamp|pillow|cushion|kitchen|decor|furniture|mug|towel|blanket|vase|candle|organizer|storage|sofa|chair|table|curtain|rug|bedding)\b/i,
    exclude: /\b(phone|laptop|dress|shirt|shoe|headphone|makeup|lipstick|hoodie)\b/i,
  },
  beauty: {
    include:
      /\b(cream|serum|makeup|lipstick|skincare|cosmetic|mask|lotion|perfume|cleanser|toner|foundation|mascara|beauty|shampoo|skincare)\b/i,
    exclude: /\b(phone|laptop|dress|shirt|shoe|headphone|camera|furniture)\b/i,
  },
  electronics: {
    include:
      /\b(headphone|earbud|earphone|camera|speaker|charger|gadget|keyboard|mouse|cable|power bank|drone|bluetooth|usb|led|electronic)\b/i,
    exclude: /\b(dress|shirt|jacket|shoe|makeup|lipstick|pillow|furniture)\b/i,
  },
};

export function visualScore(product: Product, slug: string): number {
  const look = LOOK[slug];
  if (!look || !product.image) return 0;
  const haystack = `${product.name} ${product.category}`;
  if (look.exclude.test(haystack)) return 0;
  let score = 0;
  if (departmentForProduct(product.category, product.name)?.slug === slug) score += 4;
  if (look.include.test(product.name)) score += 8;
  if (look.include.test(product.category)) score += 2;
  if (!score) return 0;
  if (product.source !== "catalog") score += 1;
  if (product.inStock) score += 1;
  return score;
}

export function pickCategoryCover(products: Product[], slug: string): Product | undefined {
  let best: Product | undefined;
  let bestScore = 0;
  for (const product of products) {
    const score = visualScore(product, slug);
    if (score > bestScore) {
      best = product;
      bestScore = score;
    }
  }
  if (best) return best;
  return products.find((product) => product.image && departmentForProduct(product.category, product.name)?.slug === slug);
}

export function categoryNeedsFill(products: Product[], slug: string): boolean {
  const matches = products.filter((product) => {
    if (visualScore(product, slug) >= 5) return true;
    return Boolean(product.image && departmentForProduct(product.category, product.name)?.slug === slug);
  });
  return matches.length < 4;
}
