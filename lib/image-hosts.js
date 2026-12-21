/**
 * Hosts the Next.js image optimizer is allowed to fetch. `next.config.js` builds its
 * `remotePatterns` from this, and components use {@link canOptimizeRemoteImage} to fall
 * back to `unoptimized` for anything else (admin uploads can point at arbitrary hosts).
 */

const OPTIMIZABLE_IMAGE_HOSTS = [
  "i.ebayimg.com",
  "*.ebayimg.com",
  "*.alicdn.com",
  "*.aliexpress-media.com",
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
 * @param {string} hostname
 * @param {string} pattern
 * @returns {boolean}
 */
function hostMatches(hostname, pattern) {
  const host = hostname.toLowerCase();
  const rule = pattern.toLowerCase();
  if (rule.startsWith("*.")) {
    const root = rule.slice(2);
    return host === root || host.endsWith("." + root);
  }
  return host === rule;
}

/**
 * @param {string | null | undefined} src
 * @returns {boolean}
 */
function canOptimizeRemoteImage(src) {
  if (!src) return false;
  if (src.startsWith("/")) return true;
  if (src.startsWith("data:") || src.startsWith("blob:")) return false;
  try {
    const url = new URL(src);
    if (url.protocol !== "https:") return false;
    return allOptimizableImageHosts().some((pattern) => hostMatches(url.hostname, pattern));
  } catch {
    return false;
  }
}

/**
 * Ask supplier CDNs for a smaller original so Vercel spends less time fetching.
 * @param {string | null | undefined} src
 * @param {number} [edge]
 * @returns {string}
 */
function displayImage(src, edge = 800) {
  if (!src) return "";
  if (src.startsWith("/") || src.startsWith("data:") || src.startsWith("blob:")) return src;
  const size = Math.min(1600, Math.max(64, Math.round(Number(edge) || 800)));
  try {
    const url = new URL(src);
    if (url.protocol !== "https:") return src;
    const host = url.hostname.toLowerCase();
    if (host === "i.ebayimg.com" || host.endsWith(".ebayimg.com")) {
      const match = url.pathname.match(/\/s-l(\d+)(\.[a-z0-9]+)$/i);
      if (!match) return src;
      const current = Number(match[1]);
      const next = current && current < size ? current : size;
      url.pathname = url.pathname.replace(/\/s-l\d+(\.[a-z0-9]+)$/i, `/s-l${next}$1`);
      return url.toString();
    }
    if (host.endsWith(".alicdn.com") || host.endsWith(".aliexpress-media.com")) {
      if (!/_\d+x\d+/i.test(url.pathname)) return src;
      url.pathname = url.pathname.replace(/_(\d+)x(\d+)(q\d+)?/i, (_, width, _height, quality) => {
        const current = Number(width);
        const next = current && current < size ? current : size;
        return `_${next}x${next}${quality || "q75"}`;
      });
      return url.toString();
    }
    return src;
  } catch {
    return src;
  }
}

module.exports = {
  OPTIMIZABLE_IMAGE_HOSTS,
  supabaseImageHost,
  allOptimizableImageHosts,
  canOptimizeRemoteImage,
  displayImage,
};
