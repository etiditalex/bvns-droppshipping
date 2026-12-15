import { matchesDevice, searchIntent } from "./device-match";

const aliases: Record<string, string> = {
  television: "tv", theater: "theatre", smartphones: "phone", smartphone: "phone",
  phones: "phone", cellphone: "phone", notebooks: "laptop", notebook: "laptop",
  laptops: "laptop", women: "woman", womens: "woman", mens: "man", men: "man",
  children: "kid", kids: "kid", accessories: "accessory", watches: "watch",
  dresses: "dress", shelves: "shelf", grey: "gray", colour: "color",
};

export function searchTerms(value: string): string[] {
  const words = value.normalize("NFKC").toLowerCase()
    .replace(/['’]s\b/g, "")
    .replace(/\b(?:smart|mobile|cell)\s+phones?\b/g, "phone")
    .replace(/\b(\d+)\s*(?:inch(?:es)?|")/g, "$1 inch")
    .replace(/\b(iphone|ipad|macbook|pixel|redmi)(?=\d)/g, "$1 ")
    .replace(/(\d)\s+(gb|tb|mb|mah|hz|mm|cm|kg|w|g|k)\b/g, "$1$2")
    .match(/[\p{L}\p{N}]+/gu) ?? [];
  const terms = words.filter(word => !/^(and|the|for|with|from|your|shop|buy|in|of|a)$/.test(word));
  return (terms.length ? terms : words).map(word => Object.hasOwn(aliases, word) ? aliases[word] :
    word.length > 3 && !/(ss|us|is|os|as|\d+s)$/.test(word) ? word.replace(/s$/, "") : word);
}

export function matchesTerms(title: string, terms: string[]): boolean {
  if (!terms.length) return false;
  const words = new Set(searchTerms(title));
  if (words.has("iphone")) words.add("phone");
  if (words.has("macbook")) words.add("laptop");
  if (words.has("laptop") || words.has("desktop")) words.add("computer");
  if (words.has("chair") || words.has("desk") || words.has("sofa") || words.has("table")) words.add("furniture");
  if (terms.includes("tv") || terms.includes("theatre")) {
    if (["remote","bracket","stand","mount","cable","cover","protector"].some(w => words.has(w) && !terms.includes(w))) return false;
  }
  return terms.every(term => words.has(term));
}

export function catalogMatcher(query: string) {
  const terms = searchTerms(query);
  const intent = searchIntent(query, "");
  return (title: string, price: number) => matchesTerms(title, terms) && matchesDevice(title, intent, price);
}
