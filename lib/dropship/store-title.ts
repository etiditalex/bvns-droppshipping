// Presentation only. Keep the supplier's wording in storage for search and fulfilment.
export function storeTitle(raw: string): string {
  const original = raw.replace(/\s+/g, " ").trim();
  const clean = original
    .replace(
      /^(?:(?:\d{4}\s+)?(?:new\s+)?(?:hot\s+sale|hot\s+selling|best\s+seller|factory\s+direct|wholesale|free\s+shipping|new\s+arrival)\b[\s:!|–—-]*)+/i,
      "",
    )
    .replace(
      /(?:[\s,|!-]+(?:free shipping|hot sale|buy now|limited offer))+[! ]*$/i,
      "",
    )
    .replace(
      /\b(bluetooth|wireless|earbuds|headphones|smartphone|charger|portable|waterproof)(?:\s+\1)+\b/gi,
      "$1",
    )
    .replace(/\s+[|–—-]\s+/g, " – ")
    .replace(/[\s|–—-]+$/g, "")
    .trim();
  return clean.length >= 3 && /[\p{L}\p{N}]/u.test(clean) ? clean : original;
}
