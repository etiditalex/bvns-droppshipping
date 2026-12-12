/** Public store name shown to customers. */
export const SITE_NAME = "BVNS Dropshipping";

/** Canonical public site origin (trailing slash omitted). */
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL || "http://localhost:3000").replace(/\/$/, "");

export const CONTACT_EMAIL = (process.env.NEXT_PUBLIC_CONTACT_EMAIL ?? "").trim();

/** International format without "+", e.g. 2547XXXXXXXX. */
export const WHATSAPP_NUMBER = (process.env.NEXT_PUBLIC_WHATSAPP_NUMBER ?? "").replace(/\D/g, "");

export const SOCIAL_LINKS: { label: string; href: string }[] = [
  { label: "Instagram", href: (process.env.NEXT_PUBLIC_INSTAGRAM_URL ?? "").trim() },
  { label: "Facebook", href: (process.env.NEXT_PUBLIC_FACEBOOK_URL ?? "").trim() },
  { label: "TikTok", href: (process.env.NEXT_PUBLIC_TIKTOK_URL ?? "").trim() },
].filter((link) => link.href.startsWith("https://"));
