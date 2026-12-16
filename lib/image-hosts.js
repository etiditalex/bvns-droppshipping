/**
 * Hosts the Next.js image optimizer is allowed to fetch. `next.config.js` builds its
 * `remotePatterns` from this, and components use {@link canOptimizeRemoteImage} to fall
 * back to `unoptimized` for anything else (admin uploads can point at arbitrary hosts).
 */

const OPTIMIZABLE_IMAGE_HOSTS = [
  "i.ebayimg.com",
  "ae01.alicdn.com",
  "ae02.alicdn.com",
  "ae03.alicdn.com",
  "ae04.alicdn.com",
  "img.alicdn.com",
  "ae-pic-a1.aliexpress-media.com",
];

/** @returns {string | null} */
function supabaseImageHost() {
  const raw = process.env.NEXT_PUBLIC_SUPABASE_URL;
  if (!raw) return null;
  try {
    return new URL(raw).hostname || null;
  } catch {
    return null;
  }
}

/** @returns {string[]} */
function allOptimizableImageHosts() {
  const supabase = supabaseImageHost();
  return supabase ? [...OPTIMIZABLE_IMAGE_HOSTS, supabase] : [...OPTIMIZABLE_IMAGE_HOSTS];
}

/**
 * @param {string | null | undefined} src
 * @returns {boolean}
 */
function canOptimizeRemoteImage(src) {
  if (!src) return false;
  if (src.startsWith("/")) return true;
  try {
    const url = new URL(src);
    if (url.protocol !== "https:") return false;
    return allOptimizableImageHosts().includes(url.hostname);
  } catch {
    return false;
  }
}

module.exports = {
  OPTIMIZABLE_IMAGE_HOSTS,
  supabaseImageHost,
  allOptimizableImageHosts,
  canOptimizeRemoteImage,
};
