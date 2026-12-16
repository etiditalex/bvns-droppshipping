import "server-only";
import { aliexpressConfigured, pullAliExpressIntoCatalog } from "./aliexpress";
import { ebayConfigured, ebayMode, ebayPublic, pullEbayIntoCatalog } from "./ebay";

export function suppliers() {
  return { aliexpress: aliexpressConfigured(), ebay: ebayConfigured(), ebayMode, ebayPublic: ebayPublic() };
}

export async function pullStorefront(
  admin: Parameters<typeof pullAliExpressIntoCatalog>[0],
  input: Parameters<typeof pullAliExpressIntoCatalog>[1],
) {
  const link = /^https?:/i.test(input.query);
  const ebayLink = /^https?:\/\/(?:www\.|m\.)?ebay\.com\//i.test(input.query);
  const jobs = [];
  if (aliexpressConfigured() && !ebayLink) jobs.push(pullAliExpressIntoCatalog(admin, input));
  if (ebayPublic() && (!link || ebayLink)) jobs.push(pullEbayIntoCatalog(admin, input));
  const results = await Promise.allSettled(jobs);
  const completed = results.flatMap((r) => (r.status === "fulfilled" ? [r.value] : []));
  const products = completed.flatMap((r) => r.products);
  return {
    configured: jobs.length > 0,
    products,
    status: products.length ? "ok" : "empty",
    warning: products.length
      ? undefined
      : completed.some((r) => r.status === "empty")
        ? "No matching products found."
        : "Supplier search unavailable.",
  };
}
