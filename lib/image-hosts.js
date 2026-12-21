/**
 * Hosts the Next.js image optimizer is allowed to fetch. `next.config.js` builds its
 * `remotePatterns` from this, and components use {@link canOptimizeRemoteImage} to fall
 * back to `unoptimized` for anything else (admin uploads can point at arbitrary hosts).
 */

const OPTIMIZABLE_IMAGE_HOSTS = [
  "i.ebayimg.com",
  "*.ebayimg.com",
  "ae01.alicdn.com",
  "ae02.alicdn.com",
  "ae03.alicdn.com",
  "ae04.alicdn.com",
  "img.alicdn.com",
  "gw.alicdn.com",
  "*.alicdn.com",
  "ae-pic-a1.aliexpress-media.com",
  "*.aliexpress-media.com",
];

/** eBay only keeps these s-l widths; other values 404 or return a 1px stub. */
const EBAY_EDGES = [225, 300, 400, 500, 800, 960, 1400, 1600];
const ALI_EDGES = [220, 350, 640, 960, 1200, 1600];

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
 * @param {number[]} steps
 * @param {number} edge
 * @param {number} [current]
 */
function snapEdge(steps, edge, current) {
  const want = steps.find((n) => n >= edge) ?? steps[steps.length - 1];
  if (current && current < want) return current;
  return want;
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
    const url = new URL(src.startsWith("//") ? "https:" + src : src);
    if (url.protocol === "http:") url.protocol = "https:";
    if (url.protocol !== "https:") return false;
    return allOptimizableImageHosts().some((pattern) => hostMatches(url.hostname, pattern));
  } catch {
    return false;
  }
}

/**
 * Request a supported supplier thumbnail when the original URL permits resizing.
 * @param {string | null | undefined} src
 * @param {number} [edge]
 * @returns {string}
 */
function displayImage(src, edge = 800) {
  if (!src) return "";
  if (/^\/(?!\/)/.test(src) || src.startsWith("data:") || src.startsWith("blob:")) return src;
  const size = Math.min(1600, Math.max(64, Math.round(Number(edge) || 800)));
  try {
    const url = new URL(src.startsWith("//") ? "https:" + src : src.trim());
    if (url.protocol === "http:") url.protocol = "https:";
    if (url.protocol !== "https:") return src;
    const host = url.hostname.toLowerCase();
    if (url.search) return url.toString();
    if (host === "i.ebayimg.com" || host.endsWith(".ebayimg.com")) {
      const match = url.pathname.match(/\/s-l(\d+)(\.[a-z0-9]+)$/i);
      if (!match) return url.toString();
      const next = snapEdge(EBAY_EDGES, size, Number(match[1]));
      url.pathname = url.pathname.replace(/\/s-l\d+(\.[a-z0-9]+)$/i, `/s-l${next}$1`);
      return url.toString();
    }
    if (host.endsWith(".alicdn.com") || host.endsWith(".aliexpress-media.com")) {
      if (!/_\d+x\d+/i.test(url.pathname)) return url.toString();
      url.pathname = url.pathname.replace(/_(\d+)x(\d+)(q\d+)?/i, (_, width, _height, quality) => {
        const next = snapEdge(ALI_EDGES, size, Number(width));
        return `_${next}x${next}${quality || "q75"}`;
      });
      return url.toString();
    }
    return url.toString();
  } catch {
    return src;
  }
}

module.exports = {
  OPTIMIZABLE_IMAGE_HOSTS,
  EBAY_EDGES,
  ALI_EDGES,
  supabaseImageHost,
  allOptimizableImageHosts,
  canOptimizeRemoteImage,
  displayImage,
};
